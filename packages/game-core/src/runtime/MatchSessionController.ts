import type {
  ActiveWindow,
  BotLevel,
  ChatMessage,
  PendingMatchProposal,
  PlayerClockState,
  PlayerSlot,
  PlayMode,
  RoomSnapshot,
} from '@boardgames/protocol';
import { createRng } from '../prng.js';
import { resolveActiveWindow, type GamePlugin } from '../types.js';

interface HistoryEntry<TState> {
  state: TState;
  clocks: Record<string, PlayerClockState> | null;
  actorId: string;
}

export interface ControllerCallbacks {
  onSnapshotChanged: () => void;
  onError?: (playerId: string, message: string) => void;
}

/**
 * Unified transport-agnostic match session controller used by both
 * Colyseus GenericGameRoom (Online) and LocalEngineTransport (Offline).
 * Handles ActiveWindow timers, multi-bot scheduling, per-player chess clocks,
 * resign/draw/undo/returnToLobby, and per-viewer state sanitization.
 */
export class MatchSessionController<
  TState = unknown,
  TMove = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> {
  public readonly plugin: GamePlugin<TState, TMove, TConfig>;
  public readonly roomId: string;
  public readonly code: string;
  public readonly mode: PlayMode;
  public readonly isPrivate: boolean;

  public hostId: string;
  public status: 'waiting' | 'playing' | 'finished' = 'waiting';
  public players: PlayerSlot[];
  public config: TConfig;
  public gameState: TState | null = null;
  public stateVersion = 0;
  public activeWindow: ActiveWindow | null = null;
  public turnDeadlineMs: number | null = null;
  public clocks: Record<string, PlayerClockState> | null = null;
  public activeClockPlayerId: string | null = null;
  public pendingDrawOffer: PendingMatchProposal | null = null;
  public pendingUndoRequest: PendingMatchProposal | null = null;
  public chat: ChatMessage[] = [];
  public lastError: string | null = null;

  private clockStartedAtMs: number | null = null;
  private activeWindowId: string | null = null;
  private windowTimer: ReturnType<typeof setTimeout> | null = null;
  private clockFlagTimer: ReturnType<typeof setTimeout> | null = null;
  private botTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private history: HistoryEntry<TState>[] = [];
  private rng = createRng(Date.now());
  private callbacks: ControllerCallbacks;

  constructor(params: {
    plugin: GamePlugin<TState, TMove, TConfig>;
    roomId: string;
    code: string;
    mode: PlayMode;
    isPrivate: boolean;
    hostId: string;
    players: PlayerSlot[];
    config?: Partial<TConfig>;
    callbacks: ControllerCallbacks;
  }) {
    this.plugin = params.plugin;
    this.roomId = params.roomId;
    this.code = params.code;
    this.mode = params.mode;
    this.isPrivate = params.isPrivate;
    this.hostId = params.hostId;
    this.players = params.players;
    this.config = { ...params.plugin.defaultConfig, ...(params.config ?? {}) } as TConfig;
    this.callbacks = params.callbacks;
  }

  public dispose() {
    this.clearTimers();
  }

  private clearTimers() {
    if (this.windowTimer) clearTimeout(this.windowTimer);
    if (this.clockFlagTimer) clearTimeout(this.clockFlagTimer);
    this.windowTimer = null;
    this.clockFlagTimer = null;
    for (const t of this.botTimers.values()) clearTimeout(t);
    this.botTimers.clear();
  }

  public pushSystemChat(text: string) {
    this.chat = [
      ...this.chat.slice(-49),
      {
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: 'system',
        senderName: 'Hệ thống',
        text,
        timestamp: Date.now(),
        kind: 'system',
      },
    ];
  }

  public addChat(senderId: string, text: string) {
    const clean = text.trim().slice(0, 240);
    if (!clean) return;
    const slot = this.players.find((p) => p.id === senderId);
    if (!slot) return;
    this.chat = [
      ...this.chat.slice(-49),
      {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: slot.id,
        senderName: slot.name,
        text: clean,
        timestamp: Date.now(),
        kind: 'chat',
      },
    ];
    this.callbacks.onSnapshotChanged();
  }

  public toggleReady(playerId: string) {
    if (this.status !== 'waiting') return;
    const slot = this.players.find((p) => p.id === playerId);
    if (!slot) return;
    slot.ready = !slot.ready;
    this.callbacks.onSnapshotChanged();
  }

  public updateConfig(actorId: string, patch: Partial<TConfig>) {
    if (this.status !== 'waiting' || actorId !== this.hostId) return;
    this.config = { ...this.config, ...patch };
    this.callbacks.onSnapshotChanged();
  }

  public addBot(actorId: string, level: BotLevel = 'medium') {
    if (this.status !== 'waiting' || actorId !== this.hostId) return;
    if (!this.plugin.supportsOfflineBot || this.players.length >= this.plugin.maxPlayers) return;
    const idx = this.players.filter((p) => p.isBot).length + 1;
    this.players.push({
      id: `bot-${Date.now()}-${idx}`,
      name: `Máy ${idx}`,
      avatarSeed: `bot-${idx}-${level}`,
      isBot: true,
      botLevel: level,
      connected: true,
      ready: true,
      seatIndex: this.players.length,
    });
    this.callbacks.onSnapshotChanged();
  }

  public removeBot(actorId: string, botId: string) {
    if (this.status !== 'waiting' || actorId !== this.hostId) return;
    this.players = this.players
      .filter((p) => !(p.isBot && p.id === botId))
      .map((p, idx) => ({ ...p, seatIndex: idx }));
    this.callbacks.onSnapshotChanged();
  }

  public startMatch(seed = Date.now()) {
    this.clearTimers();
    this.rng = createRng(seed);
    this.status = 'playing';
    this.stateVersion = 1;
    this.history = [];
    this.pendingDrawOffer = null;
    this.pendingUndoRequest = null;
    this.lastError = null;
    this.activeWindowId = null;
    this.turnDeadlineMs = null;

    this.gameState = this.plugin.createInitialState(this.players, this.config, seed);

    if (this.plugin.clockMode === 'chess-clock') {
      const cfg = this.plugin.getInitialClockConfig?.(this.config) ?? {
        initialMs: Math.max(60_000, this.plugin.turnTimeSeconds * 3 * 1000),
        incrementMs: 3000,
      };
      this.clocks = {};
      for (const p of this.players) {
        this.clocks[p.id] = { remainingMs: cfg.initialMs, incrementMs: cfg.incrementMs };
      }
    } else {
      this.clocks = null;
    }

    this.pushSystemChat('Ván đấu bắt đầu!');
    this.syncWindowAndSchedulers();
    this.callbacks.onSnapshotChanged();
  }

  public returnToLobby(actorId: string) {
    if (actorId !== this.hostId) return;
    this.clearTimers();
    this.status = 'waiting';
    this.gameState = null;
    this.activeWindow = null;
    this.turnDeadlineMs = null;
    this.clocks = null;
    this.activeClockPlayerId = null;
    this.pendingDrawOffer = null;
    this.pendingUndoRequest = null;
    this.players = this.players
      .filter((p) => p.connected || p.isBot)
      .map((p, idx) => ({ ...p, seatIndex: idx, ready: p.id === this.hostId || p.isBot }));
    this.pushSystemChat('Đã quay lại phòng chờ để chỉnh luật.');
    this.callbacks.onSnapshotChanged();
  }

  public handleMove(playerId: string, move: TMove): boolean {
    if (this.status !== 'playing' || !this.gameState) return false;
    const window = resolveActiveWindow(this.plugin, this.gameState, this.stateVersion);
    if (window && !window.eligibleActorIds.includes(playerId)) {
      this.lastError = 'Chưa tới lượt hoặc bạn không có quyền thực hiện thao tác này.';
      this.callbacks.onError?.(playerId, this.lastError);
      return false;
    }

    const validation = this.plugin.validateMove(this.gameState, playerId, move);
    if (!validation.valid) {
      this.lastError = validation.reason ?? 'Nước đi không hợp lệ.';
      this.callbacks.onError?.(playerId, this.lastError);
      return false;
    }

    // Deduct elapsed chess clock if applicable
    if (this.deductActiveClock(playerId)) {
      this.callbacks.onSnapshotChanged();
      return true;
    }

    // Push undo snapshot (max 20 plies)
    this.history.push({
      state: this.gameState,
      clocks: this.clocks ? structuredClone(this.clocks) : null,
      actorId: playerId,
    });
    if (this.history.length > 20) this.history.shift();

    this.pendingDrawOffer = null;
    this.pendingUndoRequest = null;
    this.lastError = null;
    this.gameState = this.plugin.applyMove(this.gameState, playerId, move);
    this.stateVersion += 1;

    this.checkCompletionOrReschedule();
    this.callbacks.onSnapshotChanged();
    return true;
  }

  public resign(playerId: string) {
    if (this.status !== 'playing' || !this.gameState) return;
    if (this.plugin.onPlayerResign) {
      this.gameState = this.plugin.onPlayerResign(this.gameState, playerId);
      this.stateVersion += 1;
      this.pushSystemChat(`${this.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'} đã đầu hàng.`);
      this.checkCompletionOrReschedule();
      this.callbacks.onSnapshotChanged();
    } else if (this.players.length === 2) {
      this.clearTimers();
      this.status = 'finished';
      this.activeWindow = null;
      this.turnDeadlineMs = null;
      this.pushSystemChat(`${this.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'} đã đầu hàng.`);
      this.callbacks.onSnapshotChanged();
    }
  }

  public offerDraw(playerId: string) {
    if (this.status !== 'playing' || !this.plugin.supportsDrawOffer) return;
    this.pendingDrawOffer = { fromId: playerId, expiresAtMs: Date.now() + 20_000 };
    this.pushSystemChat(`${this.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'} đề nghị cầu hòa.`);
    this.callbacks.onSnapshotChanged();
  }

  public respondDraw(playerId: string, accept: boolean) {
    if (!this.pendingDrawOffer || this.pendingDrawOffer.fromId === playerId) return;
    this.pendingDrawOffer = null;
    if (accept) {
      this.clearTimers();
      this.status = 'finished';
      this.activeWindow = null;
      this.turnDeadlineMs = null;
      this.pushSystemChat('Hai bên đồng ý hòa!');
    } else {
      this.pushSystemChat('Đề nghị cầu hòa bị từ chối.');
    }
    this.callbacks.onSnapshotChanged();
  }

  public requestUndo(playerId: string) {
    if (this.status !== 'playing' || !this.plugin.supportsUndo || this.history.length === 0) return;
    const onlyBotsOrSolo = this.players.every((p) => p.id === playerId || p.isBot);
    if (onlyBotsOrSolo || this.mode === 'offline-bot' || this.mode === 'pass-and-play') {
      this.applyUndoStep();
      return;
    }
    this.pendingUndoRequest = { fromId: playerId, expiresAtMs: Date.now() + 15_000 };
    this.pushSystemChat(`${this.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'} xin đi lại.`);
    this.callbacks.onSnapshotChanged();
  }

  public respondUndo(playerId: string, accept: boolean) {
    if (!this.pendingUndoRequest || this.pendingUndoRequest.fromId === playerId) return;
    this.pendingUndoRequest = null;
    if (accept) {
      this.applyUndoStep();
    } else {
      this.pushSystemChat('Yêu cầu đi lại bị từ chối.');
      this.callbacks.onSnapshotChanged();
    }
  }

  private applyUndoStep() {
    const prev = this.history.pop();
    if (!prev) return;
    this.gameState = prev.state;
    if (prev.clocks) this.clocks = prev.clocks;
    this.stateVersion += 1;
    this.activeWindowId = null;
    this.pushSystemChat('Đã hoàn lại nước đi.');
    this.syncWindowAndSchedulers();
    this.callbacks.onSnapshotChanged();
  }

  private deductActiveClock(actorId: string): boolean {
    if (this.plugin.clockMode !== 'chess-clock' || !this.clocks || !this.activeClockPlayerId || !this.clockStartedAtMs) {
      return false;
    }
    if (actorId !== this.activeClockPlayerId) return false;
    const now = Date.now();
    const clk = this.clocks[actorId];
    if (!clk) return false;
    clk.remainingMs = Math.max(0, clk.remainingMs - (now - this.clockStartedAtMs));
    if (clk.remainingMs <= 0) {
      this.handleClockFlag(actorId);
      return true;
    }
    clk.remainingMs += clk.incrementMs;
    this.clockStartedAtMs = now;
    return false;
  }

  private handleClockFlag(flaggedId: string) {
    this.clearTimers();
    if (this.gameState && this.plugin.onPlayerResign) {
      this.gameState = this.plugin.onPlayerResign(this.gameState, flaggedId);
      this.stateVersion += 1;
    }
    this.status = 'finished';
    this.activeWindow = null;
    this.turnDeadlineMs = null;
    this.activeClockPlayerId = null;
    this.pushSystemChat(`${this.players.find((p) => p.id === flaggedId)?.name ?? 'Người chơi'} đã hết giờ!`);
  }

  private checkCompletionOrReschedule() {
    if (!this.gameState) return;
    const result = this.plugin.getResult(this.gameState);
    if (result.finished) {
      this.clearTimers();
      this.status = 'finished';
      this.activeWindow = null;
      this.turnDeadlineMs = null;
      this.activeClockPlayerId = null;
      return;
    }
    this.syncWindowAndSchedulers();
  }

  private syncWindowAndSchedulers() {
    if (this.status !== 'playing' || !this.gameState) return;
    const nextWindow = resolveActiveWindow(this.plugin, this.gameState, this.stateVersion);
    this.activeWindow = nextWindow;

    // Clear stale bot timers
    for (const t of this.botTimers.values()) clearTimeout(t);
    this.botTimers.clear();

    if (!nextWindow) return;

    // Schedule window deadline only when windowId changed or resetTimerOnMove is true
    const shouldResetTimer =
      this.activeWindowId !== nextWindow.windowId || Boolean(nextWindow.resetTimerOnMove);
    this.activeWindowId = nextWindow.windowId;

    if (shouldResetTimer) {
      if (this.windowTimer) clearTimeout(this.windowTimer);
      this.windowTimer = null;

      if (nextWindow.durationMs && nextWindow.durationMs > 0 && this.plugin.clockMode !== 'chess-clock') {
        this.turnDeadlineMs = Date.now() + nextWindow.durationMs;
        this.windowTimer = setTimeout(() => {
          this.handleWindowExpiry(nextWindow.windowId);
        }, nextWindow.durationMs + 250);
      } else {
        this.turnDeadlineMs = null;
      }
    }

    // Chess clock flag timer
    if (this.plugin.clockMode === 'chess-clock' && this.clocks && nextWindow.clockOwnerId) {
      if (this.clockFlagTimer) clearTimeout(this.clockFlagTimer);
      this.activeClockPlayerId = nextWindow.clockOwnerId;
      this.clockStartedAtMs = Date.now();
      const rem = this.clocks[nextWindow.clockOwnerId]?.remainingMs ?? 60_000;
      this.turnDeadlineMs = this.clockStartedAtMs + rem;
      this.clockFlagTimer = setTimeout(() => {
        if (this.status === 'playing' && this.activeClockPlayerId === nextWindow.clockOwnerId) {
          this.handleClockFlag(nextWindow.clockOwnerId!);
          this.callbacks.onSnapshotChanged();
        }
      }, rem + 100);
    }

    // Multi-bot staggered scheduler for ALL eligible bots in current window
    const eligibleBots = this.players.filter(
      (p) => p.isBot && nextWindow.eligibleActorIds.includes(p.id),
    );
    eligibleBots.forEach((bot, idx) => {
      const delay = 380 + idx * 240 + Math.floor(this.rng() * 260);
      const timer = setTimeout(() => {
        if (this.status !== 'playing' || !this.gameState) return;
        const move = this.plugin.computeBotMove(
          this.gameState,
          bot.id,
          bot.botLevel ?? 'medium',
          this.rng,
        );
        if (move !== null) {
          this.handleMove(bot.id, move);
        }
      }, delay);
      this.botTimers.set(bot.id, timer);
    });
  }

  private handleWindowExpiry(expectedWindowId: string) {
    if (this.status !== 'playing' || !this.gameState) return;
    if (this.activeWindowId !== expectedWindowId) return;

    if (this.plugin.onWindowTimeout) {
      this.gameState = this.plugin.onWindowTimeout(this.gameState, expectedWindowId, this.rng);
      this.stateVersion += 1;
      this.checkCompletionOrReschedule();
      this.callbacks.onSnapshotChanged();
      return;
    }

    // Default fallback for simple single-turn games
    const actorId = this.activeWindow?.eligibleActorIds[0];
    if (!actorId) return;
    const fallback = this.plugin.computeBotMove(this.gameState, actorId, 'easy', this.rng);
    if (fallback !== null && this.plugin.validateMove(this.gameState, actorId, fallback).valid) {
      this.pushSystemChat('Hết giờ — máy đi hộ lượt này.');
      this.handleMove(actorId, fallback);
    }
  }

  public buildSnapshotForViewer(viewerId: string): RoomSnapshot<TState, TConfig> {
    const safeState =
      this.gameState && this.plugin.hasHiddenInfo && this.plugin.sanitizeStateForPlayer
        ? this.plugin.sanitizeStateForPlayer(this.gameState, viewerId)
        : this.gameState;

    return {
      roomId: this.roomId,
      code: this.code,
      gameId: this.plugin.id,
      mode: this.mode,
      isPrivate: this.isPrivate,
      hostId: this.hostId,
      status: this.status,
      players: this.players,
      config: this.config,
      gameState: safeState,
      stateVersion: this.stateVersion,
      activeWindow: this.activeWindow,
      turnDeadlineMs: this.turnDeadlineMs,
      clocks: this.clocks,
      activeClockPlayerId: this.activeClockPlayerId,
      pendingDrawOffer: this.pendingDrawOffer,
      pendingUndoRequest: this.pendingUndoRequest,
      chat: this.chat,
      lastError: this.lastError,
    };
  }
}

import { getGamePlugin, MatchSessionController, type GamePlugin } from '@boardgames/game-core';
import type {
  BotLevel,
  CreateRoomOptions,
  GameSessionTransport,
  PlayerSlot,
  ReactionEvent,
  RoomSnapshot,
} from '@boardgames/protocol';

export class LocalEngineTransport<
  TState = unknown,
  TMove = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> implements GameSessionTransport<TState, TMove, TConfig>
{
  private controller: MatchSessionController<TState, TMove, TConfig>;
  private listeners = new Set<(snap: RoomSnapshot<TState, TConfig>) => void>();
  private reactionListeners = new Set<(ev: ReactionEvent) => void>();

  constructor(options: CreateRoomOptions<TConfig>) {
    const plugin = getGamePlugin(options.gameId) as GamePlugin<TState, TMove, TConfig> | null;
    if (!plugin) {
      throw new Error(`Không tìm thấy trò chơi: ${options.gameId}`);
    }

    const players: PlayerSlot[] = [
      {
        id: options.playerId,
        name: options.playerName,
        avatarSeed: options.avatarSeed,
        isBot: false,
        connected: true,
        ready: true,
        seatIndex: 0,
      },
    ];

    if (options.mode === 'pass-and-play') {
      const count = Math.max(plugin.minPlayers, (options.botCount ?? 1) + 1);
      for (let i = 1; i < Math.min(count, plugin.maxPlayers); i++) {
        players.push({
          id: `local-p${i + 1}`,
          name: `Người chơi ${i + 1}`,
          avatarSeed: `local-${i + 1}`,
          isBot: false,
          connected: true,
          ready: true,
          seatIndex: i,
        });
      }
    } else if (options.mode === 'offline-bot') {
      const targetBots = Math.max(plugin.minPlayers - 1, options.botCount ?? 1);
      const level = options.botLevel ?? 'medium';
      for (let i = 0; i < Math.min(targetBots, plugin.maxPlayers - 1); i++) {
        players.push({
          id: `bot-${i + 1}`,
          name: `Máy ${i + 1}`,
          avatarSeed: `bot-${i + 1}-${level}`,
          isBot: true,
          botLevel: level,
          connected: true,
          ready: true,
          seatIndex: players.length,
        });
      }
    }

    this.controller = new MatchSessionController({
      plugin,
      roomId: `local-${Date.now().toString(36)}`,
      code: 'OFFLINE',
      mode: options.mode,
      isPrivate: true,
      hostId: options.playerId,
      players,
      config: options.config,
      callbacks: {
        onSnapshotChanged: () => this.emit(),
        onError: () => this.emit(),
      },
    });

    this.controller.startMatch();
  }

  private getViewerId(): string {
    if (this.controller.mode === 'pass-and-play') {
      const firstHuman = this.controller.activeWindow?.eligibleActorIds.find((id) =>
        this.controller.players.some((p) => p.id === id && !p.isBot),
      );
      if (firstHuman) return firstHuman;
    }
    return this.controller.hostId;
  }

  getSnapshot(): RoomSnapshot<TState, TConfig> {
    return this.controller.buildSnapshotForViewer(this.getViewerId());
  }

  subscribe(listener: (snapshot: RoomSnapshot<TState, TConfig>) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  onReaction(listener: (reaction: ReactionEvent) => void): () => void {
    this.reactionListeners.add(listener);
    return () => this.reactionListeners.delete(listener);
  }

  async toggleReady() {}

  async updateConfig(patch: Partial<TConfig>) {
    this.controller.updateConfig(this.controller.hostId, patch);
  }

  async addBot(level: BotLevel = 'medium') {
    this.controller.addBot(this.controller.hostId, level);
  }

  async removeBot(botId: string) {
    this.controller.removeBot(this.controller.hostId, botId);
  }

  async startGame() {
    this.controller.startMatch();
  }

  async sendMove(move: TMove) {
    const actorId = this.getViewerId();
    this.controller.handleMove(actorId, move);
  }

  async resign() {
    this.controller.resign(this.getViewerId());
  }

  async offerDraw() {
    this.controller.offerDraw(this.getViewerId());
  }

  async respondDraw(accept: boolean) {
    this.controller.respondDraw(this.getViewerId(), accept);
  }

  async requestUndo() {
    this.controller.requestUndo(this.getViewerId());
  }

  async respondUndo(accept: boolean) {
    this.controller.respondUndo(this.getViewerId(), accept);
  }

  async returnToLobby() {
    this.controller.returnToLobby(this.controller.hostId);
  }

  async requestRematch() {
    this.controller.startMatch();
  }

  async sendChat(text: string) {
    this.controller.addChat(this.controller.hostId, text);
  }

  async sendReaction(emoji: string) {
    const ev: ReactionEvent = {
      id: `r-${Date.now()}`,
      senderId: this.controller.hostId,
      senderName: this.controller.players[0]?.name ?? 'Bạn',
      emoji,
      timestamp: Date.now(),
    };
    for (const l of this.reactionListeners) l(ev);
  }

  async leave() {
    this.controller.dispose();
    this.listeners.clear();
    this.reactionListeners.clear();
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }
}

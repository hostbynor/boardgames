import { Room, ServerError, type Client } from '@colyseus/core';
import type { IncomingMessage } from 'node:http';
import { getGamePlugin, MatchSessionController } from '@boardgames/game-core';
import type { BotLevel, PlayMode, PlayerSlot, ReactionEvent } from '@boardgames/protocol';
import {
  isOidcEnabled,
  isSessionRevokedForClient,
  registerActiveWsClient,
  unregisterActiveWsClient,
  verifySessionFromCookieHeader,
  type BoardgamesAuthUser,
} from '../auth.js';
import { registerRoomSummary, unregisterRoomSummary } from './PresenceRoom.js';

interface JoinOptions {
  gameId?: string;
  isPrivate?: boolean;
  mode?: PlayMode;
  playerId?: string;
  playerName?: string;
  avatarSeed?: string;
  config?: Record<string, unknown>;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class GenericGameRoom extends Room {
  private controller!: MatchSessionController<unknown, unknown, Record<string, unknown>>;
  private createdAt = Date.now();
  private clientPlayerMap = new Map<string, string>(); // sessionId -> playerId

  onCreate(options: JoinOptions) {
    const gameId = options.gameId ?? 'caro';
    const plugin = getGamePlugin(gameId);
    if (!plugin) {
      throw new Error(`Unsupported gameId: ${gameId}`);
    }
    const isPrivate = Boolean(options.isPrivate);
    this.maxClients = plugin.maxPlayers;

    this.controller = new MatchSessionController({
      plugin,
      roomId: this.roomId,
      code: generateRoomCode(),
      mode: isPrivate ? 'online-private' : 'online-public',
      isPrivate,
      hostId: '',
      players: [],
      config: options.config,
      callbacks: {
        onSnapshotChanged: () => {
          this.syncPresence();
          this.broadcastSnapshots();
        },
        onError: (playerId, message) => {
          for (const client of this.clients) {
            if (this.clientPlayerMap.get(client.sessionId) === playerId) {
              client.send('room_error', { message });
            }
          }
        },
      },
    });

    this.onMessage('toggle_ready', (c) => this.withPlayer(c, (pid) => this.controller.toggleReady(pid)));
    this.onMessage('update_config', (c, patch: Record<string, unknown>) => this.withPlayer(c, (pid) => this.controller.updateConfig(pid, patch)));
    this.onMessage('add_bot', (c, payload: { level?: BotLevel }) => this.withPlayer(c, (pid) => this.controller.addBot(pid, payload?.level ?? 'medium')));
    this.onMessage('remove_bot', (c, payload: { botId: string }) => this.withPlayer(c, (pid) => this.controller.removeBot(pid, payload?.botId)));
    this.onMessage('start_game', (c) => this.withPlayer(c, (pid) => this.handleStartGame(c, pid)));
    this.onMessage('move', (c, move: unknown) => this.withPlayer(c, (pid) => this.controller.handleMove(pid, move)));
    this.onMessage('resign', (c) => this.withPlayer(c, (pid) => this.controller.resign(pid)));
    this.onMessage('offer_draw', (c) => this.withPlayer(c, (pid) => this.controller.offerDraw(pid)));
    this.onMessage('respond_draw', (c, payload: { accept: boolean }) => this.withPlayer(c, (pid) => this.controller.respondDraw(pid, Boolean(payload?.accept))));
    this.onMessage('request_undo', (c) => this.withPlayer(c, (pid) => this.controller.requestUndo(pid)));
    this.onMessage('respond_undo', (c, payload: { accept: boolean }) => this.withPlayer(c, (pid) => this.controller.respondUndo(pid, Boolean(payload?.accept))));
    this.onMessage('return_to_lobby', (c) => this.withPlayer(c, (pid) => this.controller.returnToLobby(pid)));
    this.onMessage('rematch', (c) => this.withPlayer(c, (pid) => {
      if (pid === this.controller.hostId && this.controller.status === 'finished') {
        this.controller.startMatch();
      }
    }));
    this.onMessage('chat', (c, payload: { text: string }) => this.withPlayer(c, (pid) => this.controller.addChat(pid, payload?.text ?? '')));
    this.onMessage('reaction', (c, payload: { emoji: string }) => this.handleReaction(c, payload?.emoji ?? ''));

    this.syncPresence();
  }

  private wsRateHits = new Map<string, { count: number; resetAt: number }>();

  private withPlayer(client: Client, fn: (playerId: string) => void) {
    const now = Date.now();
    const entry = this.wsRateHits.get(client.sessionId);
    if (!entry || entry.resetAt <= now) {
      this.wsRateHits.set(client.sessionId, { count: 1, resetAt: now + 5000 });
    } else if (entry.count >= 40) {
      client.send('room_error', { message: 'Bạn thao tác quá nhanh, vui lòng chậm lại.' });
      return;
    } else {
      entry.count += 1;
    }
    const pid = this.clientPlayerMap.get(client.sessionId);
    if (pid) fn(pid);
  }

  private handleStartGame(client: Client, pid: string) {
    if (this.controller.status !== 'waiting' || pid !== this.controller.hostId) return;
    if (this.controller.players.length < this.controller.plugin.minPlayers) {
      client.send('room_error', { message: `Cần tối thiểu ${this.controller.plugin.minPlayers} người chơi.` });
      return;
    }
    this.controller.startMatch();
  }

  onAuth(_client: Client, _options: JoinOptions, context: { headers?: IncomingMessage['headers'] }) {
    if (!isOidcEnabled()) {
      return null;
    }
    const user = verifySessionFromCookieHeader(context?.headers?.cookie);
    if (!user) {
      throw new ServerError(401, 'Vui lòng đăng nhập HostByNor SSO để chơi Online.');
    }
    return user;
  }

  onJoin(client: Client, options: JoinOptions, auth?: BoardgamesAuthUser | null) {
    const playerId = auth?.id || options.playerId?.trim() || client.sessionId;
    const playerName = auth?.name || options.playerName?.trim() || `Khách ${this.controller.players.length + 1}`;
    const avatarSeed = auth?.avatarSeed || options.avatarSeed || playerId;

    registerActiveWsClient(client, auth);
    this.clientPlayerMap.set(client.sessionId, playerId);

    const existing = this.controller.players.find((p) => p.id === playerId);
    if (existing) {
      existing.connected = true;
      existing.name = playerName;
    } else {
      if (this.controller.status !== 'waiting' || this.controller.players.length >= this.controller.plugin.maxPlayers) {
        throw new Error('Phòng đã đầy hoặc đang thi đấu.');
      }
      if (!this.controller.hostId) this.controller.hostId = playerId;
      const newSlot: PlayerSlot = {
        id: playerId,
        name: playerName,
        avatarSeed,
        isBot: false,
        connected: true,
        ready: playerId === this.controller.hostId,
        seatIndex: this.controller.players.length,
      };
      this.controller.players.push(newSlot);
      this.controller.pushSystemChat(`${playerName} đã vào phòng.`);
    }

    this.syncPresence();
    this.broadcastSnapshots();
  }

  async onLeave(client: Client, consented?: boolean) {
    unregisterActiveWsClient(client);
    this.wsRateHits.delete(client.sessionId);
    const playerId = this.clientPlayerMap.get(client.sessionId);
    if (!playerId) return;

    const slot = this.controller.players.find((p) => p.id === playerId);
    if (slot) slot.connected = false;
    this.broadcastSnapshots();

    if (!consented && this.controller.status === 'playing') {
      try {
        await this.allowReconnection(client, 60);
        const auth = (client as any).auth as BoardgamesAuthUser | null | undefined;
        if (isSessionRevokedForClient(auth)) {
          client.leave(4001, 'OIDC session revoked');
          return;
        }
        registerActiveWsClient(client, auth);
        if (slot) slot.connected = true;
        this.broadcastSnapshots();
        return;
      } catch {
        // Reconnection window expired
      }
    }

    this.clientPlayerMap.delete(client.sessionId);
    const hasOtherClientForPlayer = [...this.clientPlayerMap.values()].includes(playerId);

    if (this.controller.status === 'waiting' && !hasOtherClientForPlayer) {
      this.controller.players = this.controller.players.filter((p) => p.id !== playerId);
      this.controller.players.forEach((p, idx) => (p.seatIndex = idx));
      if (this.controller.hostId === playerId) {
        const nextHuman = this.controller.players.find((p) => !p.isBot);
        this.controller.hostId = nextHuman?.id ?? '';
        if (nextHuman) nextHuman.ready = true;
      }
      if (slot) this.controller.pushSystemChat(`${slot.name} đã rời phòng.`);
    } else if (slot && hasOtherClientForPlayer) {
      slot.connected = true;
    }

    this.syncPresence();
    this.broadcastSnapshots();
  }

  onDispose() {
    this.controller.dispose();
    unregisterRoomSummary(this.roomId);
  }

  private handleReaction(client: Client, emoji: string) {
    const clean = emoji.trim().slice(0, 8);
    if (!clean) return;
    const playerId = this.clientPlayerMap.get(client.sessionId);
    const slot = this.controller.players.find((p) => p.id === playerId);
    if (!slot) return;

    const event: ReactionEvent = {
      id: `r-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: slot.id,
      senderName: slot.name,
      emoji: clean,
      timestamp: Date.now(),
    };
    this.broadcast('reaction', event);
  }

  private syncPresence() {
    registerRoomSummary({
      roomId: this.roomId,
      code: this.controller.code,
      gameId: this.controller.plugin.id,
      gameName: this.controller.plugin.name,
      hostName: this.controller.players.find((p) => p.id === this.controller.hostId)?.name ?? 'Chủ phòng',
      isPrivate: this.controller.isPrivate,
      status: this.controller.status,
      playerCount: this.controller.players.length,
      maxPlayers: this.controller.plugin.maxPlayers,
      createdAt: this.createdAt,
    });
  }

  private broadcastSnapshots() {
    for (const client of this.clients) {
      const viewerId = this.clientPlayerMap.get(client.sessionId) ?? '';
      client.send('snapshot', this.controller.buildSnapshotForViewer(viewerId));
    }
  }
}

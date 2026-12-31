import { Client, type Room } from 'colyseus.js';
import type {
  BotLevel,
  CreateRoomOptions,
  GameSessionTransport,
  JoinRoomOptions,
  PresenceSummary,
  ReactionEvent,
  RoomSnapshot,
} from '@boardgames/protocol';

export function getServerHttpBase(): string {
  if (import.meta.env.VITE_SERVER_URL) {
    return String(import.meta.env.VITE_SERVER_URL).replace(/\/+$/, '');
  }
  return window.location.origin;
}

export function getServerWsBase(): string {
  return getServerHttpBase().replace(/^http/, 'ws');
}

export interface PresenceOptions {
  onStatusChange?: (connected: boolean) => void;
  onSessionExpired?: () => void;
}

export function connectPresence(
  onUpdate: (summary: PresenceSummary) => void,
  options?: PresenceOptions,
): () => void {
  let disposed = false;
  let room: Room | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;

  const scheduleReconnect = () => {
    if (disposed || reconnectTimer !== null) return;
    const delay = Math.min(1000 * 2 ** attempt, 15000);
    attempt += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (disposed) return;
    try {
      const client = new Client(getServerWsBase());
      const nextRoom = await client.joinOrCreate('presence');
      if (disposed) {
        void nextRoom.leave(true);
        return;
      }
      room = nextRoom;
      attempt = 0;
      options?.onStatusChange?.(true);

      nextRoom.onMessage('presence', (summary: PresenceSummary) => {
        if (!disposed) onUpdate(summary);
      });
      nextRoom.onError(() => {
        if (!disposed) options?.onStatusChange?.(false);
      });
      nextRoom.onLeave((code) => {
        if (disposed || room !== nextRoom) return;
        room = null;
        options?.onStatusChange?.(false);
        if (code === 4001) {
          options?.onSessionExpired?.();
          return;
        }
        scheduleReconnect();
      });
    } catch {
      if (!disposed) {
        options?.onStatusChange?.(false);
        scheduleReconnect();
      }
    }
  };

  void connect();

  return () => {
    disposed = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const active = room;
    room = null;
    void active?.leave(true);
  };
}

export interface ColyseusTransportCallbacks {
  onSessionExpired?: () => void;
  onConnectionStateChange?: (state: 'connected' | 'reconnecting' | 'disconnected', error?: string) => void;
}

const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000];

export class ColyseusTransport<
  TState = unknown,
  TMove = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> implements GameSessionTransport<TState, TMove, TConfig>
{
  private client: Client;
  private room: Room | null = null;
  private snapshot: RoomSnapshot<TState, TConfig> | null = null;
  private listeners = new Set<(snap: RoomSnapshot<TState, TConfig>) => void>();
  private reactionListeners = new Set<(ev: ReactionEvent) => void>();
  private callbacks?: ColyseusTransportCallbacks;
  private reconnectionToken: string | null = null;
  private intentionallyLeft = false;
  private reconnecting = false;
  private reconnectTimer: number | null = null;

  private constructor(client: Client, callbacks?: ColyseusTransportCallbacks) {
    this.client = client;
    this.callbacks = callbacks;
  }

  static async createRoom<S, M, C extends Record<string, unknown>>(
    options: CreateRoomOptions<C>,
    callbacks?: ColyseusTransportCallbacks,
  ): Promise<ColyseusTransport<S, M, C>> {
    const client = new Client(getServerWsBase());
    const transport = new ColyseusTransport<S, M, C>(client, callbacks);
    const room = await client.create('game_room', {
      gameId: options.gameId,
      isPrivate: options.isPrivate,
      mode: options.mode,
      playerId: options.playerId,
      playerName: options.playerName,
      avatarSeed: options.avatarSeed,
      config: options.config,
    });
    transport.attachRoom(room);
    return transport;
  }

  static async joinRoom<S, M, C extends Record<string, unknown>>(
    options: JoinRoomOptions,
    callbacks?: ColyseusTransportCallbacks,
  ): Promise<ColyseusTransport<S, M, C>> {
    let targetRoomId = options.roomId;
    if (!targetRoomId && options.code) {
      const res = await fetch(`${getServerHttpBase()}/api/rooms/resolve/${encodeURIComponent(options.code)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error('Không tìm thấy phòng với mã này.');
      }
      const json = (await res.json()) as { roomId: string };
      targetRoomId = json.roomId;
    }
    if (!targetRoomId) {
      throw new Error('Thiếu mã phòng.');
    }

    const client = new Client(getServerWsBase());
    const transport = new ColyseusTransport<S, M, C>(client, callbacks);
    const room = await client.joinById(targetRoomId, {
      playerId: options.playerId,
      playerName: options.playerName,
      avatarSeed: options.avatarSeed,
    });
    transport.attachRoom(room);
    return transport;
  }

  private attachRoom(room: Room) {
    this.room = room;
    this.reconnectionToken = room.reconnectionToken;
    this.reconnecting = false;
    this.callbacks?.onConnectionStateChange?.('connected');

    room.onMessage('snapshot', (snap: RoomSnapshot<TState, TConfig>) => {
      this.snapshot = snap;
      for (const listener of this.listeners) listener(snap);
    });
    room.onMessage('reaction', (ev: ReactionEvent) => {
      for (const listener of this.reactionListeners) listener(ev);
    });
    room.onMessage('room_error', (payload: { message: string }) => {
      if (this.snapshot) {
        this.snapshot = { ...this.snapshot, lastError: payload.message };
        for (const listener of this.listeners) listener(this.snapshot);
      }
    });
    room.onError((_code, message) => {
      if (this.intentionallyLeft || this.room !== room) return;
      if (this.snapshot && message) {
        this.snapshot = { ...this.snapshot, lastError: message };
        for (const listener of this.listeners) listener(this.snapshot);
      }
    });
    room.onLeave((code) => {
      if (this.intentionallyLeft || this.room !== room) return;
      this.room = null;
      if (code === 4001) {
        this.callbacks?.onSessionExpired?.();
        return;
      }
      if (code === 1000) {
        this.callbacks?.onConnectionStateChange?.('disconnected');
        return;
      }
      void this.attemptReconnect();
    });
  }

  private async attemptReconnect() {
    if (this.reconnecting || this.intentionallyLeft) return;
    if (!this.reconnectionToken) {
      this.callbacks?.onConnectionStateChange?.('disconnected', 'Mất kết nối với phòng chơi.');
      return;
    }

    this.reconnecting = true;
    this.callbacks?.onConnectionStateChange?.('reconnecting');

    for (const delayMs of RECONNECT_DELAYS_MS) {
      if (this.intentionallyLeft) return;
      await new Promise<void>((resolve) => {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          resolve();
        }, delayMs);
      });
      if (this.intentionallyLeft) return;
      try {
        const reconnected = await this.client.reconnect(this.reconnectionToken);
        if (this.intentionallyLeft) {
          void reconnected.leave(true);
          return;
        }
        this.attachRoom(reconnected);
        return;
      } catch {
        // retry with next backoff delay
      }
    }

    this.reconnecting = false;
    if (!this.intentionallyLeft) {
      this.callbacks?.onConnectionStateChange?.(
        'disconnected',
        'Mất kết nối với máy chủ. Đã quay về sảnh.',
      );
    }
  }

  getSnapshot() {
    return this.snapshot;
  }

  subscribe(listener: (snapshot: RoomSnapshot<TState, TConfig>) => void): () => void {
    this.listeners.add(listener);
    if (this.snapshot) listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  onReaction(listener: (reaction: ReactionEvent) => void): () => void {
    this.reactionListeners.add(listener);
    return () => this.reactionListeners.delete(listener);
  }

  async toggleReady() {
    this.room?.send('toggle_ready');
  }

  async updateConfig(patch: Partial<TConfig>) {
    this.room?.send('update_config', patch);
  }

  async addBot(level: BotLevel = 'medium') {
    this.room?.send('add_bot', { level });
  }

  async removeBot(botId: string) {
    this.room?.send('remove_bot', { botId });
  }

  async startGame() {
    this.room?.send('start_game');
  }

  async sendMove(move: TMove) {
    this.room?.send('move', move);
  }

  async resign() {
    this.room?.send('resign');
  }

  async offerDraw() {
    this.room?.send('offer_draw');
  }

  async respondDraw(accept: boolean) {
    this.room?.send('respond_draw', { accept });
  }

  async requestUndo() {
    this.room?.send('request_undo');
  }

  async respondUndo(accept: boolean) {
    this.room?.send('respond_undo', { accept });
  }

  async returnToLobby() {
    this.room?.send('return_to_lobby');
  }

  async requestRematch() {
    this.room?.send('rematch');
  }

  async sendChat(text: string) {
    this.room?.send('chat', { text });
  }

  async sendReaction(emoji: string) {
    this.room?.send('reaction', { emoji });
  }

  async leave() {
    this.intentionallyLeft = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const active = this.room;
    this.room = null;
    this.listeners.clear();
    this.reactionListeners.clear();
    await active?.leave(true);
  }
}

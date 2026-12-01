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
    return String(import.meta.env.VITE_SERVER_URL);
  }
  const { protocol, hostname } = window.location;
  return `${protocol}//${hostname}:2567`;
}

export function getServerWsBase(): string {
  return getServerHttpBase().replace(/^http/, 'ws');
}

export async function connectPresence(onUpdate: (summary: PresenceSummary) => void): Promise<() => void> {
  const client = new Client(getServerWsBase());
  const room = await client.joinOrCreate('presence');
  room.onMessage('presence', (summary: PresenceSummary) => onUpdate(summary));
  return () => {
    void room.leave();
  };
}

export class ColyseusTransport<
  TState = unknown,
  TMove = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> implements GameSessionTransport<TState, TMove, TConfig>
{
  private room: Room | null = null;
  private snapshot: RoomSnapshot<TState, TConfig> | null = null;
  private listeners = new Set<(snap: RoomSnapshot<TState, TConfig>) => void>();
  private reactionListeners = new Set<(ev: ReactionEvent) => void>();

  static async createRoom<S, M, C extends Record<string, unknown>>(
    options: CreateRoomOptions<C>,
  ): Promise<ColyseusTransport<S, M, C>> {
    const transport = new ColyseusTransport<S, M, C>();
    const client = new Client(getServerWsBase());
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
  ): Promise<ColyseusTransport<S, M, C>> {
    let targetRoomId = options.roomId;
    if (!targetRoomId && options.code) {
      const res = await fetch(`${getServerHttpBase()}/api/rooms/resolve/${encodeURIComponent(options.code)}`);
      if (!res.ok) {
        throw new Error('Không tìm thấy phòng với mã này.');
      }
      const json = (await res.json()) as { roomId: string };
      targetRoomId = json.roomId;
    }
    if (!targetRoomId) {
      throw new Error('Thiếu mã phòng.');
    }

    const transport = new ColyseusTransport<S, M, C>();
    const client = new Client(getServerWsBase());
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
    await this.room?.leave(true);
    this.room = null;
    this.listeners.clear();
    this.reactionListeners.clear();
  }
}

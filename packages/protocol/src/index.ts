export type BotLevel = 'easy' | 'medium' | 'hard';

export type PlayMode = 'online-public' | 'online-private' | 'offline-bot' | 'pass-and-play' | 'solo';

export interface PlayerSlot {
  id: string;
  name: string;
  avatarSeed: string;
  isBot: boolean;
  botLevel?: BotLevel;
  connected: boolean;
  ready: boolean;
  seatIndex: number;
}

export interface RoomSummary {
  roomId: string;
  code: string;
  gameId: string;
  gameName: string;
  hostName: string;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  createdAt: number;
}

export interface PresenceSummary {
  total: number;
  idle: number;
  playing: number;
  rooms: RoomSummary[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  kind: 'chat' | 'system';
  channel?: 'all' | 'wolves' | 'lovers' | 'dead';
}

export interface ReactionEvent {
  id: string;
  senderId: string;
  senderName: string;
  emoji: string;
  timestamp: number;
}

export type ActiveWindowKind = 'turn' | 'simultaneous' | 'reaction-window' | 'vote' | 'auction' | 'trade';

export interface ActiveWindow {
  windowId: string;
  kind: ActiveWindowKind;
  eligibleActorIds: string[];
  publicActiveActorIds: string[];
  durationMs: number | null;
  resetTimerOnMove?: boolean;
  clockOwnerId?: string | null;
}

export interface PlayerClockState {
  remainingMs: number;
  incrementMs: number;
}

export interface PendingMatchProposal {
  fromId: string;
  expiresAtMs: number;
}

export interface RoomSnapshot<TState = unknown, TConfig = Record<string, unknown>> {
  roomId: string;
  code: string;
  gameId: string;
  mode: PlayMode;
  isPrivate: boolean;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  players: PlayerSlot[];
  config: TConfig;
  gameState: TState | null;
  stateVersion: number;
  activeWindow: ActiveWindow | null;
  turnDeadlineMs: number | null;
  clocks: Record<string, PlayerClockState> | null;
  activeClockPlayerId: string | null;
  pendingDrawOffer: PendingMatchProposal | null;
  pendingUndoRequest: PendingMatchProposal | null;
  chat: ChatMessage[];
  lastError?: string | null;
}

export interface CreateRoomOptions<TConfig = Record<string, unknown>> {
  gameId: string;
  mode: PlayMode;
  isPrivate: boolean;
  playerName: string;
  playerId: string;
  avatarSeed: string;
  config?: Partial<TConfig>;
  botCount?: number;
  botLevel?: BotLevel;
}

export interface JoinRoomOptions {
  roomId?: string;
  code?: string;
  playerName: string;
  playerId: string;
  avatarSeed: string;
}

export interface GameSessionTransport<TState = unknown, TMove = unknown, TConfig = Record<string, unknown>> {
  getSnapshot(): RoomSnapshot<TState, TConfig> | null;
  subscribe(listener: (snapshot: RoomSnapshot<TState, TConfig>) => void): () => void;
  onReaction(listener: (reaction: ReactionEvent) => void): () => void;
  toggleReady(): Promise<void>;
  updateConfig(patch: Partial<TConfig>): Promise<void>;
  addBot(level?: BotLevel): Promise<void>;
  removeBot(botId: string): Promise<void>;
  startGame(): Promise<void>;
  sendMove(move: TMove): Promise<void>;
  resign(): Promise<void>;
  offerDraw(): Promise<void>;
  respondDraw(accept: boolean): Promise<void>;
  requestUndo(): Promise<void>;
  respondUndo(accept: boolean): Promise<void>;
  returnToLobby(): Promise<void>;
  requestRematch(): Promise<void>;
  sendChat(text: string): Promise<void>;
  sendReaction(emoji: string): Promise<void>;
  leave(): Promise<void>;
}

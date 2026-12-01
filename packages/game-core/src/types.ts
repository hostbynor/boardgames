import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';

export type GameCategory = 'board' | 'card' | 'other';
export type GamePrimitiveGroup = 'grid-board' | 'card-deck' | 'dice-board' | 'party-deduction' | 'physics-2d';
export type ClockMode = 'none' | 'per-turn' | 'phase-window' | 'chess-clock';

export interface GameConfigOption {
  value: string | number | boolean;
  label: string;
}

export interface GameConfigField {
  key: string;
  label: string;
  type: 'boolean' | 'select' | 'number';
  description?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: GameConfigOption[];
}

export interface GameResult {
  finished: boolean;
  winnerIds: string[];
  isDraw: boolean;
  reason?: string;
  scores?: Record<string, number>;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export interface GameCatalogEntry {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  category: GameCategory;
  primitiveGroup: GamePrimitiveGroup;
  minPlayers: number;
  maxPlayers: number;
  badge?: 'HOT' | 'NEW' | 'MẪU';
  implemented: boolean;
}

export interface GamePlugin<
  TState = unknown,
  TMove = unknown,
  TConfig extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription: string;
  readonly category: GameCategory;
  readonly primitiveGroup: GamePrimitiveGroup;
  readonly minPlayers: number;
  readonly maxPlayers: number;
  readonly supportsOfflineBot: boolean;
  readonly supportsPassAndPlay: boolean;
  readonly supportsSolo: boolean;
  readonly hasHiddenInfo: boolean;
  readonly turnTimeSeconds: number;
  readonly clockMode?: ClockMode;
  readonly supportsUndo?: boolean;
  readonly supportsDrawOffer?: boolean;
  readonly supportsResign?: boolean;
  readonly defaultConfig: TConfig;
  readonly configSchema: GameConfigField[];

  createInitialState(players: PlayerSlot[], config: TConfig, seed: number): TState;
  getCurrentPlayerId(state: TState): string | null;
  getActiveWindow?(state: TState): ActiveWindow | null;
  validateMove(state: TState, playerId: string, move: TMove): ValidationResult;
  applyMove(state: TState, playerId: string, move: TMove): TState;
  onWindowTimeout?(state: TState, windowId: string, rng: () => number): TState;
  onPlayerResign?(state: TState, playerId: string): TState;
  getInitialClockConfig?(config: TConfig): { initialMs: number; incrementMs: number } | null;
  getResult(state: TState): GameResult;
  computeBotMove(state: TState, botId: string, level: BotLevel, rng: () => number): TMove | null;
  sanitizeStateForPlayer?(state: TState, viewerId: string): TState;
}

export function resolveActiveWindow<TState, TMove, TConfig extends Record<string, unknown>>(
  plugin: GamePlugin<TState, TMove, TConfig>,
  state: TState,
  stateVersion = 0,
): ActiveWindow | null {
  if (plugin.getActiveWindow) {
    return plugin.getActiveWindow(state);
  }
  const currentId = plugin.getCurrentPlayerId(state);
  if (!currentId) return null;
  return {
    windowId: `turn-${stateVersion}-${currentId}`,
    kind: 'turn',
    eligibleActorIds: [currentId],
    publicActiveActorIds: [currentId],
    durationMs: plugin.turnTimeSeconds > 0 ? plugin.turnTimeSeconds * 1000 : null,
    resetTimerOnMove: true,
    clockOwnerId: plugin.clockMode === 'chess-clock' ? currentId : null,
  };
}

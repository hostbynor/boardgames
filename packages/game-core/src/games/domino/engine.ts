import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface DominoConfig extends Record<string, unknown> {
  targetScore: number;
}

export type DominoMove =
  | { type: 'play'; tileId: string; side: 'left' | 'right' }
  | { type: 'draw' }
  | { type: 'pass' };

export interface DominoState {
  playerIds: string[];
  hands: Record<string, DominoTile[]>;
  boneyard: DominoTile[];
  boneyardCount: number;
  chain: DominoTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  scores: Record<string, number>;
  currentTurnIndex: number;
  consecutivePasses: number;
  roundNumber: number;
  winnerId: string | null;
  isDraw: boolean;
  lastActionText: string;
  seedStep: number;
  config: DominoConfig;
}

function buildDominoSet(rng: () => number): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) tiles.push({ id: `d-${a}-${b}`, a, b });
  }
  return shuffleWithRng(tiles, rng);
}

function canPlayOnSide(tile: DominoTile, end: number | null): boolean {
  return end === null || tile.a === end || tile.b === end;
}

function orientTile(tile: DominoTile, end: number | null, side: 'left' | 'right'): DominoTile {
  if (end === null) return tile;
  if (side === 'left') return tile.b === end ? tile : { ...tile, a: tile.b, b: tile.a };
  return tile.a === end ? tile : { ...tile, a: tile.b, b: tile.a };
}

function handPips(hand: DominoTile[]): number {
  return hand.reduce((sum, t) => sum + t.a + t.b, 0);
}

function startNewRound(
  playerIds: string[],
  scores: Record<string, number>,
  roundNumber: number,
  forcedStarterId: string | null,
  seed: number,
  config: DominoConfig,
  banner: string,
): DominoState {
  const rng = createRng(seed);
  const deck = buildDominoSet(rng);
  const perHand = 7;
  const hands: Record<string, DominoTile[]> = {};
  for (const id of playerIds) hands[id] = deck.splice(0, perHand);

  let starterIdx = forcedStarterId ? Math.max(0, playerIds.indexOf(forcedStarterId)) : 0;
  if (!forcedStarterId) {
    // Highest double opens round 1
    let bestDouble = -1;
    playerIds.forEach((id, idx) => {
      for (const t of hands[id]) {
        if (t.a === t.b && t.a > bestDouble) {
          bestDouble = t.a;
          starterIdx = idx;
        }
      }
    });
  }

  return {
    playerIds,
    hands,
    boneyard: deck,
    boneyardCount: deck.length,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    scores,
    currentTurnIndex: starterIdx,
    consecutivePasses: 0,
    roundNumber,
    winnerId: null,
    isDraw: false,
    lastActionText: banner,
    seedStep: seed + 1,
    config,
  };
}

export const dominoPlugin: GamePlugin<DominoState, DominoMove, DominoConfig> = {
  id: 'domino',
  slug: 'domino',
  name: 'Domino',
  shortDescription: 'Nối quân theo số chấm; hỗ trợ rút nọc online, quân đôi mở màn và đấu nhiều ván.',
  category: 'board',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  defaultConfig: { targetScore: 50 },
  configSchema: [
    {
      key: 'targetScore',
      label: 'Điểm thắng trận',
      type: 'select',
      options: [
        { value: 1, label: '1 ván nhanh' },
        { value: 50, label: '50 điểm' },
        { value: 100, label: '100 điểm' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: DominoConfig, seed: number): DominoState {
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    return startNewRound(
      players.map((p) => p.id),
      scores,
      1,
      null,
      seed,
      { targetScore: config.targetScore || 50 },
      'Ván 1: Người có quân đôi lớn nhất đi trước.',
    );
  },

  getCurrentPlayerId(state: DominoState): string | null {
    if (state.winnerId || state.isDraw) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: DominoState, playerId: string, move: DominoMove) {
    if (state.winnerId || state.isDraw) return { valid: false, reason: 'Trận đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    const hand = state.hands[playerId] ?? [];
    if (move.type === 'draw') {
      if (state.boneyard.length === 0) return { valid: false, reason: 'Nọc đã hết quân.' };
      const hasPlayable = hand.some((t) => canPlayOnSide(t, state.leftEnd) || canPlayOnSide(t, state.rightEnd));
      return hasPlayable ? { valid: false, reason: 'Bạn vẫn có quân đánh được.' } : { valid: true };
    }
    if (move.type === 'pass') {
      const hasPlayable = hand.some((t) => canPlayOnSide(t, state.leftEnd) || canPlayOnSide(t, state.rightEnd));
      if (hasPlayable || state.boneyard.length > 0) {
        return { valid: false, reason: 'Cần đánh hoặc rút quân trước khi bỏ lượt.' };
      }
      return { valid: true };
    }
    const tile = hand.find((t) => t.id === move.tileId);
    if (!tile) return { valid: false, reason: 'Không có quân này.' };
    const end = move.side === 'left' ? state.leftEnd : state.rightEnd;
    return canPlayOnSide(tile, end) ? { valid: true } : { valid: false, reason: 'Không khớp số chấm.' };
  },

  applyMove(state: DominoState, playerId: string, move: DominoMove): DominoState {
    const total = state.playerIds.length;
    const hands = { ...state.hands };

    if (move.type === 'draw') {
      const yard = [...state.boneyard];
      const drawn = yard.pop()!;
      hands[playerId] = [...hands[playerId], drawn];
      return {
        ...state,
        hands,
        boneyard: yard,
        boneyardCount: yard.length,
        lastActionText: 'Rút thêm 1 quân.',
      };
    }

    if (move.type === 'pass') {
      const passes = state.consecutivePasses + 1;
      if (passes >= total) {
        const sorted = [...state.playerIds].sort((a, b) => handPips(hands[a]) - handPips(hands[b]));
        const lowPips = handPips(hands[sorted[0]]);
        const tied = sorted.filter((id) => handPips(hands[id]) === lowPips);
        if (tied.length > 1) {
          return state.config.targetScore <= 1
            ? { ...state, isDraw: true, lastActionText: 'Hòa chấm — không ai ghi điểm!' }
            : startNewRound(state.playerIds, state.scores, state.roundNumber + 1, null, state.seedStep, state.config, 'Ván trước hòa chấm — sang ván mới!');
        }
        const winner = sorted[0];
        const pts = state.playerIds.reduce((sum, id) => (id === winner ? sum : sum + handPips(hands[id])), 0);
        const scores = { ...state.scores, [winner]: (state.scores[winner] ?? 0) + pts };
        if (state.config.targetScore <= 1 || scores[winner] >= state.config.targetScore) {
          return { ...state, scores, winnerId: winner, lastActionText: `Đếm chấm thắng (+${pts} điểm)!` };
        }
        return startNewRound(state.playerIds, scores, state.roundNumber + 1, winner, state.seedStep, state.config, `Thắng ván (+${pts}đ)! Sang ván ${state.roundNumber + 1}.`);
      }
      return { ...state, consecutivePasses: passes, currentTurnIndex: (state.currentTurnIndex + 1) % total, lastActionText: 'Bỏ lượt.' };
    }

    const hand = [...hands[playerId]];
    const idx = hand.findIndex((t) => t.id === move.tileId);
    const [raw] = hand.splice(idx, 1);
    hands[playerId] = hand;

    const oriented = orientTile(raw, move.side === 'left' ? state.leftEnd : state.rightEnd, move.side);
    const nextChain =
      state.chain.length === 0 ? [oriented] : move.side === 'left' ? [oriented, ...state.chain] : [...state.chain, oriented];
    const leftEnd = nextChain[0].a;
    const rightEnd = nextChain[nextChain.length - 1].b;

    if (hand.length === 0) {
      const pts = state.playerIds.reduce((sum, id) => (id === playerId ? sum : sum + handPips(hands[id])), 0);
      const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + Math.max(1, pts) };
      if (state.config.targetScore <= 1 || scores[playerId] >= state.config.targetScore) {
        return { ...state, hands, chain: nextChain, leftEnd, rightEnd, scores, winnerId: playerId, lastActionText: `Hết quân! Thắng trận (+${pts}đ).` };
      }
      return startNewRound(state.playerIds, scores, state.roundNumber + 1, playerId, state.seedStep, state.config, `Hết quân (+${pts}đ)! Sang ván ${state.roundNumber + 1}.`);
    }

    return {
      ...state,
      hands,
      chain: nextChain,
      leftEnd,
      rightEnd,
      consecutivePasses: 0,
      currentTurnIndex: (state.currentTurnIndex + 1) % total,
      lastActionText: `Đánh [${oriented.a}|${oriented.b}].`,
    };
  },

  getResult(state: DominoState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, scores: state.scores, reason: 'Đạt mốc điểm Domino' };
    }
    if (state.isDraw) {
      return { finished: true, winnerIds: [], isDraw: true, scores: state.scores, reason: 'Bằng điểm chấm' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: DominoState, botId: string, level: BotLevel, rng: () => number): DominoMove | null {
    const hand = state.hands[botId] ?? [];
    const options: DominoMove[] = [];
    for (const tile of hand) {
      if (canPlayOnSide(tile, state.leftEnd)) options.push({ type: 'play', tileId: tile.id, side: 'left' });
      else if (canPlayOnSide(tile, state.rightEnd)) options.push({ type: 'play', tileId: tile.id, side: 'right' });
    }
    if (options.length > 0) {
      if (level === 'easy') return options[Math.floor(rng() * options.length)];
      options.sort((m1, m2) => {
        const t1 = hand.find((t) => t.id === (m1 as { tileId: string }).tileId)!;
        const t2 = hand.find((t) => t.id === (m2 as { tileId: string }).tileId)!;
        return t2.a + t2.b - (t1.a + t1.b);
      });
      return options[0];
    }
    if (state.boneyard.length > 0) return { type: 'draw' };
    return { type: 'pass' };
  },

  sanitizeStateForPlayer(state: DominoState, viewerId: string): DominoState {
    const safeHands: Record<string, DominoTile[]> = {};
    for (const id of state.playerIds) {
      safeHands[id] =
        id === viewerId || state.winnerId
          ? state.hands[id]
          : state.hands[id].map((_, i) => ({ id: `h-${i}`, a: -1, b: -1 }));
    }
    return {
      ...state,
      boneyardCount: state.boneyard.length,
      boneyard: [],
      hands: safeHands,
    };
  },
};

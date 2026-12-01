import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, randomInt, shuffleWithRng } from '../../prng.js';
import { redactHands } from '../../primitives/cardDeck.js';
import type { GamePlugin } from '../../types.js';

export type LiarRank = 'Q' | 'K' | 'A' | 'JOKER';

export interface LiarCard {
  id: string;
  rank: LiarRank;
}

export interface BaiBipConfig extends Record<string, unknown> {
  wiresCount: number;
}

export type BaiBipMove =
  | { type: 'play'; cardIds: string[] }
  | { type: 'call_bluff' };

export interface BaiBipPlay {
  playerId: string;
  cards: LiarCard[];
}

export interface BaiBipState {
  playerIds: string[];
  eliminated: string[];
  hands: Record<string, LiarCard[]>;
  targetRank: 'Q' | 'K' | 'A';
  lastPlay: BaiBipPlay | null;
  /** Persistent 6-wire bomb state per player */
  wiresLeft: Record<string, number>;
  lethalWireIndex: Record<string, number>;
  currentTurnIndex: number;
  roundNumber: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: BaiBipConfig;
}

const TARGETS: readonly ('Q' | 'K' | 'A')[] = ['Q', 'K', 'A'];

function buildLiarsDeck(rng: () => number): LiarCard[] {
  const cards: LiarCard[] = [];
  let seq = 0;
  for (const r of ['Q', 'K', 'A'] as const) {
    for (let i = 0; i < 6; i++) cards.push({ id: `lb-${seq++}`, rank: r });
  }
  cards.push({ id: `lb-${seq++}`, rank: 'JOKER' });
  cards.push({ id: `lb-${seq++}`, rank: 'JOKER' });
  return shuffleWithRng(cards, rng);
}

function dealRound(
  playerIds: string[],
  eliminated: string[],
  wiresLeft: Record<string, number>,
  lethalWireIndex: Record<string, number>,
  roundNumber: number,
  seed: number,
  config: BaiBipConfig,
  bannerText: string,
): BaiBipState {
  const rng = createRng(seed);
  const deck = buildLiarsDeck(rng);
  const hands: Record<string, LiarCard[]> = {};
  const alive = playerIds.filter((id) => !eliminated.includes(id));

  for (const id of playerIds) {
    hands[id] = alive.includes(id) ? deck.splice(0, 5) : [];
  }
  const targetRank = TARGETS[Math.floor(rng() * TARGETS.length)];

  return {
    playerIds,
    eliminated,
    hands,
    targetRank,
    lastPlay: null,
    wiresLeft,
    lethalWireIndex,
    currentTurnIndex: playerIds.indexOf(alive[0]),
    roundNumber,
    winnerId: alive.length === 1 ? alive[0] : null,
    lastActionText: `${bannerText} Vòng #${roundNumber}: Bài thật là "${targetRank}" (hoặc Joker).`,
    seedStep: seed + 1,
    config,
  };
}

function nextWithCardsIndex(state: BaiBipState, from: number): number {
  const total = state.playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (from + i) % total;
    const id = state.playerIds[idx];
    if (!state.eliminated.includes(id) && (state.hands[id]?.length ?? 0) > 0) return idx;
  }
  return from;
}

export const baiBipPlugin: GamePlugin<BaiBipState, BaiBipMove, BaiBipConfig> = {
  id: 'bai-bip',
  slug: 'bai-bip',
  name: 'Bài Bịp',
  shortDescription: 'Liar’s Deck: 20 lá (Q, K, A, Joker), đánh úp 1–3 lá, Tố nói dối và cắt dây bom.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 20,
  defaultConfig: { wiresCount: 6 },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: BaiBipConfig, seed: number): BaiBipState {
    const rng = createRng(seed);
    const wiresLeft: Record<string, number> = {};
    const lethalWireIndex: Record<string, number> = {};
    for (const p of players) {
      wiresLeft[p.id] = 6;
      lethalWireIndex[p.id] = randomInt(rng, 1, 6);
    }
    return dealRound(
      players.map((p) => p.id),
      [],
      wiresLeft,
      lethalWireIndex,
      1,
      seed + 1,
      { wiresCount: 6 },
      'Bắt đầu!',
    );
  },

  getCurrentPlayerId(state: BaiBipState): string | null {
    if (state.winnerId) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: BaiBipState, playerId: string, move: BaiBipMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (move.type === 'call_bluff') {
      return state.lastPlay && state.lastPlay.playerId !== playerId
        ? { valid: true }
        : { valid: false, reason: 'Chưa có lượt đánh úp nào để Tố.' };
    }
    const hand = state.hands[playerId] ?? [];
    if (move.cardIds.length < 1 || move.cardIds.length > 3) {
      return { valid: false, reason: 'Chọn từ 1 đến 3 lá bài.' };
    }
    const ok = move.cardIds.every((id) => hand.some((c) => c.id === id));
    return ok ? { valid: true } : { valid: false, reason: 'Bài không nằm trên tay bạn.' };
  },

  applyMove(state: BaiBipState, playerId: string, move: BaiBipMove): BaiBipState {
    if (move.type === 'call_bluff') {
      const lp = state.lastPlay!;
      const wasTruth = lp.cards.every((c) => c.rank === state.targetRank || c.rank === 'JOKER');
      const loserId = wasTruth ? playerId : lp.playerId;

      const wiresLeft = { ...state.wiresLeft };
      const cutWire = wiresLeft[loserId];
      wiresLeft[loserId] = Math.max(0, cutWire - 1);
      const exploded = cutWire === state.lethalWireIndex[loserId] || wiresLeft[loserId] === 0;

      const eliminated = exploded ? [...state.eliminated, loserId] : state.eliminated;
      const alive = state.playerIds.filter((id) => !eliminated.includes(id));

      if (alive.length <= 1) {
        return {
          ...state,
          wiresLeft,
          eliminated,
          winnerId: alive[0] ?? playerId,
          lastActionText: exploded ? 'BÙM! Trúng dây nổ — người cuối cùng chiến thắng!' : 'Kết thúc!',
        };
      }

      const msg = exploded
        ? `${wasTruth ? 'Tố nhầm' : 'Tố trúng'}! Bom nổ loại 1 người!`
        : `${wasTruth ? 'Tố nhầm' : 'Tố trúng'}! Cắt 1 dây an toàn (còn ${wiresLeft[loserId]} dây).`;

      return dealRound(
        state.playerIds,
        eliminated,
        wiresLeft,
        state.lethalWireIndex,
        state.roundNumber + 1,
        state.seedStep,
        state.config,
        msg,
      );
    }

    const hand = state.hands[playerId];
    const picked = hand.filter((c) => move.cardIds.includes(c.id));
    const hands = { ...state.hands, [playerId]: hand.filter((c) => !move.cardIds.includes(c.id)) };

    const nextIdx = nextWithCardsIndex({ ...state, hands }, state.currentTurnIndex);
    const nextId = state.playerIds[nextIdx];
    // If all other alive players have 0 cards, next player MUST call bluff (handled by nextIdx === currentTurnIndex or UI)
    return {
      ...state,
      hands,
      lastPlay: { playerId, cards: picked },
      currentTurnIndex: nextId === playerId ? state.currentTurnIndex : nextIdx,
      lastActionText: `Đánh úp ${picked.length} lá "${state.targetRank}".`,
    };
  },

  getResult(state: BaiBipState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Sống sót cuối cùng trước bom 6 dây' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: BaiBipState, botId: string, level: BotLevel, rng: () => number): BaiBipMove | null {
    const hand = state.hands[botId] ?? [];
    if (state.lastPlay && state.lastPlay.playerId !== botId) {
      const othersEmpty = state.playerIds
        .filter((id) => id !== botId && !state.eliminated.includes(id))
        .every((id) => (state.hands[id]?.length ?? 0) === 0);
      if (othersEmpty || hand.length === 0) return { type: 'call_bluff' };
      const prob = state.lastPlay.cards.length === 3 ? 0.6 : 0.25;
      if (rng() < (level === 'easy' ? 0.15 : prob)) return { type: 'call_bluff' };
    }
    const matching = hand.filter((c) => c.rank === state.targetRank || c.rank === 'JOKER').slice(0, 3);
    if (matching.length > 0) return { type: 'play', cardIds: matching.map((c) => c.id) };
    return { type: 'play', cardIds: [hand[0].id] };
  },

  sanitizeStateForPlayer(state: BaiBipState, viewerId: string): BaiBipState {
    return {
      ...state,
      lethalWireIndex: {},
      lastPlay: state.lastPlay
        ? {
            ...state.lastPlay,
            cards: state.lastPlay.cards.map((_, i) => ({ id: `lp-${i}`, rank: 'Q' as LiarRank })),
          }
        : null,
      hands: redactHands(state.hands, viewerId, (_c, idx) => ({
        id: `h-${idx}`,
        rank: 'Q' as LiarRank,
      })) as Record<string, LiarCard[]>,
    };
  },
};

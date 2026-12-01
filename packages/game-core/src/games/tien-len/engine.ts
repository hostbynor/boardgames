import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng } from '../../prng.js';
import { redactHands } from '../../primitives/cardDeck.js';
import { createStandardDeck, formatRank, type PlayingCard, type PlayingSuit } from '../../primitives/playingCards.js';
import type { GamePlugin } from '../../types.js';

export interface TienLenConfig extends Record<string, unknown> {
  cardsPerPlayer: number;
  mustLeadThreeSpades: boolean;
}

export type TienLenMove =
  | { type: 'play'; cardIds: string[] }
  | { type: 'pass' };

export type ComboKind = 'single' | 'pair' | 'triple' | 'straight' | 'quad' | 'consec_pairs';

export interface ComboInfo {
  kind: ComboKind;
  length: number;
  highScore: number;
}

export interface TienLenState {
  playerIds: string[];
  hands: Record<string, PlayingCard[]>;
  tableCards: PlayingCard[];
  tableCombo: ComboInfo | null;
  lastPlayedBy: string | null;
  passedPlayers: string[];
  isFirstPlay: boolean;
  mustIncludeThreeSpades: boolean;
  currentTurnIndex: number;
  winnerId: string | null;
  winReason?: string;
  lastActionText: string;
  config: TienLenConfig;
}

const SUIT_WEIGHT: Record<PlayingSuit, number> = {
  spades: 0,
  clubs: 1,
  diamonds: 2,
  hearts: 3,
};

function tlRank(rank: number): number {
  return rank === 2 ? 15 : rank;
}

function cardPower(c: PlayingCard): number {
  return tlRank(c.rank) * 4 + SUIT_WEIGHT[c.suit];
}

function isThreeSpades(c: PlayingCard): boolean {
  return c.rank === 3 && c.suit === 'spades';
}

export function analyzeTienLenCombo(cards: PlayingCard[]): ComboInfo | null {
  if (cards.length === 0) return null;
  const sorted = [...cards].sort((a, b) => cardPower(a) - cardPower(b));
  const ranks = sorted.map((c) => tlRank(c.rank));
  const high = cardPower(sorted[sorted.length - 1]);

  if (sorted.length === 1) return { kind: 'single', length: 1, highScore: high };
  if (sorted.length === 2 && ranks[0] === ranks[1]) return { kind: 'pair', length: 2, highScore: high };
  if (sorted.length === 3 && ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
    return { kind: 'triple', length: 3, highScore: high };
  }
  if (sorted.length === 4 && ranks.every((r) => r === ranks[0])) {
    return { kind: 'quad', length: 4, highScore: high };
  }

  // Straight >= 3 (cannot contain 2)
  if (sorted.length >= 3 && !ranks.includes(15)) {
    let isStraight = true;
    for (let i = 1; i < ranks.length; i++) {
      if (ranks[i] !== ranks[i - 1] + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) return { kind: 'straight', length: sorted.length, highScore: high };
  }

  // Consecutive pairs (3 or 4 pairs, cannot contain 2)
  if (sorted.length >= 6 && sorted.length % 2 === 0 && !ranks.includes(15)) {
    let ok = true;
    for (let i = 0; i < ranks.length; i += 2) {
      if (ranks[i] !== ranks[i + 1]) ok = false;
      if (i > 0 && ranks[i] !== ranks[i - 2] + 1) ok = false;
    }
    if (ok) return { kind: 'consec_pairs', length: sorted.length / 2, highScore: high };
  }

  return null;
}

function chopTier(c: ComboInfo): number {
  if (c.kind === 'consec_pairs' && c.length === 3) return 1;
  if (c.kind === 'quad') return 2;
  if (c.kind === 'consec_pairs' && c.length >= 4) return 3;
  return 0;
}

function beatsTable(next: ComboInfo, table: ComboInfo | null): boolean {
  if (!table) return true;
  if (next.kind === table.kind && next.length === table.length && next.highScore > table.highScore) {
    return true;
  }
  // Full chop hierarchy: 3 đôi thông < Tứ quý < 4 đôi thông
  const nextChop = chopTier(next);
  const tableChop = chopTier(table);
  if (tableChop > 0 && nextChop > tableChop) return true;

  const tableRank = Math.floor(table.highScore / 4);
  if (table.kind === 'single' && tableRank === 15) {
    return nextChop >= 1;
  }
  if (table.kind === 'pair' && tableRank === 15) {
    return nextChop >= 2;
  }
  return false;
}

function checkToiTrang(hand: PlayingCard[]): string | null {
  if (hand.length !== 13) return null;
  const ranks = hand.map((c) => tlRank(c.rank));
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);

  if ((counts.get(15) ?? 0) === 4) return 'Tới trắng: Tứ quý 2!';
  const hasDragon = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].every((r) => (counts.get(r) ?? 0) >= 1);
  if (hasDragon) return 'Tới trắng: Sảnh Rồng!';

  let pairs = 0;
  for (const cnt of counts.values()) pairs += Math.floor(cnt / 2);
  if (pairs >= 6) return 'Tới trắng: 6 đôi!';

  // 5 đôi thông
  let consec = 0;
  for (let r = 3; r <= 14; r++) {
    if ((counts.get(r) ?? 0) >= 2) {
      consec++;
      if (consec >= 5) return 'Tới trắng: 5 đôi thông!';
    } else {
      consec = 0;
    }
  }
  return null;
}

function nextActiveIndex(playerIds: string[], passed: string[], current: number): number {
  const total = playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (current + i) % total;
    if (!passed.includes(playerIds[idx])) return idx;
  }
  return current;
}

function generateCandidateCombos(hand: PlayingCard[]): PlayingCard[][] {
  const sorted = [...hand].sort((a, b) => cardPower(a) - cardPower(b));
  const candidates: PlayingCard[][] = [];
  for (const c of sorted) candidates.push([c]);

  const byRank = new Map<number, PlayingCard[]>();
  for (const c of sorted) {
    const r = tlRank(c.rank);
    const list = byRank.get(r) ?? [];
    list.push(c);
    byRank.set(r, list);
  }

  for (const list of byRank.values()) {
    if (list.length >= 2) candidates.push(list.slice(0, 2));
    if (list.length >= 3) candidates.push(list.slice(0, 3));
    if (list.length === 4) candidates.push(list);
  }

  // Straights (3..14)
  for (let start = 3; start <= 12; start++) {
    const chain: PlayingCard[] = [];
    for (let r = start; r <= 14; r++) {
      const list = byRank.get(r);
      if (!list || list.length === 0) break;
      chain.push(list[0]);
      if (chain.length >= 3) candidates.push([...chain]);
    }
  }

  // Consecutive pairs (3 or 4)
  for (let start = 3; start <= 12; start++) {
    const pairs: PlayingCard[] = [];
    let count = 0;
    for (let r = start; r <= 14; r++) {
      const list = byRank.get(r);
      if (!list || list.length < 2) break;
      pairs.push(list[0], list[1]);
      count++;
      if (count >= 3) candidates.push([...pairs]);
    }
  }

  return candidates;
}

export const tienLenPlugin: GamePlugin<TienLenState, TienLenMove, TienLenConfig> = {
  id: 'tien-len',
  slug: 'tien-len',
  name: 'Tiến Lên',
  shortDescription: 'Chặt heo, đánh sảnh, tới trắng, hết bài trên tay trước để thắng.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  defaultConfig: { cardsPerPlayer: 13, mustLeadThreeSpades: true },
  configSchema: [
    {
      key: 'cardsPerPlayer',
      label: 'Số lá mỗi người',
      type: 'select',
      options: [
        { value: 9, label: '9 lá (Nhanh)' },
        { value: 13, label: '13 lá (Chuẩn)' },
      ],
    },
    {
      key: 'mustLeadThreeSpades',
      label: 'Bắt buộc đi trước bằng 3♠ (13 lá)',
      type: 'boolean',
    },
  ],

  createInitialState(players: PlayerSlot[], config: TienLenConfig, seed: number): TienLenState {
    const rng = createRng(seed);
    const deck = createStandardDeck(rng);
    const count = config.cardsPerPlayer === 9 ? 9 : 13;
    const mustLeadThreeSpades = config.mustLeadThreeSpades !== false;
    const hands: Record<string, PlayingCard[]> = {};
    for (const p of players) {
      hands[p.id] = deck.splice(0, count).sort((a, b) => cardPower(a) - cardPower(b));
    }

    const pIds = players.map((p) => p.id);
    // Check Tới trắng
    for (const id of pIds) {
      const tt = checkToiTrang(hands[id]);
      if (tt) {
        return {
          playerIds: pIds,
          hands,
          tableCards: hands[id],
          tableCombo: null,
          lastPlayedBy: id,
          passedPlayers: [],
          isFirstPlay: false,
          mustIncludeThreeSpades: false,
          currentTurnIndex: Math.max(0, pIds.indexOf(id)),
          winnerId: id,
          winReason: tt,
          lastActionText: tt,
          config: { cardsPerPlayer: count, mustLeadThreeSpades },
        };
      }
    }

    let starterIdx = 0;
    let threeSpadesHolder = false;
    if (mustLeadThreeSpades && count === 13) {
      const idx = pIds.findIndex((id) => hands[id].some(isThreeSpades));
      if (idx >= 0) {
        starterIdx = idx;
        threeSpadesHolder = true;
      }
    }

    return {
      playerIds: pIds,
      hands,
      tableCards: [],
      tableCombo: null,
      lastPlayedBy: null,
      passedPlayers: [],
      isFirstPlay: true,
      mustIncludeThreeSpades: threeSpadesHolder,
      currentTurnIndex: starterIdx,
      winnerId: null,
      lastActionText: threeSpadesHolder
        ? 'Ván mới! Người giữ 3♠ đánh mở màn (phải kèm 3♠).'
        : 'Vòng mới! Hãy đánh quân hoặc bộ mở đầu.',
      config: { cardsPerPlayer: count, mustLeadThreeSpades },
    };
  },

  getCurrentPlayerId(state: TienLenState): string | null {
    if (state.winnerId) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: TienLenState, playerId: string, move: TienLenMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván bài đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) {
      return { valid: false, reason: 'Chưa tới lượt bạn.' };
    }
    if (move.type === 'pass') {
      if (!state.tableCombo) return { valid: false, reason: 'Bạn đang cầm cái, không thể bỏ lượt.' };
      return { valid: true };
    }

    const hand = state.hands[playerId] ?? [];
    const selected = move.cardIds.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as PlayingCard[];
    if (selected.length !== move.cardIds.length || selected.length === 0) {
      return { valid: false, reason: 'Bài chọn không hợp lệ.' };
    }
    if (state.isFirstPlay && state.mustIncludeThreeSpades && !selected.some(isThreeSpades)) {
      return { valid: false, reason: 'Lượt mở màn phải có lá 3♠.' };
    }
    const combo = analyzeTienLenCombo(selected);
    if (!combo) return { valid: false, reason: 'Tổ hợp bài không hợp lệ.' };
    if (!beatsTable(combo, state.tableCombo)) {
      return { valid: false, reason: 'Bài không chặt được lượt trên bàn.' };
    }
    return { valid: true };
  },

  applyMove(state: TienLenState, playerId: string, move: TienLenMove): TienLenState {
    if (move.type === 'pass') {
      const nextPassed = [...state.passedPlayers, playerId];
      const remaining = state.playerIds.filter((id) => !nextPassed.includes(id));
      if (remaining.length <= 1) {
        const leaderId = state.lastPlayedBy ?? remaining[0] ?? state.playerIds[0];
        return {
          ...state,
          tableCards: [],
          tableCombo: null,
          passedPlayers: [],
          currentTurnIndex: Math.max(0, state.playerIds.indexOf(leaderId)),
          lastActionText: 'Tất cả bỏ lượt — mở vòng mới!',
        };
      }
      return {
        ...state,
        passedPlayers: nextPassed,
        currentTurnIndex: nextActiveIndex(state.playerIds, nextPassed, state.currentTurnIndex),
        lastActionText: 'Bỏ lượt.',
      };
    }

    const hand = state.hands[playerId];
    const playedSet = new Set(move.cardIds);
    const playedCards = hand.filter((c) => playedSet.has(c.id)).sort((a, b) => cardPower(a) - cardPower(b));
    const combo = analyzeTienLenCombo(playedCards)!;
    const nextHand = hand.filter((c) => !playedSet.has(c.id));
    const hands = { ...state.hands, [playerId]: nextHand };

    if (nextHand.length === 0) {
      return {
        ...state,
        hands,
        tableCards: playedCards,
        tableCombo: combo,
        lastPlayedBy: playerId,
        isFirstPlay: false,
        mustIncludeThreeSpades: false,
        winnerId: playerId,
        winReason: 'Hết bài trên tay',
        lastActionText: 'Hết bài! Chiến thắng!',
      };
    }

    return {
      ...state,
      hands,
      tableCards: playedCards,
      tableCombo: combo,
      lastPlayedBy: playerId,
      isFirstPlay: false,
      mustIncludeThreeSpades: false,
      currentTurnIndex: nextActiveIndex(state.playerIds, state.passedPlayers, state.currentTurnIndex),
      lastActionText: `Đánh ${playedCards.map((c) => formatRank(c.rank)).join(' ')}.`,
    };
  },

  getResult(state: TienLenState) {
    if (state.winnerId) {
      return {
        finished: true,
        winnerIds: [state.winnerId],
        isDraw: false,
        reason: state.winReason ?? 'Hết bài trên tay',
      };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: TienLenState, botId: string, level: BotLevel, rng: () => number): TienLenMove | null {
    const hand = [...(state.hands[botId] ?? [])].sort((a, b) => cardPower(a) - cardPower(b));
    if (hand.length === 0) return { type: 'pass' };

    const candidates = generateCandidateCombos(hand);
    const validPlays = candidates.filter((cards) => {
      if (state.isFirstPlay && state.mustIncludeThreeSpades && !cards.some(isThreeSpades)) {
        return false;
      }
      const c = analyzeTienLenCombo(cards);
      return c !== null && beatsTable(c, state.tableCombo);
    });

    if (validPlays.length === 0) {
      return state.tableCombo ? { type: 'pass' } : { type: 'play', cardIds: [hand[0].id] };
    }

    if (level === 'easy' && validPlays.length > 1) {
      const pick = validPlays[Math.floor(rng() * validPlays.length)];
      return { type: 'play', cardIds: pick.map((c) => c.id) };
    }
    if (!state.tableCombo) {
      validPlays.sort((a, b) => b.length - a.length || cardPower(a[0]) - cardPower(b[0]));
    } else {
      validPlays.sort((a, b) => cardPower(a[a.length - 1]) - cardPower(b[b.length - 1]));
    }
    return { type: 'play', cardIds: validPlays[0].map((c) => c.id) };
  },

  sanitizeStateForPlayer(state: TienLenState, viewerId: string): TienLenState {
    return {
      ...state,
      hands: redactHands(state.hands, viewerId, (_c, idx) => ({
        id: `hidden-${idx}`,
        rank: 0,
        suit: 'spades' as PlayingSuit,
      })) as Record<string, PlayingCard[]>,
    };
  },
};

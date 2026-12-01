import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng } from '../../prng.js';
import { redactHands } from '../../primitives/cardDeck.js';
import { createStandardDeck, type PlayingCard, type PlayingSuit } from '../../primitives/playingCards.js';
import type { GamePlugin } from '../../types.js';

export interface PokerConfig extends Record<string, unknown> {
  startingChips: number;
  smallBlind: number;
  blindEscalationHands: number;
}

export type PokerMove =
  | { type: 'fold' }
  | { type: 'check_call' }
  | { type: 'raise'; amount: number }
  | { type: 'next_hand' };

export interface PokerState {
  playerIds: string[];
  chips: Record<string, number>;
  hands: Record<string, PlayingCard[]>;
  deck: PlayingCard[];
  community: PlayingCard[];
  pot: number;
  bets: Record<string, number>;
  totalCommitted: Record<string, number>;
  currentBet: number;
  folded: string[];
  actedInStreet: string[];
  street: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
  dealerIndex: number;
  currentTurnIndex: number;
  roundNumber: number;
  lastShowdownSummary: string | null;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: PokerConfig;
}

function getStraightHigh(ranksDesc: number[]): number {
  const uniq = Array.from(new Set(ranksDesc)).sort((a, b) => b - a);
  if (uniq.includes(14)) uniq.push(1);
  for (let i = 0; i <= uniq.length - 5; i++) {
    if (uniq[i] - uniq[i + 4] === 4) return uniq[i];
  }
  return 0;
}

/** Accurate 7-card evaluator with strict same-suit Straight Flush & 5-kicker tiebreakers */
export function evaluate7CardScore(cards: PlayingCard[]): number {
  const ranksDesc = cards.map((c) => c.rank).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  const bySuit = new Map<PlayingSuit, PlayingCard[]>();
  for (const c of cards) {
    counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
    const list = bySuit.get(c.suit) ?? [];
    list.push(c);
    bySuit.set(c.suit, list);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flushCards = Array.from(bySuit.values()).find((l) => l.length >= 5);
  const sfHigh = flushCards ? getStraightHigh(flushCards.map((c) => c.rank)) : 0;
  const straightHigh = getStraightHigh(ranksDesc);

  const encode = (cat: number, tieRanks: number[]) => {
    let val = cat * Math.pow(15, 5);
    for (let i = 0; i < 5; i++) val += (tieRanks[i] ?? 0) * Math.pow(15, 4 - i);
    return val;
  };

  if (sfHigh > 0) return encode(8, [sfHigh]);
  if (groups[0]?.[1] === 4) {
    const quad = groups[0][0];
    const kicker = ranksDesc.find((r) => r !== quad) ?? 0;
    return encode(7, [quad, kicker]);
  }
  if (groups[0]?.[1] === 3 && (groups[1]?.[1] ?? 0) >= 2) {
    return encode(6, [groups[0][0], groups[1][0]]);
  }
  if (flushCards) {
    return encode(5, flushCards.map((c) => c.rank).sort((a, b) => b - a).slice(0, 5));
  }
  if (straightHigh > 0) return encode(4, [straightHigh]);
  if (groups[0]?.[1] === 3) {
    const trip = groups[0][0];
    const kickers = ranksDesc.filter((r) => r !== trip).slice(0, 2);
    return encode(3, [trip, ...kickers]);
  }
  if (groups[0]?.[1] === 2 && groups[1]?.[1] === 2) {
    const [p1, p2] = [groups[0][0], groups[1][0]];
    const kicker = ranksDesc.find((r) => r !== p1 && r !== p2) ?? 0;
    return encode(2, [p1, p2, kicker]);
  }
  if (groups[0]?.[1] === 2) {
    const p = groups[0][0];
    const kickers = ranksDesc.filter((r) => r !== p).slice(0, 3);
    return encode(1, [p, ...kickers]);
  }
  return encode(0, ranksDesc.slice(0, 5));
}

function nextActiveIdx(state: PokerState, fromIdx: number): number {
  const total = state.playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (fromIdx + i) % total;
    const id = state.playerIds[idx];
    if (!state.folded.includes(id) && (state.chips[id] ?? 0) > 0) return idx;
  }
  return fromIdx;
}

function dealNewHand(
  playerIds: string[],
  chips: Record<string, number>,
  dealerIndex: number,
  roundNumber: number,
  seed: number,
  config: PokerConfig,
): PokerState {
  const rng = createRng(seed);
  const deck = createStandardDeck(rng);
  const activeIds = playerIds.filter((id) => (chips[id] ?? 0) > 0);
  const hands: Record<string, PlayingCard[]> = {};
  const bets: Record<string, number> = {};
  const totalCommitted: Record<string, number> = {};
  const folded: string[] = [];

  for (const id of playerIds) {
    if ((chips[id] ?? 0) <= 0) {
      hands[id] = [];
      folded.push(id);
    } else {
      hands[id] = deck.splice(0, 2);
    }
    bets[id] = 0;
    totalCommitted[id] = 0;
  }

  const mult = Math.pow(2, Math.floor((roundNumber - 1) / Math.max(1, config.blindEscalationHands)));
  const sb = config.smallBlind * mult;
  const bb = sb * 2;

  const sbIdx = activeIds.length === 2 ? dealerIndex % 2 : (dealerIndex + 1) % activeIds.length;
  const bbIdx = (sbIdx + 1) % activeIds.length;
  const sbId = activeIds[sbIdx];
  const bbId = activeIds[bbIdx];

  const sbPaid = sbId ? Math.min(chips[sbId], sb) : 0;
  const bbPaid = bbId ? Math.min(chips[bbId], bb) : 0;
  if (sbId) {
    chips[sbId] -= sbPaid;
    bets[sbId] = sbPaid;
    totalCommitted[sbId] = sbPaid;
  }
  if (bbId) {
    chips[bbId] -= bbPaid;
    bets[bbId] = bbPaid;
    totalCommitted[bbId] = bbPaid;
  }

  const firstId = activeIds.length === 2 ? sbId : activeIds[(bbIdx + 1) % activeIds.length];

  return {
    playerIds,
    chips,
    hands,
    deck,
    community: [],
    pot: sbPaid + bbPaid,
    bets,
    totalCommitted,
    currentBet: bbPaid,
    folded,
    actedInStreet: [],
    street: 'preflop',
    dealerIndex,
    currentTurnIndex: Math.max(0, playerIds.indexOf(firstId)),
    roundNumber,
    lastShowdownSummary: null,
    winnerId: activeIds.length <= 1 ? (activeIds[0] ?? playerIds[0]) : null,
    lastActionText: `Ván #${roundNumber} (Blind ${sb}/${bb}).`,
    seedStep: seed + 1,
    config,
  };
}

function settleShowdownPots(state: PokerState): { chips: Record<string, number>; summary: string } {
  const chips = { ...state.chips };
  const alive = state.playerIds.filter((id) => !state.folded.includes(id));
  const scores: Record<string, number> = {};
  for (const id of alive) scores[id] = evaluate7CardScore([...state.hands[id], ...state.community]);

  // Build side pots from unique committed levels
  const levels = Array.from(new Set(Object.values(state.totalCommitted).filter((v) => v > 0))).sort((a, b) => a - b);
  let prev = 0;
  const payouts: Record<string, number> = {};

  for (const lvl of levels) {
    const sliceAmt = lvl - prev;
    let slicePot = 0;
    for (const id of state.playerIds) {
      const c = state.totalCommitted[id] ?? 0;
      if (c > prev) slicePot += Math.min(sliceAmt, c - prev);
    }
    const eligible = alive.filter((id) => (state.totalCommitted[id] ?? 0) >= lvl);
    if (eligible.length > 0 && slicePot > 0) {
      const best = Math.max(...eligible.map((id) => scores[id]));
      const winners = eligible.filter((id) => scores[id] === best);
      const share = Math.floor(slicePot / winners.length);
      let rem = slicePot - share * winners.length;
      for (const w of winners) {
        const bonus = rem > 0 ? 1 : 0;
        if (rem > 0) rem--;
        payouts[w] = (payouts[w] ?? 0) + share + bonus;
        chips[w] += share + bonus;
      }
    }
    prev = lvl;
  }

  const summary = Object.entries(payouts)
    .map(([id, amt]) => `${id}: +${amt}`)
    .join(' · ');
  return { chips, summary: summary || 'Showdown hoàn tất.' };
}

export const pokerPlugin: GamePlugin<PokerState, PokerMove, PokerConfig> = {
  id: 'poker',
  slug: 'poker',
  name: 'Poker',
  shortDescription: 'Texas Hold’em chuẩn Side Pot, tăng Blind mỗi 8 ván và Showdown lật bài.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 20,
  defaultConfig: { startingChips: 1000, smallBlind: 10, blindEscalationHands: 8 },
  configSchema: [
    {
      key: 'startingChips',
      label: 'Chip mỗi người',
      type: 'select',
      options: [
        { value: 500, label: '500' },
        { value: 1000, label: '1.000' },
        { value: 2000, label: '2.000' },
      ],
    },
    {
      key: 'smallBlind',
      label: 'Blind khởi đầu',
      type: 'select',
      options: [
        { value: 10, label: '10 / 20' },
        { value: 25, label: '25 / 50' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: PokerConfig, seed: number): PokerState {
    const startChips = config.startingChips || 1000;
    const sb = config.smallBlind || 10;
    const chips: Record<string, number> = {};
    const pIds = players.map((p) => p.id);
    for (const id of pIds) chips[id] = startChips;
    return dealNewHand(pIds, chips, 0, 1, seed, {
      startingChips: startChips,
      smallBlind: sb,
      blindEscalationHands: config.blindEscalationHands || 8,
    });
  },

  getCurrentPlayerId(state: PokerState): string | null {
    if (state.winnerId) return null;
    if (state.street === 'showdown') {
      return state.playerIds.find((id) => (state.chips[id] ?? 0) > 0) ?? state.playerIds[0];
    }
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: PokerState, playerId: string, move: PokerMove) {
    if (state.winnerId) return { valid: false, reason: 'Trận Poker đã kết thúc.' };
    if (state.street === 'showdown') {
      return move.type === 'next_hand' ? { valid: true } : { valid: false, reason: 'Đang Showdown — bấm Ván mới.' };
    }
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (move.type === 'next_hand') return { valid: false, reason: 'Chưa kết thúc ván hiện tại.' };
    if (move.type === 'raise' && (state.chips[playerId] ?? 0) <= 0) {
      return { valid: false, reason: 'Bạn đã All-in.' };
    }
    return { valid: true };
  },

  applyMove(state: PokerState, playerId: string, move: PokerMove): PokerState {
    if (move.type === 'next_hand' && state.street === 'showdown') {
      return dealNewHand(
        state.playerIds,
        { ...state.chips },
        state.dealerIndex + 1,
        state.roundNumber + 1,
        state.seedStep,
        state.config,
      );
    }

    const chips = { ...state.chips };
    const bets = { ...state.bets };
    const totalCommitted = { ...state.totalCommitted };
    const folded = [...state.folded];
    let currentBet = state.currentBet;
    let pot = state.pot;
    let acted = Array.from(new Set([...state.actedInStreet, playerId]));
    let text = '';

    if (move.type === 'fold') {
      folded.push(playerId);
      text = 'Úp bài (Fold).';
    } else if (move.type === 'check_call') {
      const toCall = Math.min(chips[playerId], Math.max(0, currentBet - bets[playerId]));
      chips[playerId] -= toCall;
      bets[playerId] += toCall;
      totalCommitted[playerId] = (totalCommitted[playerId] ?? 0) + toCall;
      pot += toCall;
      text = toCall === 0 ? 'Xem bài (Check).' : `Theo ${toCall} chip.`;
    } else if (move.type === 'raise') {
      const targetBet = currentBet + Math.max(state.config.smallBlind * 2, move.amount);
      const needed = Math.min(chips[playerId], Math.max(0, targetBet - bets[playerId]));
      chips[playerId] -= needed;
      bets[playerId] += needed;
      totalCommitted[playerId] = (totalCommitted[playerId] ?? 0) + needed;
      pot += needed;
      if (bets[playerId] > currentBet) {
        currentBet = bets[playerId];
        acted = [playerId];
      }
      text = `Tố lên ${bets[playerId]} chip!`;
    }

    const alive = state.playerIds.filter((id) => !folded.includes(id));
    if (alive.length === 1) {
      chips[alive[0]] += pot;
      return dealNewHand(state.playerIds, chips, state.dealerIndex + 1, state.roundNumber + 1, state.seedStep, state.config);
    }

    const canActPlayers = alive.filter((id) => chips[id] > 0);
    const allMatched =
      canActPlayers.length <= 1 ||
      canActPlayers.every((id) => acted.includes(id) && bets[id] === currentBet);

    if (allMatched) {
      const deck = [...state.deck];
      let community = [...state.community];
      let nextStreet: PokerState['street'] = state.street;

      if (canActPlayers.length <= 1) {
        // Run out remaining board to river & showdown
        while (community.length < 5 && deck.length > 0) community.push(deck.shift()!);
        nextStreet = 'river';
      }

      if (nextStreet === 'preflop') {
        community = [...community, ...deck.splice(0, 3)];
        nextStreet = 'flop';
      } else if (nextStreet === 'flop') {
        community = [...community, ...deck.splice(0, 1)];
        nextStreet = 'turn';
      } else if (nextStreet === 'turn') {
        community = [...community, ...deck.splice(0, 1)];
        nextStreet = 'river';
      } else {
        const settled = settleShowdownPots({ ...state, chips, totalCommitted, community, folded });
        const survivors = state.playerIds.filter((id) => settled.chips[id] > 0);
        return {
          ...state,
          chips: settled.chips,
          deck,
          community,
          pot,
          bets,
          totalCommitted,
          folded,
          street: 'showdown',
          lastShowdownSummary: settled.summary,
          winnerId: survivors.length <= 1 ? (survivors[0] ?? state.playerIds[0]) : null,
          lastActionText: `Showdown! ${settled.summary}`,
        };
      }

      const resetBets: Record<string, number> = {};
      for (const id of state.playerIds) resetBets[id] = 0;

      return {
        ...state,
        chips,
        deck,
        community,
        pot,
        bets: resetBets,
        totalCommitted,
        currentBet: 0,
        folded,
        actedInStreet: [],
        street: nextStreet,
        currentTurnIndex: nextActiveIdx({ ...state, folded, chips }, state.dealerIndex),
        lastActionText: `${text} Mở ${nextStreet.toUpperCase()}.`,
      };
    }

    return {
      ...state,
      chips,
      pot,
      bets,
      totalCommitted,
      currentBet,
      folded,
      actedInStreet: acted,
      currentTurnIndex: nextActiveIdx({ ...state, folded, chips }, state.currentTurnIndex),
      lastActionText: text,
    };
  },

  getResult(state: PokerState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, scores: state.chips, reason: 'Thắng toàn bộ chip bàn' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: PokerState, botId: string, level: BotLevel, rng: () => number): PokerMove | null {
    if (state.street === 'showdown') return { type: 'next_hand' };
    const toCall = Math.max(0, state.currentBet - state.bets[botId]);
    const chips = state.chips[botId] ?? 0;
    if (toCall > chips * 0.6 && rng() < 0.45 && level !== 'easy') return { type: 'fold' };
    if (toCall === 0 && chips > state.config.smallBlind * 4 && rng() < (level === 'hard' ? 0.35 : 0.2)) {
      return { type: 'raise', amount: state.config.smallBlind * 2 };
    }
    return { type: 'check_call' };
  },

  sanitizeStateForPlayer(state: PokerState, viewerId: string): PokerState {
    if (state.street === 'showdown' || state.winnerId) {
      return { ...state, deck: [] };
    }
    return {
      ...state,
      deck: [],
      hands: redactHands(state.hands, viewerId, (_c, idx) => ({
        id: `hidden-${idx}`,
        rank: 0,
        suit: 'spades' as PlayingSuit,
      })) as Record<string, PlayingCard[]>,
    };
  },
};

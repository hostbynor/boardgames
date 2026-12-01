import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import { drawCards, redactHands } from '../../primitives/cardDeck.js';
import type { GamePlugin } from '../../types.js';

export type UnoColor = 'red' | 'blue' | 'yellow' | 'green';
export type UnoValue = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface UnoCard {
  id: string;
  color: UnoColor | 'wild';
  value: UnoValue;
}

export interface UnoConfig extends Record<string, unknown> {
  targetScore: number; // 1 = single round, 200, 500
  stackDraw: boolean;
}

export type UnoMove =
  | { type: 'play'; cardId: string; chosenColor?: UnoColor; callUno?: boolean }
  | { type: 'draw' }
  | { type: 'pass_after_draw' }
  | { type: 'catch_uno'; targetId: string };

export interface UnoState {
  playerIds: string[];
  hands: Record<string, UnoCard[]>;
  scores: Record<string, number>;
  deck: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  currentTurnIndex: number;
  direction: 1 | -1;
  pendingDrawCount: number;
  pendingDrawKind: 'draw2' | 'wild4' | null;
  drawnPlayableCardId: string | null;
  unoSafePlayers: string[];
  unoVulnerableId: string | null;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: UnoConfig;
}

const COLORS: readonly UnoColor[] = ['red', 'blue', 'yellow', 'green'];

function buildDeck(rng: () => number): UnoCard[] {
  const cards: UnoCard[] = [];
  let seq = 0;
  for (const color of COLORS) {
    cards.push({ id: `u-${seq++}`, color, value: '0' });
    const doubled: UnoValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];
    for (const val of doubled) {
      cards.push({ id: `u-${seq++}`, color, value: val });
      cards.push({ id: `u-${seq++}`, color, value: val });
    }
  }
  for (let i = 0; i < 4; i++) {
    cards.push({ id: `u-${seq++}`, color: 'wild', value: 'wild' });
    cards.push({ id: `u-${seq++}`, color: 'wild', value: 'wild4' });
  }
  return shuffleWithRng(cards, rng);
}

function cardPoints(c: UnoCard): number {
  if (c.color === 'wild') return 50;
  if (c.value === 'skip' || c.value === 'reverse' || c.value === 'draw2') return 20;
  return Number(c.value) || 0;
}

function canPlayCard(
  card: UnoCard,
  hand: UnoCard[],
  topCard: UnoCard,
  activeColor: UnoColor,
  pendingDraw: number,
  pendingKind: 'draw2' | 'wild4' | null,
  stackDraw: boolean,
): boolean {
  if (pendingDraw > 0) {
    if (!stackDraw) return false;
    if (pendingKind === 'wild4') return card.value === 'wild4';
    return card.value === 'draw2' || card.value === 'wild4';
  }
  if (card.value === 'wild4') {
    // Only allowed when player has NO cards matching activeColor
    return !hand.some((c) => c.color === activeColor);
  }
  if (card.color === 'wild') return true;
  return card.color === activeColor || card.value === topCard.value;
}

function nextIndex(current: number, direction: 1 | -1, total: number, steps = 1): number {
  return ((current + direction * steps) % total + total) % total;
}

function dealRound(playerIds: string[], scores: Record<string, number>, seed: number, config: UnoConfig, banner: string): UnoState {
  const rng = createRng(seed);
  const deck = buildDeck(rng);
  const hands: Record<string, UnoCard[]> = {};
  for (const id of playerIds) hands[id] = deck.splice(0, 7);

  let firstIdx = deck.findIndex((c) => c.color !== 'wild');
  if (firstIdx === -1) firstIdx = 0;
  const [firstCard] = deck.splice(firstIdx, 1);

  return {
    playerIds,
    hands,
    scores,
    deck,
    discardPile: [firstCard],
    activeColor: firstCard.color === 'wild' ? 'red' : firstCard.color,
    currentTurnIndex: 0,
    direction: 1,
    pendingDrawCount: 0,
    pendingDrawKind: null,
    drawnPlayableCardId: null,
    unoSafePlayers: [],
    unoVulnerableId: null,
    winnerId: null,
    lastActionText: banner,
    seedStep: seed + 1,
    config,
  };
}

export const unoPlugin: GamePlugin<UnoState, UnoMove, UnoConfig> = {
  id: 'uno',
  slug: 'uno',
  name: 'Elementia (Uno)',
  shortDescription: 'Hô Chót!, cộng dồn +2/+4 chuẩn, rút bài hợp đánh ngay và tính điểm nhiều ván.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  defaultConfig: { targetScore: 1, stackDraw: true },
  configSchema: [
    {
      key: 'targetScore',
      label: 'Điểm thắng trận',
      type: 'select',
      options: [
        { value: 1, label: 'Một ván' },
        { value: 200, label: '200 điểm' },
        { value: 500, label: '500 điểm' },
      ],
    },
    { key: 'stackDraw', label: 'Cộng dồn +2 / +4', type: 'boolean', description: 'Đỡ +2 bằng +2/+4; đỡ +4 bằng +4.' },
  ],

  createInitialState(players: PlayerSlot[], config: UnoConfig, seed: number): UnoState {
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;
    return dealRound(
      players.map((p) => p.id),
      scores,
      seed,
      { targetScore: config.targetScore || 1, stackDraw: config.stackDraw !== false },
      'Ván bài bắt đầu!',
    );
  },

  getCurrentPlayerId(state: UnoState): string | null {
    if (state.winnerId) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: UnoState, playerId: string, move: UnoMove) {
    if (state.winnerId) return { valid: false, reason: 'Trận đấu đã kết thúc.' };

    if (move.type === 'catch_uno') {
      return state.unoVulnerableId === move.targetId && playerId !== move.targetId
        ? { valid: true }
        : { valid: false, reason: 'Không có ai quên hô Chót để bắt.' };
    }

    if (state.playerIds[state.currentTurnIndex] !== playerId) {
      return { valid: false, reason: 'Chưa tới lượt bạn.' };
    }
    if (move.type === 'pass_after_draw') {
      return state.drawnPlayableCardId ? { valid: true } : { valid: false, reason: 'Hãy rút bài trước.' };
    }
    if (move.type === 'draw') {
      return state.drawnPlayableCardId ? { valid: false, reason: 'Bạn vừa rút lá hợp — hãy đánh hoặc bỏ lượt.' } : { valid: true };
    }

    const hand = state.hands[playerId] ?? [];
    const card = hand.find((c) => c.id === move.cardId);
    if (!card) return { valid: false, reason: 'Không tìm thấy lá bài.' };
    if (state.drawnPlayableCardId && card.id !== state.drawnPlayableCardId) {
      return { valid: false, reason: 'Sau khi rút, chỉ được đánh lá vừa rút.' };
    }

    const topCard = state.discardPile[state.discardPile.length - 1];
    if (!canPlayCard(card, hand, topCard, state.activeColor, state.pendingDrawCount, state.pendingDrawKind, state.config.stackDraw)) {
      return { valid: false, reason: 'Lá bài không hợp lệ.' };
    }
    return { valid: true };
  },

  applyMove(state: UnoState, playerId: string, move: UnoMove): UnoState {
    const rng = createRng(state.seedStep);
    const total = state.playerIds.length;
    const hands = { ...state.hands };

    if (move.type === 'catch_uno') {
      const res = drawCards(state.deck, state.discardPile, 2, rng);
      hands[move.targetId] = [...hands[move.targetId], ...res.drawn];
      return {
        ...state,
        hands,
        deck: res.deck,
        discardPile: res.discardPile,
        unoVulnerableId: null,
        seedStep: state.seedStep + 1,
        lastActionText: 'Bắt quả tang quên hô CHÓT! (+2 lá phạt)',
      };
    }

    if (move.type === 'pass_after_draw') {
      return {
        ...state,
        drawnPlayableCardId: null,
        currentTurnIndex: nextIndex(state.currentTurnIndex, state.direction, total, 1),
        lastActionText: 'Giữ bài vừa rút, qua lượt.',
      };
    }

    if (move.type === 'draw') {
      const drawAmount = state.pendingDrawCount > 0 ? state.pendingDrawCount : 1;
      const res = drawCards(state.deck, state.discardPile, drawAmount, rng);
      hands[playerId] = [...hands[playerId], ...res.drawn];

      if (state.pendingDrawCount === 0 && res.drawn.length === 1) {
        const drawnCard = res.drawn[0];
        const topCard = res.discardPile[res.discardPile.length - 1];
        if (canPlayCard(drawnCard, hands[playerId], topCard, state.activeColor, 0, null, state.config.stackDraw)) {
          return {
            ...state,
            hands,
            deck: res.deck,
            discardPile: res.discardPile,
            drawnPlayableCardId: drawnCard.id,
            unoVulnerableId: null,
            seedStep: state.seedStep + 1,
            lastActionText: 'Rút được lá hợp lệ! Đánh ngay hoặc Bỏ lượt.',
          };
        }
      }

      return {
        ...state,
        hands,
        deck: res.deck,
        discardPile: res.discardPile,
        pendingDrawCount: 0,
        pendingDrawKind: null,
        unoVulnerableId: null,
        currentTurnIndex: nextIndex(state.currentTurnIndex, state.direction, total, 1),
        seedStep: state.seedStep + 1,
        lastActionText: `Rút ${res.drawn.length} lá.`,
      };
    }

    const hand = [...hands[playerId]];
    const idx = hand.findIndex((c) => c.id === move.cardId);
    const [played] = hand.splice(idx, 1);
    hands[playerId] = hand;

    const nextDiscard = [...state.discardPile, played];
    const nextColor: UnoColor = played.color === 'wild' ? (move.chosenColor ?? 'red') : played.color;

    if (hand.length === 0) {
      const roundPts = state.playerIds.reduce((sum, id) => {
        if (id === playerId) return sum;
        return sum + hands[id].reduce((s, c) => s + cardPoints(c), 0);
      }, 0);
      const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + Math.max(1, roundPts) };
      if (state.config.targetScore <= 1 || scores[playerId] >= state.config.targetScore) {
        return {
          ...state,
          hands,
          scores,
          discardPile: nextDiscard,
          activeColor: nextColor,
          winnerId: playerId,
          lastActionText: `Hết bài! Thắng trận (+${roundPts} điểm).`,
        };
      }
      return dealRound(
        state.playerIds,
        scores,
        state.seedStep + 1,
        state.config,
        `Thắng ván (+${roundPts}đ)! Bắt đầu ván mới.`,
      );
    }

    let direction = state.direction;
    let step = 1;
    let pendingDraw = state.pendingDrawCount;
    let pendingKind = state.pendingDrawKind;

    if (played.value === 'reverse') {
      if (total === 2) step = 2;
      else direction = (direction * -1) as 1 | -1;
    } else if (played.value === 'skip') {
      step = 2;
    } else if (played.value === 'draw2') {
      pendingDraw += 2;
      pendingKind = 'draw2';
    } else if (played.value === 'wild4') {
      pendingDraw += 4;
      pendingKind = 'wild4';
    }

    const vulnerable = hand.length === 1 && !move.callUno ? playerId : null;

    return {
      ...state,
      hands,
      discardPile: nextDiscard,
      activeColor: nextColor,
      direction,
      pendingDrawCount: pendingDraw,
      pendingDrawKind: pendingKind,
      drawnPlayableCardId: null,
      unoVulnerableId: vulnerable,
      currentTurnIndex: nextIndex(state.currentTurnIndex, direction, total, step),
      seedStep: state.seedStep + 1,
      lastActionText: `Đánh ${played.value.toUpperCase()} (${nextColor})${hand.length === 1 && move.callUno ? ' · CHÓT!' : '.'}`,
    };
  },

  getResult(state: UnoState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, scores: state.scores, reason: 'Đạt mốc điểm thắng trận' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: UnoState, botId: string, level: BotLevel, rng: () => number): UnoMove | null {
    const hand = state.hands[botId] ?? [];
    const topCard = state.discardPile[state.discardPile.length - 1];

    if (state.drawnPlayableCardId) {
      const card = hand.find((c) => c.id === state.drawnPlayableCardId);
      if (card) return { type: 'play', cardId: card.id, chosenColor: 'red', callUno: hand.length === 2 };
      return { type: 'pass_after_draw' };
    }

    const playable = hand.filter((c) =>
      canPlayCard(c, hand, topCard, state.activeColor, state.pendingDrawCount, state.pendingDrawKind, state.config.stackDraw),
    );
    if (playable.length === 0) return { type: 'draw' };

    const counts: Record<UnoColor, number> = { red: 0, blue: 0, yellow: 0, green: 0 };
    for (const c of hand) if (c.color !== 'wild') counts[c.color]++;
    const bestColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as UnoColor) || 'red';
    const chosen = level === 'easy' ? playable[Math.floor(rng() * playable.length)] : (playable.find((c) => c.color !== 'wild') ?? playable[0]);

    return { type: 'play', cardId: chosen.id, chosenColor: bestColor, callUno: hand.length === 2 };
  },

  sanitizeStateForPlayer(state: UnoState, viewerId: string): UnoState {
    return {
      ...state,
      deck: [],
      hands: redactHands(state.hands, viewerId, (_c, idx) => ({
        id: `hidden-${idx}`,
        color: 'wild',
        value: '0',
      })) as Record<string, UnoCard[]>,
    };
  },
};

import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import { redactHands } from '../../primitives/cardDeck.js';
import type { GamePlugin } from '../../types.js';

export type MeoNoCardType = 'bomb' | 'defuse' | 'skip' | 'attack' | 'see_future' | 'shuffle' | 'favor' | 'nope' | 'cat';

export interface MeoNoCard {
  id: string;
  type: MeoNoCardType;
  label: string;
}

export interface MeoNoConfig extends Record<string, unknown> {
  extraDefuse: boolean;
}

export type MeoNoMove =
  | { type: 'play'; cardId: string; targetId?: string }
  | { type: 'play_combo'; cardIds: string[]; targetId?: string; desiredType?: MeoNoCardType; discardCardId?: string }
  | { type: 'nope'; cardId: string }
  | { type: 'pass_reaction' }
  | { type: 'give_favor_card'; cardId: string }
  | { type: 'draw' }
  | { type: 'reinsert_bomb'; positionFromTop: number };

export interface PendingReaction {
  windowId: string;
  actorId: string;
  actionKind: 'play' | 'combo2' | 'combo3' | 'combo5';
  cardType?: MeoNoCardType;
  targetId?: string;
  desiredType?: MeoNoCardType;
  discardCardId?: string;
  actionLabel: string;
  nopeCount: number;
  passedIds: string[];
}

export interface MeoNoState {
  playerIds: string[];
  eliminated: string[];
  hands: Record<string, MeoNoCard[]>;
  deck: MeoNoCard[];
  discardPile: MeoNoCard[];
  peekCards: Record<string, MeoNoCard[]>;
  pendingBombFor: string | null;
  pendingFavor: { requesterId: string; targetId: string } | null;
  pendingReaction: PendingReaction | null;
  attacksRemaining: number;
  currentTurnIndex: number;
  turnCount: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: MeoNoConfig;
}

function buildDeck(rng: () => number): MeoNoCard[] {
  let seq = 0;
  const make = (type: MeoNoCardType, label: string, count: number): MeoNoCard[] =>
    Array.from({ length: count }, () => ({ id: `mn-${seq++}`, type, label }));

  return shuffleWithRng(
    [
      ...make('skip', 'Bỏ lượt', 4),
      ...make('attack', 'Tấn công', 4),
      ...make('see_future', 'Xem 3 lá', 5),
      ...make('shuffle', 'Xào bài', 4),
      ...make('favor', 'Xin bài', 4),
      ...make('nope', 'Vô hiệu hóa', 5),
      ...make('cat', 'Mèo thường', 10),
    ],
    rng,
  );
}

function nextAliveIdx(playerIds: string[], eliminated: string[], from: number): number {
  const total = playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (from + i) % total;
    if (!eliminated.includes(playerIds[idx])) return idx;
  }
  return from;
}

function getReactionResponders(state: MeoNoState): string[] {
  if (!state.pendingReaction) return [];
  const pr = state.pendingReaction;
  return state.playerIds.filter((id) => {
    if (state.eliminated.includes(id)) return false;
    if (pr.passedIds.includes(id)) return false;
    // Allow anyone who has a nope card (except if they are the current winner of the nope parity? Still allow passing or noping)
    return (state.hands[id] ?? []).some((c) => c.type === 'nope');
  });
}

function resolveReaction(state: MeoNoState): MeoNoState {
  const pr = state.pendingReaction;
  if (!pr) return state;
  const rng = createRng(state.seedStep);
  const hands = { ...state.hands };
  const deck = [...state.deck];
  const discardPile = [...state.discardPile];

  if (pr.nopeCount % 2 === 1) {
    return {
      ...state,
      pendingReaction: null,
      turnCount: state.turnCount + 1,
      lastActionText: `NOPE! Hành động "${pr.actionLabel}" đã bị vô hiệu hóa!`,
    };
  }

  if (pr.actionKind === 'combo2' && pr.targetId && (hands[pr.targetId]?.length ?? 0) > 0) {
    const targetHand = [...hands[pr.targetId]];
    const idx = Math.floor(rng() * targetHand.length);
    const [stolen] = targetHand.splice(idx, 1);
    hands[pr.targetId] = targetHand;
    hands[pr.actorId] = [...(hands[pr.actorId] ?? []), stolen];
    return {
      ...state,
      hands,
      pendingReaction: null,
      seedStep: state.seedStep + 1,
      turnCount: state.turnCount + 1,
      lastActionText: 'Bộ 2 lá thành công: đã rút trộm 1 lá!',
    };
  }

  if (pr.actionKind === 'combo3' && pr.targetId && pr.desiredType) {
    const targetHand = [...(hands[pr.targetId] ?? [])];
    const idx = targetHand.findIndex((c) => c.type === pr.desiredType);
    if (idx >= 0) {
      const [stolen] = targetHand.splice(idx, 1);
      hands[pr.targetId] = targetHand;
      hands[pr.actorId] = [...(hands[pr.actorId] ?? []), stolen];
      return {
        ...state,
        hands,
        pendingReaction: null,
        turnCount: state.turnCount + 1,
        lastActionText: `Bộ 3 lá đoán trúng! Lấy được lá ${stolen.label}.`,
      };
    }
    return {
      ...state,
      pendingReaction: null,
      turnCount: state.turnCount + 1,
      lastActionText: 'Bộ 3 lá đoán hụt — đối thủ không có lá đó.',
    };
  }

  if (pr.actionKind === 'combo5' && pr.discardCardId) {
    const idx = discardPile.findIndex((c) => c.id === pr.discardCardId);
    if (idx >= 0) {
      const [picked] = discardPile.splice(idx, 1);
      hands[pr.actorId] = [...(hands[pr.actorId] ?? []), picked];
      return {
        ...state,
        hands,
        discardPile,
        pendingReaction: null,
        turnCount: state.turnCount + 1,
        lastActionText: `Bộ 5 lá: đã lấy lại "${picked.label}" từ chồng bỏ!`,
      };
    }
  }

  if (pr.cardType === 'skip') {
    const remAttacks = state.attacksRemaining - 1;
    const nextTurn =
      remAttacks > 0
        ? state.currentTurnIndex
        : nextAliveIdx(state.playerIds, state.eliminated, state.currentTurnIndex);
    return {
      ...state,
      peekCards: {},
      pendingReaction: null,
      attacksRemaining: remAttacks > 0 ? remAttacks : 1,
      currentTurnIndex: nextTurn,
      turnCount: state.turnCount + 1,
      lastActionText: 'Dùng Bỏ lượt — không cần rút bài!',
    };
  }

  if (pr.cardType === 'attack') {
    const nextTurn = nextAliveIdx(state.playerIds, state.eliminated, state.currentTurnIndex);
    const nextAttacks = state.attacksRemaining > 1 ? state.attacksRemaining + 2 : 2;
    return {
      ...state,
      peekCards: {},
      pendingReaction: null,
      attacksRemaining: nextAttacks,
      currentTurnIndex: nextTurn,
      turnCount: state.turnCount + 1,
      lastActionText: `TẤN CÔNG! Người tiếp theo phải rút ${nextAttacks} lượt!`,
    };
  }

  if (pr.cardType === 'see_future') {
    const top3 = deck.slice(-3).reverse();
    return {
      ...state,
      pendingReaction: null,
      peekCards: { [pr.actorId]: top3 },
      turnCount: state.turnCount + 1,
      lastActionText: 'Đã xem trước 3 lá trên cùng chồng bài.',
    };
  }

  if (pr.cardType === 'shuffle') {
    const shuffled = shuffleWithRng(deck, rng);
    return {
      ...state,
      deck: shuffled,
      peekCards: {},
      pendingReaction: null,
      seedStep: state.seedStep + 1,
      turnCount: state.turnCount + 1,
      lastActionText: 'Đã xào lại toàn bộ chồng bài!',
    };
  }

  if (pr.cardType === 'favor') {
    const targetId =
      pr.targetId && !state.eliminated.includes(pr.targetId) && (hands[pr.targetId]?.length ?? 0) > 0
        ? pr.targetId
        : state.playerIds.find((id) => id !== pr.actorId && !state.eliminated.includes(id) && (hands[id]?.length ?? 0) > 0);
    if (targetId) {
      return {
        ...state,
        pendingReaction: null,
        pendingFavor: { requesterId: pr.actorId, targetId },
        turnCount: state.turnCount + 1,
        lastActionText: 'Xin bài thành công! Chờ đối thủ chọn 1 lá đưa cho bạn.',
      };
    }
  }

  return {
    ...state,
    pendingReaction: null,
    turnCount: state.turnCount + 1,
  };
}

export const meoNoPlugin: GamePlugin<MeoNoState, MeoNoMove, MeoNoConfig> = {
  id: 'meo-no',
  slug: 'meo-no',
  name: 'Mèo Nổ',
  shortDescription: 'Rút bài né Mèo Nổ; dùng Gỡ Bom, Vô hiệu hóa (Nope), ghép bộ Mèo để sống sót cuối cùng.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 5,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  clockMode: 'phase-window',
  defaultConfig: { extraDefuse: true },
  configSchema: [
    {
      key: 'extraDefuse',
      label: 'Thêm 1 lá Gỡ Bom vào chồng bài',
      type: 'boolean',
    },
  ],

  createInitialState(players: PlayerSlot[], config: MeoNoConfig, seed: number): MeoNoState {
    const rng = createRng(seed);
    const deck = buildDeck(rng);
    const hands: Record<string, MeoNoCard[]> = {};
    let seq = 900;

    for (const p of players) {
      hands[p.id] = [
        { id: `def-${seq++}`, type: 'defuse', label: 'Gỡ Bom' },
        ...deck.splice(0, 4),
      ];
    }

    for (let i = 0; i < players.length - 1; i++) {
      deck.push({ id: `bomb-${i}`, type: 'bomb', label: 'MÈO NỔ!' });
    }
    if (config.extraDefuse !== false) {
      deck.push({ id: `def-${seq++}`, type: 'defuse', label: 'Gỡ Bom' });
    }
    const finalDeck = shuffleWithRng(deck, rng);

    return {
      playerIds: players.map((p) => p.id),
      eliminated: [],
      hands,
      deck: finalDeck,
      discardPile: [],
      peekCards: {},
      pendingBombFor: null,
      pendingFavor: null,
      pendingReaction: null,
      attacksRemaining: 1,
      currentTurnIndex: 0,
      turnCount: 0,
      winnerId: null,
      lastActionText: 'Đánh lá chức năng / ghép bộ Mèo hoặc Rút bài để kết thúc lượt.',
      seedStep: seed + 1,
      config: { extraDefuse: config.extraDefuse !== false },
    };
  },

  getActiveWindow(state: MeoNoState): ActiveWindow | null {
    if (state.winnerId) return null;
    if (state.pendingReaction) {
      const responders = getReactionResponders(state);
      return {
        windowId: state.pendingReaction.windowId,
        kind: 'reaction-window',
        eligibleActorIds: responders,
        publicActiveActorIds: responders,
        durationMs: 5_000,
        resetTimerOnMove: true,
      };
    }
    if (state.pendingFavor) {
      return {
        windowId: `favor-${state.turnCount}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingFavor.targetId],
        publicActiveActorIds: [state.pendingFavor.targetId],
        durationMs: 15_000,
      };
    }
    if (state.pendingBombFor) {
      return {
        windowId: `bomb-${state.turnCount}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingBombFor],
        publicActiveActorIds: [state.pendingBombFor],
        durationMs: 20_000,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `turn-${state.turnCount}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 25_000,
    };
  },

  getCurrentPlayerId(state: MeoNoState): string | null {
    if (state.winnerId) return null;
    if (state.pendingReaction) return getReactionResponders(state)[0] ?? null;
    if (state.pendingFavor) return state.pendingFavor.targetId;
    if (state.pendingBombFor) return state.pendingBombFor;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: MeoNoState, playerId: string, move: MeoNoMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.eliminated.includes(playerId)) return { valid: false, reason: 'Bạn đã bị loại.' };

    if (state.pendingReaction) {
      if (move.type === 'pass_reaction') {
        return getReactionResponders(state).includes(playerId)
          ? { valid: true }
          : { valid: false, reason: 'Bạn không nằm trong danh sách phản ứng.' };
      }
      if (move.type === 'nope') {
        const card = (state.hands[playerId] ?? []).find((c) => c.id === move.cardId);
        return card?.type === 'nope' ? { valid: true } : { valid: false, reason: 'Cần lá Vô hiệu hóa (Nope).' };
      }
      return { valid: false, reason: 'Đang trong cửa sổ Vô hiệu hóa (Nope).' };
    }

    if (state.pendingFavor) {
      if (playerId !== state.pendingFavor.targetId || move.type !== 'give_favor_card') {
        return { valid: false, reason: 'Đang chờ đối thủ chọn lá để đưa.' };
      }
      const hasCard = (state.hands[playerId] ?? []).some((c) => c.id === move.cardId);
      return hasCard ? { valid: true } : { valid: false, reason: 'Không có lá này.' };
    }

    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (state.pendingBombFor) {
      return move.type === 'reinsert_bomb'
        ? { valid: true }
        : { valid: false, reason: 'Hãy chọn vị trí giấu lại Mèo Nổ vào chồng bài.' };
    }
    if (move.type === 'draw') return { valid: true };
    if (move.type === 'play_combo') {
      const hand = state.hands[playerId] ?? [];
      const cards = move.cardIds.map((id) => hand.find((c) => c.id === id)).filter(Boolean) as MeoNoCard[];
      if (cards.length !== move.cardIds.length) return { valid: false, reason: 'Bài ghép không hợp lệ.' };
      if (cards.length === 2 || cards.length === 3) {
        const same = cards.every((c) => c.type === cards[0].type);
        if (!same) return { valid: false, reason: 'Bộ 2 hoặc 3 lá phải cùng loại.' };
        if (!move.targetId || move.targetId === playerId || state.eliminated.includes(move.targetId)) {
          return { valid: false, reason: 'Chọn người chơi mục tiêu hợp lệ.' };
        }
        return { valid: true };
      }
      if (cards.length === 5) {
        const types = new Set(cards.map((c) => c.type));
        if (types.size !== 5) return { valid: false, reason: 'Bộ 5 lá phải gồm 5 loại khác nhau.' };
        if (!move.discardCardId || !state.discardPile.some((d) => d.id === move.discardCardId)) {
          return { valid: false, reason: 'Chọn 1 lá hợp lệ trong chồng bỏ.' };
        }
        return { valid: true };
      }
      return { valid: false, reason: 'Chỉ ghép được bộ 2, 3 hoặc 5 lá.' };
    }
    if (move.type !== 'play') return { valid: false, reason: 'Hành động không hợp lệ.' };

    const hand = state.hands[playerId] ?? [];
    const card = hand.find((c) => c.id === move.cardId);
    if (!card) return { valid: false, reason: 'Không có lá này.' };
    if (card.type === 'defuse' || card.type === 'cat' || card.type === 'nope') {
      return { valid: false, reason: 'Lá này không đánh trực tiếp theo lượt.' };
    }
    return { valid: true };
  },

  applyMove(state: MeoNoState, playerId: string, move: MeoNoMove): MeoNoState {
    const hands = { ...state.hands };
    const deck = [...state.deck];
    const discardPile = [...state.discardPile];

    if (move.type === 'nope' && state.pendingReaction) {
      const card = hands[playerId].find((c) => c.id === move.cardId)!;
      hands[playerId] = hands[playerId].filter((c) => c.id !== move.cardId);
      discardPile.push(card);
      const nextPr: PendingReaction = {
        ...state.pendingReaction,
        windowId: `nope-${state.turnCount}-${state.pendingReaction.nopeCount + 1}`,
        nopeCount: state.pendingReaction.nopeCount + 1,
        passedIds: [],
      };
      const nextState: MeoNoState = {
        ...state,
        hands,
        discardPile,
        pendingReaction: nextPr,
        lastActionText:
          nextPr.nopeCount % 2 === 1
            ? `Có người đánh VÔ HIỆU HÓA (Nope)!`
            : `Đánh NOPE chồng NOPE — khôi phục hành động!`,
      };
      return getReactionResponders(nextState).length === 0 ? resolveReaction(nextState) : nextState;
    }

    if (move.type === 'pass_reaction' && state.pendingReaction) {
      const nextPr: PendingReaction = {
        ...state.pendingReaction,
        passedIds: [...state.pendingReaction.passedIds, playerId],
      };
      const nextState: MeoNoState = { ...state, pendingReaction: nextPr };
      return getReactionResponders(nextState).length === 0 ? resolveReaction(nextState) : nextState;
    }

    if (move.type === 'give_favor_card' && state.pendingFavor) {
      const { requesterId, targetId } = state.pendingFavor;
      const card = hands[targetId].find((c) => c.id === move.cardId)!;
      hands[targetId] = hands[targetId].filter((c) => c.id !== move.cardId);
      hands[requesterId] = [...(hands[requesterId] ?? []), card];
      return {
        ...state,
        hands,
        pendingFavor: null,
        turnCount: state.turnCount + 1,
        lastActionText: 'Đã chuyển 1 lá bài theo yêu cầu Xin bài.',
      };
    }

    if (move.type === 'reinsert_bomb') {
      const pos = Math.max(0, Math.min(deck.length, move.positionFromTop));
      const idx = deck.length - pos;
      deck.splice(idx, 0, { id: `bomb-${state.seedStep}`, type: 'bomb', label: 'MÈO NỔ!' });
      const remAttacks = state.attacksRemaining - 1;
      const nextTurn =
        remAttacks > 0
          ? state.currentTurnIndex
          : nextAliveIdx(state.playerIds, state.eliminated, state.currentTurnIndex);
      return {
        ...state,
        deck,
        pendingBombFor: null,
        attacksRemaining: remAttacks > 0 ? remAttacks : 1,
        currentTurnIndex: nextTurn,
        seedStep: state.seedStep + 1,
        turnCount: state.turnCount + 1,
        lastActionText: 'Đã gỡ bom và giấu lại vào chồng bài!',
      };
    }

    if (move.type === 'draw') {
      const drawn = deck.pop();
      if (!drawn) {
        return { ...state, winnerId: playerId, lastActionText: 'Hết chồng bài!' };
      }
      if (drawn.type === 'bomb') {
        const defIdx = hands[playerId].findIndex((c) => c.type === 'defuse');
        if (defIdx >= 0) {
          const nextHand = [...hands[playerId]];
          const [usedDefuse] = nextHand.splice(defIdx, 1);
          hands[playerId] = nextHand;
          discardPile.push(usedDefuse);
          return {
            ...state,
            hands,
            deck,
            discardPile,
            pendingBombFor: playerId,
            turnCount: state.turnCount + 1,
            lastActionText: 'Rút trúng MÈO NỔ! Đã dùng lá Gỡ Bom — chọn chỗ giấu bom lại.',
          };
        }

        const eliminated = [...state.eliminated, playerId];
        const alive = state.playerIds.filter((id) => !eliminated.includes(id));
        const winnerId = alive.length === 1 ? alive[0] : null;
        return {
          ...state,
          eliminated,
          deck,
          winnerId,
          attacksRemaining: 1,
          currentTurnIndex: winnerId ? state.currentTurnIndex : nextAliveIdx(state.playerIds, eliminated, state.currentTurnIndex),
          turnCount: state.turnCount + 1,
          lastActionText: 'BÙM! Rút trúng Mèo Nổ và không có Gỡ Bom — bị loại!',
        };
      }

      hands[playerId] = [...hands[playerId], drawn];
      const remAttacks = state.attacksRemaining - 1;
      const nextTurn =
        remAttacks > 0
          ? state.currentTurnIndex
          : nextAliveIdx(state.playerIds, state.eliminated, state.currentTurnIndex);

      return {
        ...state,
        hands,
        deck,
        peekCards: {},
        attacksRemaining: remAttacks > 0 ? remAttacks : 1,
        currentTurnIndex: nextTurn,
        turnCount: state.turnCount + 1,
        lastActionText: 'Rút bài an toàn.',
      };
    }

    if (move.type === 'play_combo') {
      const set = new Set(move.cardIds);
      const played = hands[playerId].filter((c) => set.has(c.id));
      hands[playerId] = hands[playerId].filter((c) => !set.has(c.id));
      discardPile.push(...played);
      const kind = played.length === 2 ? 'combo2' : played.length === 3 ? 'combo3' : 'combo5';
      const pr: PendingReaction = {
        windowId: `react-${state.turnCount}-${played[0].id}`,
        actorId: playerId,
        actionKind: kind,
        targetId: move.targetId,
        desiredType: move.desiredType,
        discardCardId: move.discardCardId,
        actionLabel: `Ghép bộ ${played.length} lá`,
        nopeCount: 0,
        passedIds: [],
      };
      const nextState: MeoNoState = {
        ...state,
        hands,
        discardPile,
        pendingReaction: pr,
        lastActionText: `Đánh bộ ${played.length} lá — chờ phản ứng Nope...`,
      };
      return getReactionResponders(nextState).length === 0 ? resolveReaction(nextState) : nextState;
    }

    if (move.type !== 'play') return state;
    // Play single action card
    const card = hands[playerId].find((c) => c.id === move.cardId)!;
    hands[playerId] = hands[playerId].filter((c) => c.id !== move.cardId);
    discardPile.push(card);

    const pr: PendingReaction = {
      windowId: `react-${state.turnCount}-${card.id}`,
      actorId: playerId,
      actionKind: 'play',
      cardType: card.type,
      targetId: move.targetId,
      actionLabel: card.label,
      nopeCount: 0,
      passedIds: [],
    };
    const nextState: MeoNoState = {
      ...state,
      hands,
      discardPile,
      pendingReaction: pr,
      lastActionText: `Đánh ${card.label} — chờ phản ứng Nope...`,
    };
    return getReactionResponders(nextState).length === 0 ? resolveReaction(nextState) : nextState;
  },

  onWindowTimeout(state: MeoNoState, _windowId: string, rng: () => number): MeoNoState {
    if (state.winnerId) return state;
    if (state.pendingReaction) {
      return resolveReaction(state);
    }
    if (state.pendingFavor) {
      const targetHand = state.hands[state.pendingFavor.targetId] ?? [];
      if (targetHand.length > 0) {
        const pick = targetHand[Math.floor(rng() * targetHand.length)];
        return this.applyMove(state, state.pendingFavor.targetId, { type: 'give_favor_card', cardId: pick.id });
      }
      return { ...state, pendingFavor: null };
    }
    if (state.pendingBombFor) {
      const pos = Math.floor(rng() * (state.deck.length + 1));
      return this.applyMove(state, state.pendingBombFor, { type: 'reinsert_bomb', positionFromTop: pos });
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    return this.applyMove(state, cur, { type: 'draw' });
  },

  getResult(state: MeoNoState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Sống sót cuối cùng' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: MeoNoState, botId: string, level: BotLevel, rng: () => number): MeoNoMove | null {
    if (state.pendingReaction) {
      const nopeCard = (state.hands[botId] ?? []).find((c) => c.type === 'nope');
      if (nopeCard && state.pendingReaction.actorId !== botId && state.pendingReaction.nopeCount % 2 === 0 && rng() < 0.35) {
        return { type: 'nope', cardId: nopeCard.id };
      }
      return { type: 'pass_reaction' };
    }
    if (state.pendingFavor && state.pendingFavor.targetId === botId) {
      const hand = state.hands[botId] ?? [];
      const nonDefuse = hand.find((c) => c.type !== 'defuse') ?? hand[0];
      return nonDefuse ? { type: 'give_favor_card', cardId: nonDefuse.id } : null;
    }
    if (state.pendingBombFor === botId) {
      return { type: 'reinsert_bomb', positionFromTop: Math.floor(rng() * (state.deck.length + 1)) };
    }
    const hand = state.hands[botId] ?? [];
    const aliveOthers = state.playerIds.filter((id) => id !== botId && !state.eliminated.includes(id));
    const peek = state.peekCards[botId] ?? [];
    const topIsBomb = peek[0]?.type === 'bomb';

    if (topIsBomb || (level !== 'easy' && state.attacksRemaining > 1)) {
      const saver = hand.find((c) => c.type === 'skip' || c.type === 'attack' || c.type === 'shuffle');
      if (saver) return { type: 'play', cardId: saver.id };
    }
    if (level !== 'easy' && rng() < 0.3) {
      const act = hand.find((c) => c.type === 'see_future' || c.type === 'favor');
      if (act) return { type: 'play', cardId: act.id, targetId: aliveOthers[0] };
    }
    return { type: 'draw' };
  },

  sanitizeStateForPlayer(state: MeoNoState, viewerId: string): MeoNoState {
    const safeHands = redactHands(state.hands, viewerId, (_c, idx) => ({
      id: `hidden-${idx}`,
      type: 'cat' as MeoNoCardType,
      label: '?',
    })) as Record<string, MeoNoCard[]>;

    return {
      ...state,
      hands: safeHands,
      deck: state.deck.map((_, idx) => ({ id: `deck-${idx}`, type: 'cat' as MeoNoCardType, label: '?' })),
      peekCards: state.peekCards[viewerId] ? { [viewerId]: state.peekCards[viewerId] } : {},
    };
  },
};

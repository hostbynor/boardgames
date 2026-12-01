import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export type CoupRole = 'duke' | 'assassin' | 'captain' | 'ambassador' | 'contessa';

export interface CoupCard {
  id: string;
  role: CoupRole;
  revealed: boolean;
}

export interface DaoChinhConfig extends Record<string, unknown> {
  startingCoins: number;
}

export type DaoChinhAction = 'income' | 'foreign_aid' | 'coup' | 'tax' | 'assassinate' | 'steal' | 'exchange';

export type DaoChinhMove =
  | { type: 'action'; action: DaoChinhAction; targetId?: string }
  | { type: 'pass_reaction' }
  | { type: 'challenge' }
  | { type: 'block'; role: CoupRole }
  | { type: 'choose_lose_card'; cardId: string }
  | { type: 'finish_exchange'; keepCardIds: string[] };

export interface PendingCoupAction {
  actorId: string;
  action: DaoChinhAction;
  claimedRole: CoupRole | null;
  targetId?: string;
  blockerId?: string;
  blockedWithRole?: CoupRole;
  respondersLeft: string[];
}

export interface PendingLoss {
  playerId: string;
  reason: string;
  afterAction?: 'resolve_pending' | 'next_turn';
}

export interface DaoChinhState {
  playerIds: string[];
  coins: Record<string, number>;
  influences: Record<string, CoupCard[]>;
  courtDeck: CoupRole[];
  pending: PendingCoupAction | null;
  pendingLoss: PendingLoss | null;
  pendingExchange: { playerId: string; options: CoupCard[]; keepCount: number } | null;
  currentTurnIndex: number;
  turnCount: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: DaoChinhConfig;
}

const ROLES: readonly CoupRole[] = ['duke', 'assassin', 'captain', 'ambassador', 'contessa'];

function alivePlayers(state: DaoChinhState): string[] {
  return state.playerIds.filter((id) => (state.influences[id] ?? []).some((c) => !c.revealed));
}

function nextAliveIndex(playerIds: string[], influences: Record<string, CoupCard[]>, fromIdx: number): number {
  const total = playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (fromIdx + i) % total;
    if ((influences[playerIds[idx]] ?? []).some((c) => !c.revealed)) return idx;
  }
  return fromIdx;
}

function triggerLoseInfluence(
  state: DaoChinhState,
  targetId: string,
  reason: string,
  afterAction: 'resolve_pending' | 'next_turn',
): DaoChinhState {
  const unrevealed = (state.influences[targetId] ?? []).filter((c) => !c.revealed);
  if (unrevealed.length <= 1) {
    const influences = {
      ...state.influences,
      [targetId]: (state.influences[targetId] ?? []).map((c) => (c.revealed ? c : { ...c, revealed: true })),
    };
    const rem = state.playerIds.filter((id) => influences[id].some((c) => !c.revealed));
    const winnerId = rem.length === 1 ? rem[0] : null;
    if (winnerId) {
      return {
        ...state,
        influences,
        pending: null,
        pendingLoss: null,
        winnerId,
        lastActionText: `${reason} Người chơi bị loại!`,
      };
    }
    if (afterAction === 'resolve_pending' && state.pending) {
      return resolveActionEffect({ ...state, influences, pendingLoss: null }, state.pending);
    }
    return {
      ...state,
      influences,
      pending: null,
      pendingLoss: null,
      currentTurnIndex: nextAliveIndex(state.playerIds, influences, state.currentTurnIndex),
      turnCount: state.turnCount + 1,
      lastActionText: reason,
    };
  }

  return {
    ...state,
    pendingLoss: { playerId: targetId, reason, afterAction },
    lastActionText: `${reason} Chọn 1 lá ảnh hưởng để lật bỏ.`,
  };
}

function resolveActionEffect(state: DaoChinhState, p: PendingCoupAction): DaoChinhState {
  const coins = { ...state.coins };
  const courtDeck = [...state.courtDeck];
  const rng = createRng(state.seedStep);

  if (p.action === 'foreign_aid') {
    coins[p.actorId] += 2;
    return {
      ...state,
      coins,
      pending: null,
      currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
      turnCount: state.turnCount + 1,
      lastActionText: 'Viện trợ thành công (+2 xu).',
    };
  }
  if (p.action === 'tax') {
    coins[p.actorId] += 3;
    return {
      ...state,
      coins,
      pending: null,
      currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
      turnCount: state.turnCount + 1,
      lastActionText: 'Công tước thu thuế (+3 xu).',
    };
  }
  if (p.action === 'steal' && p.targetId) {
    const stolen = Math.min(2, coins[p.targetId] ?? 0);
    coins[p.targetId] -= stolen;
    coins[p.actorId] += stolen;
    return {
      ...state,
      coins,
      pending: null,
      currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
      turnCount: state.turnCount + 1,
      lastActionText: `Thuyền trưởng cướp ${stolen} xu.`,
    };
  }
  if (p.action === 'assassinate' && p.targetId) {
    return triggerLoseInfluence({ ...state, pending: null }, p.targetId, 'Ám sát thành công!', 'next_turn');
  }
  if (p.action === 'exchange') {
    const live = (state.influences[p.actorId] ?? []).filter((c) => !c.revealed);
    const shuffled = shuffleWithRng(courtDeck, rng);
    const drawn: CoupCard[] = [];
    for (let i = 0; i < 2 && shuffled.length > 0; i++) {
      drawn.push({ id: `ex-${state.seedStep}-${i}`, role: shuffled.pop()!, revealed: false });
    }
    return {
      ...state,
      courtDeck: shuffled,
      pending: null,
      pendingExchange: {
        playerId: p.actorId,
        options: [...live, ...drawn],
        keepCount: live.length,
      },
      seedStep: state.seedStep + 1,
      lastActionText: `Đại sứ rút 2 lá — chọn ${live.length} lá để giữ lại.`,
    };
  }

  return {
    ...state,
    pending: null,
    currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
    turnCount: state.turnCount + 1,
  };
}

export const daoChinhPlugin: GamePlugin<DaoChinhState, DaoChinhMove, DaoChinhConfig> = {
  id: 'dao-chinh',
  slug: 'dao-chinh',
  name: 'Đảo Chính (Coup)',
  shortDescription: 'Lừa đối thủ bằng quyền năng nhân vật, thách đấu vạch trần hoặc chặn đòn.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 2,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 20,
  clockMode: 'phase-window',
  defaultConfig: { startingCoins: 2 },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: DaoChinhConfig, seed: number): DaoChinhState {
    const rng = createRng(seed);
    const pool: CoupRole[] = [];
    for (const r of ROLES) pool.push(r, r, r);
    const deck = shuffleWithRng(pool, rng);

    const coins: Record<string, number> = {};
    const influences: Record<string, CoupCard[]> = {};
    players.forEach((p, idx) => {
      const baseCoins = config.startingCoins || 2;
      coins[p.id] = players.length === 2 && idx === 0 ? Math.min(1, baseCoins) : baseCoins;
      influences[p.id] = [
        { id: `${p.id}-0`, role: deck.pop()!, revealed: false },
        { id: `${p.id}-1`, role: deck.pop()!, revealed: false },
      ];
    });

    return {
      playerIds: players.map((p) => p.id),
      coins,
      influences,
      courtDeck: deck,
      pending: null,
      pendingLoss: null,
      pendingExchange: null,
      currentTurnIndex: 0,
      turnCount: 0,
      winnerId: null,
      lastActionText: 'Chọn hành động trong lượt của bạn.',
      seedStep: seed + 1,
      config: { startingCoins: config.startingCoins || 2 },
    };
  },

  getActiveWindow(state: DaoChinhState): ActiveWindow | null {
    if (state.winnerId) return null;
    if (state.pendingLoss) {
      return {
        windowId: `loss-${state.turnCount}-${state.pendingLoss.playerId}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingLoss.playerId],
        publicActiveActorIds: [state.pendingLoss.playerId],
        durationMs: 15_000,
      };
    }
    if (state.pendingExchange) {
      return {
        windowId: `ex-${state.turnCount}-${state.pendingExchange.playerId}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingExchange.playerId],
        publicActiveActorIds: [state.pendingExchange.playerId],
        durationMs: 20_000,
      };
    }
    if (state.pending) {
      const actor = state.pending.respondersLeft[0];
      if (!actor) return null;
      return {
        windowId: `react-${state.turnCount}-${state.pending.respondersLeft.length}-${state.pending.blockerId ?? 'a'}`,
        kind: 'reaction-window',
        eligibleActorIds: [actor],
        publicActiveActorIds: [actor],
        durationMs: 15_000,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `turn-${state.turnCount}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 20_000,
    };
  },

  getCurrentPlayerId(state: DaoChinhState): string | null {
    if (state.winnerId) return null;
    if (state.pendingLoss) return state.pendingLoss.playerId;
    if (state.pendingExchange) return state.pendingExchange.playerId;
    if (state.pending) return state.pending.respondersLeft[0] ?? null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: DaoChinhState, playerId: string, move: DaoChinhMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    const expected = this.getCurrentPlayerId(state);
    if (expected !== playerId) return { valid: false, reason: 'Chưa tới lượt phản hồi của bạn.' };

    if (state.pendingLoss) {
      if (move.type !== 'choose_lose_card') return { valid: false, reason: 'Hãy chọn 1 lá bài để lật bỏ.' };
      const ok = (state.influences[playerId] ?? []).some((c) => !c.revealed && c.id === move.cardId);
      return ok ? { valid: true } : { valid: false, reason: 'Lá bài không hợp lệ.' };
    }

    if (state.pendingExchange) {
      if (move.type !== 'finish_exchange') return { valid: false, reason: 'Hãy chọn bài giữ lại cho Đại sứ.' };
      if (move.keepCardIds.length !== state.pendingExchange.keepCount) {
        return { valid: false, reason: `Phải giữ đúng ${state.pendingExchange.keepCount} lá.` };
      }
      const validIds = new Set(state.pendingExchange.options.map((o) => o.id));
      const unique = new Set(move.keepCardIds);
      if (unique.size !== move.keepCardIds.length || !move.keepCardIds.every((id) => validIds.has(id))) {
        return { valid: false, reason: 'Lựa chọn bài không hợp lệ.' };
      }
      return { valid: true };
    }

    if (state.pending) {
      if (move.type === 'pass_reaction') return { valid: true };
      if (move.type === 'challenge') {
        if (!state.pending.claimedRole && !state.pending.blockedWithRole) {
          return { valid: false, reason: 'Hành động này không khai báo nhân vật để thách đấu.' };
        }
        return { valid: true };
      }
      if (move.type === 'block') {
        if (state.pending.blockerId) return { valid: false, reason: 'Đã có người chặn rồi.' };
        const a = state.pending.action;
        if (a === 'foreign_aid') {
          return move.role === 'duke' ? { valid: true } : { valid: false, reason: 'Chỉ Công Tước mới chặn được Viện trợ.' };
        }
        if (a === 'assassinate') {
          if (state.pending.targetId !== playerId) return { valid: false, reason: 'Chỉ mục tiêu mới được chặn Ám sát.' };
          return move.role === 'contessa' ? { valid: true } : { valid: false, reason: 'Chỉ Nữ Bá Tước mới chặn được Ám sát.' };
        }
        if (a === 'steal') {
          if (state.pending.targetId !== playerId) return { valid: false, reason: 'Chỉ mục tiêu mới được chặn Cướp.' };
          return move.role === 'captain' || move.role === 'ambassador'
            ? { valid: true }
            : { valid: false, reason: 'Chỉ Thuyền Trưởng hoặc Đại Sứ mới chặn được Cướp.' };
        }
        return { valid: false, reason: 'Không thể chặn hành động này.' };
      }
      return { valid: false, reason: 'Đang chờ phản hồi hành động.' };
    }

    if (move.type !== 'action') return { valid: false, reason: 'Hãy chọn hành động chính.' };
    const coins = state.coins[playerId] ?? 0;
    if (coins >= 10 && move.action !== 'coup') {
      return { valid: false, reason: 'Có từ 10 xu trở lên bắt buộc phải Đảo chính (Coup).' };
    }
    if (move.action === 'coup' && coins < 7) return { valid: false, reason: 'Cần 7 xu để Đảo chính.' };
    if (move.action === 'assassinate' && coins < 3) return { valid: false, reason: 'Cần 3 xu để Ám sát.' };
    return { valid: true };
  },

  applyMove(state: DaoChinhState, playerId: string, move: DaoChinhMove): DaoChinhState {
    const alive = alivePlayers(state);
    const rng = createRng(state.seedStep);

    if (state.pendingLoss && move.type === 'choose_lose_card') {
      const influences = {
        ...state.influences,
        [playerId]: (state.influences[playerId] ?? []).map((c) =>
          c.id === move.cardId ? { ...c, revealed: true } : c,
        ),
      };
      const rem = state.playerIds.filter((id) => influences[id].some((c) => !c.revealed));
      const winnerId = rem.length === 1 ? rem[0] : null;
      if (winnerId) {
        return { ...state, influences, pendingLoss: null, pending: null, winnerId, lastActionText: 'Chiến thắng!' };
      }
      if (state.pendingLoss.afterAction === 'resolve_pending' && state.pending) {
        return resolveActionEffect({ ...state, influences, pendingLoss: null }, state.pending);
      }
      return {
        ...state,
        influences,
        pendingLoss: null,
        pending: null,
        currentTurnIndex: nextAliveIndex(state.playerIds, influences, state.currentTurnIndex),
        turnCount: state.turnCount + 1,
        lastActionText: state.pendingLoss.reason,
      };
    }

    if (state.pendingExchange && move.type === 'finish_exchange') {
      const keepSet = new Set(move.keepCardIds);
      const kept = state.pendingExchange.options.filter((o) => keepSet.has(o.id));
      const returned = state.pendingExchange.options.filter((o) => !keepSet.has(o.id)).map((o) => o.role);
      const revealed = (state.influences[playerId] ?? []).filter((c) => c.revealed);
      const influences = { ...state.influences, [playerId]: [...revealed, ...kept] };
      const courtDeck = shuffleWithRng([...state.courtDeck, ...returned], rng);
      return {
        ...state,
        influences,
        courtDeck,
        pendingExchange: null,
        currentTurnIndex: nextAliveIndex(state.playerIds, influences, state.currentTurnIndex),
        turnCount: state.turnCount + 1,
        seedStep: state.seedStep + 1,
        lastActionText: 'Đại sứ đã tráo bài quyền lực.',
      };
    }

    if (!state.pending && move.type === 'action') {
      const targetId = move.targetId ?? alive.find((id) => id !== playerId);
      const coins = { ...state.coins };

      if (move.action === 'income') {
        coins[playerId] += 1;
        return {
          ...state,
          coins,
          currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
          turnCount: state.turnCount + 1,
          lastActionText: 'Thu nhập (+1 xu).',
        };
      }

      if (move.action === 'coup' && targetId) {
        coins[playerId] -= 7;
        return triggerLoseInfluence({ ...state, coins }, targetId, 'ĐẢO CHÍNH (-7 xu)!', 'next_turn');
      }

      if (move.action === 'assassinate') coins[playerId] -= 3;
      const roleMap: Partial<Record<DaoChinhAction, CoupRole>> = {
        tax: 'duke',
        assassinate: 'assassin',
        steal: 'captain',
        exchange: 'ambassador',
      };
      const others = alive.filter((id) => id !== playerId);
      return {
        ...state,
        coins,
        pending: {
          actorId: playerId,
          action: move.action,
          claimedRole: roleMap[move.action] ?? null,
          targetId,
          respondersLeft: others,
        },
        lastActionText: `Tuyên bố thực hiện ${move.action.toUpperCase()}...`,
      };
    }

    const p = state.pending!;
    if (move.type === 'pass_reaction') {
      const rem = p.respondersLeft.slice(1);
      if (rem.length === 0) {
        if (p.blockerId) {
          return {
            ...state,
            pending: null,
            currentTurnIndex: nextAliveIndex(state.playerIds, state.influences, state.currentTurnIndex),
            turnCount: state.turnCount + 1,
            lastActionText: 'Hành động đã bị chặn thành công.',
          };
        }
        return resolveActionEffect(state, p);
      }
      return {
        ...state,
        pending: { ...p, respondersLeft: rem },
      };
    }

    if (move.type === 'block') {
      const others = alive.filter((id) => id !== playerId);
      return {
        ...state,
        pending: {
          ...p,
          blockerId: playerId,
          blockedWithRole: move.role,
          respondersLeft: others,
        },
        lastActionText: `Chặn bằng ${move.role.toUpperCase()}! Có ai thách đấu không?`,
      };
    }

    // Challenge
    const suspectId = p.blockerId ?? p.actorId;
    const suspectRole = p.blockedWithRole ?? p.claimedRole!;
    const hand = [...(state.influences[suspectId] ?? [])];
    const provenIdx = hand.findIndex((c) => !c.revealed && c.role === suspectRole);

    if (provenIdx >= 0) {
      // Shuffle proven card back into courtDeck and draw replacement
      const deck = shuffleWithRng([...state.courtDeck, hand[provenIdx].role], rng);
      const newRole = deck.pop() ?? hand[provenIdx].role;
      hand[provenIdx] = { id: `${suspectId}-rep-${state.seedStep}`, role: newRole, revealed: false };
      const influences = { ...state.influences, [suspectId]: hand };
      const nextState: DaoChinhState = {
        ...state,
        influences,
        courtDeck: deck,
        seedStep: state.seedStep + 1,
      };
      if (p.blockerId) {
        return triggerLoseInfluence({ ...nextState, pending: null }, playerId, 'Thách đấu sai! Chặn đòn có hiệu lực.', 'next_turn');
      }
      return triggerLoseInfluence(nextState, playerId, 'Thách đấu sai! Hành động được thực thi.', 'resolve_pending');
    }

    // Bluff caught! Refund 3 coins if assassinate bluff was caught (not blocked)
    const coins = { ...state.coins };
    if (!p.blockerId && p.action === 'assassinate') {
      coins[p.actorId] = (coins[p.actorId] ?? 0) + 3;
    }
    const nextState: DaoChinhState = { ...state, coins };
    if (p.blockerId) {
      return triggerLoseInfluence(nextState, suspectId, 'Vạch trần chặn láo!', 'resolve_pending');
    }
    return triggerLoseInfluence({ ...nextState, pending: null }, suspectId, 'Vạch trần nói dối! Hành động bị hủy.', 'next_turn');
  },

  onWindowTimeout(state: DaoChinhState, _windowId: string, rng: () => number): DaoChinhState {
    if (state.winnerId) return state;
    if (state.pendingLoss) {
      const card = (state.influences[state.pendingLoss.playerId] ?? []).find((c) => !c.revealed);
      if (card) return this.applyMove(state, state.pendingLoss.playerId, { type: 'choose_lose_card', cardId: card.id });
    }
    if (state.pendingExchange) {
      const keep = state.pendingExchange.options.slice(0, state.pendingExchange.keepCount).map((c) => c.id);
      return this.applyMove(state, state.pendingExchange.playerId, { type: 'finish_exchange', keepCardIds: keep });
    }
    if (state.pending && state.pending.respondersLeft[0]) {
      return this.applyMove(state, state.pending.respondersLeft[0], { type: 'pass_reaction' });
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    const coins = state.coins[cur] ?? 0;
    if (coins >= 10) {
      const alive = alivePlayers(state).filter((id) => id !== cur);
      const targetId = alive[Math.floor(rng() * alive.length)];
      return this.applyMove(state, cur, { type: 'action', action: 'coup', targetId });
    }
    return this.applyMove(state, cur, { type: 'action', action: 'income' });
  },

  getResult(state: DaoChinhState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Người giữ quyền lực cuối cùng' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: DaoChinhState, botId: string, level: BotLevel, rng: () => number): DaoChinhMove | null {
    if (state.pendingLoss?.playerId === botId) {
      const card = (state.influences[botId] ?? []).find((c) => !c.revealed);
      return card ? { type: 'choose_lose_card', cardId: card.id } : null;
    }
    if (state.pendingExchange?.playerId === botId) {
      const keep = state.pendingExchange.options.slice(0, state.pendingExchange.keepCount).map((c) => c.id);
      return { type: 'finish_exchange', keepCardIds: keep };
    }
    if (state.pending) {
      if (!state.pending.blockerId && state.pending.targetId === botId && state.pending.action === 'assassinate' && rng() < 0.45) {
        return { type: 'block', role: 'contessa' };
      }
      if (level !== 'easy' && (state.pending.claimedRole || state.pending.blockedWithRole) && rng() < 0.18) {
        return { type: 'challenge' };
      }
      return { type: 'pass_reaction' };
    }

    const alive = alivePlayers(state).filter((id) => id !== botId);
    const targetId = alive[Math.floor(rng() * alive.length)];
    const coins = state.coins[botId] ?? 0;

    if (coins >= 7) return { type: 'action', action: 'coup', targetId };
    if (coins >= 3 && rng() < 0.35) return { type: 'action', action: 'assassinate', targetId };
    if (rng() < 0.4) return { type: 'action', action: 'tax' };
    if (rng() < 0.25 && targetId && (state.coins[targetId] ?? 0) >= 2) return { type: 'action', action: 'steal', targetId };
    return { type: 'action', action: 'income' };
  },

  sanitizeStateForPlayer(state: DaoChinhState, viewerId: string): DaoChinhState {
    const safeInf: Record<string, CoupCard[]> = {};
    for (const id of state.playerIds) {
      safeInf[id] = (state.influences[id] ?? []).map((c) =>
        id === viewerId || c.revealed || state.winnerId
          ? c
          : { id: c.id, role: 'duke' as CoupRole, revealed: false },
      );
    }
    const safeEx =
      state.pendingExchange && state.pendingExchange.playerId !== viewerId
        ? { ...state.pendingExchange, options: [] }
        : state.pendingExchange;
    return { ...state, courtDeck: [], influences: safeInf, pendingExchange: safeEx };
  },
};

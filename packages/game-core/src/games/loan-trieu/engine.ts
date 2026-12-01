import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import { redactHands } from '../../primitives/cardDeck.js';
import type { GamePlugin } from '../../types.js';

export type BangRole = 'sheriff' | 'deputy' | 'outlaw' | 'renegade';
export type BangCardType =
  | 'bang'
  | 'missed'
  | 'beer'
  | 'stagecoach'
  | 'gatling'
  | 'panic'
  | 'jail'
  | 'dynamite'
  | 'barrel'
  | 'scope'
  | 'mustang'
  | 'gun_3';

export interface BangCard {
  id: string;
  type: BangCardType;
  label: string;
}

export interface LoanTrieuConfig extends Record<string, unknown> {
  startingHp: number;
}

export type LoanTrieuMove =
  | { type: 'play'; cardId: string; targetId?: string }
  | { type: 'defend'; cardId: string }
  | { type: 'take_hit' }
  | { type: 'discard_card'; cardId: string }
  | { type: 'end_turn' };

export interface PendingDefense {
  attackerId: string;
  targetId: string;
  source: 'bang' | 'gatling';
  queue: string[];
}

export interface LoanTrieuState {
  playerIds: string[];
  roles: Record<string, BangRole>;
  hp: Record<string, number>;
  maxHp: Record<string, number>;
  hands: Record<string, BangCard[]>;
  deck: BangCard[];
  weaponRange: Record<string, number>;
  hasScope: Record<string, boolean>;
  hasMustang: Record<string, boolean>;
  hasBarrel: Record<string, boolean>;
  inJail: Record<string, boolean>;
  dynamiteHolder: string | null;
  pendingDefense: PendingDefense | null;
  pendingDiscardFor: string | null;
  bangPlayedThisTurn: boolean;
  hasDrawnThisTurn: boolean;
  currentTurnIndex: number;
  turnCount: number;
  winnerIds: string[];
  lastActionText: string;
  seedStep: number;
  config: LoanTrieuConfig;
}

function buildRoles(count: number, rng: () => number): BangRole[] {
  const presets: Record<number, BangRole[]> = {
    4: ['sheriff', 'renegade', 'outlaw', 'outlaw'],
    5: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'deputy'],
    6: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'outlaw', 'deputy'],
    7: ['sheriff', 'renegade', 'outlaw', 'outlaw', 'outlaw', 'deputy', 'deputy'],
  };
  return shuffleWithRng(presets[count] ?? presets[4], rng);
}

function buildBangDeck(rng: () => number): BangCard[] {
  let seq = 0;
  const make = (type: BangCardType, label: string, n: number): BangCard[] =>
    Array.from({ length: n }, () => ({ id: `lt-${seq++}`, type, label }));
  return shuffleWithRng(
    [
      ...make('bang', 'Đấu súng!', 24),
      ...make('missed', 'Né đòn', 12),
      ...make('beer', 'Hồi phục (+1)', 8),
      ...make('stagecoach', 'Rút 2 lá', 4),
      ...make('gatling', 'Xả súng cả bàn', 3),
      ...make('panic', 'Cướp lá', 4),
      ...make('jail', 'Tống ngục', 3),
      ...make('dynamite', 'Thuốc nổ', 2),
      ...make('barrel', 'Thùng gỗ (Xin quẻ)', 2),
      ...make('scope', 'Ống nhòm (+1 tầm)', 2),
      ...make('mustang', 'Ngựa (+1 né)', 2),
      ...make('gun_3', 'Súng tầm 3', 3),
    ],
    rng,
  );
}

function seatDistance(state: LoanTrieuState, fromId: string, toId: string): number {
  const alive = state.playerIds.filter((id) => (state.hp[id] ?? 0) > 0);
  const i1 = alive.indexOf(fromId);
  const i2 = alive.indexOf(toId);
  if (i1 < 0 || i2 < 0) return 99;
  const diff = Math.abs(i1 - i2);
  const base = Math.min(diff, alive.length - diff);
  const mustang = state.hasMustang[toId] ? 1 : 0;
  const scope = state.hasScope[fromId] ? 1 : 0;
  return Math.max(1, base + mustang - scope);
}

function maxReach(state: LoanTrieuState, fromId: string): number {
  return state.weaponRange[fromId] ?? 1;
}

function checkWinners(state: LoanTrieuState): string[] {
  const alive = state.playerIds.filter((id) => (state.hp[id] ?? 0) > 0);
  const sheriffAlive = alive.some((id) => state.roles[id] === 'sheriff');
  const outlawsAlive = alive.some((id) => state.roles[id] === 'outlaw');
  const renegadesAlive = alive.some((id) => state.roles[id] === 'renegade');

  if (!sheriffAlive) {
    if (alive.length === 1 && state.roles[alive[0]] === 'renegade') {
      return [alive[0]];
    }
    return state.playerIds.filter((id) => state.roles[id] === 'outlaw');
  }
  if (!outlawsAlive && !renegadesAlive) {
    return state.playerIds.filter((id) => state.roles[id] === 'sheriff' || state.roles[id] === 'deputy');
  }
  return [];
}

function nextAliveIndex(playerIds: string[], hp: Record<string, number>, from: number): number {
  const total = playerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (from + i) % total;
    if ((hp[playerIds[idx]] ?? 0) > 0) return idx;
  }
  return from;
}

function applyKillRewards(
  state: LoanTrieuState,
  killerId: string,
  victimId: string,
  hands: Record<string, BangCard[]>,
  deck: BangCard[],
): string {
  if (state.roles[victimId] === 'outlaw') {
    hands[killerId] = [...(hands[killerId] ?? []), ...deck.splice(0, 3)];
    return ' Tiêu diệt Phản tặc: thưởng +3 lá!';
  }
  if (state.roles[killerId] === 'sheriff' && state.roles[victimId] === 'deputy') {
    hands[killerId] = [];
    return ' Chủ soái bắn nhầm Phó soái: mất toàn bộ bài!';
  }
  return '';
}

function advanceTurnWithChecks(state: LoanTrieuState): LoanTrieuState {
  const rng = createRng(state.seedStep);
  let deck = [...state.deck];
  if (deck.length < 4) deck = [...deck, ...buildBangDeck(rng)];
  const hp = { ...state.hp };
  const hands = { ...state.hands };
  const inJail = { ...state.inJail };
  let dynamiteHolder = state.dynamiteHolder;

  let nextIdx = nextAliveIndex(state.playerIds, hp, state.currentTurnIndex);
  let text = 'Kết thúc lượt.';

  for (let guard = 0; guard < state.playerIds.length; guard++) {
    const nextId = state.playerIds[nextIdx];
    // Dynamite check
    if (dynamiteHolder === nextId) {
      if (rng() < 0.18) {
        hp[nextId] = Math.max(0, hp[nextId] - 3);
        dynamiteHolder = null;
        text = `BÙM! Thuốc nổ phát nổ trên người (-3 HP)!`;
        const winners = checkWinners({ ...state, hp });
        if (winners.length > 0) {
          return { ...state, hp, dynamiteHolder, winnerIds: winners, lastActionText: text };
        }
        if (hp[nextId] <= 0) {
          nextIdx = nextAliveIndex(state.playerIds, hp, nextIdx);
          continue;
        }
      } else {
        const nextDynIdx = nextAliveIndex(state.playerIds, hp, nextIdx);
        dynamiteHolder = state.playerIds[nextDynIdx];
      }
    }

    // Jail check
    if (inJail[nextId]) {
      inJail[nextId] = false;
      if (rng() >= 0.25) {
        text = `Bị giam trong Ngục — mất lượt!`;
        nextIdx = nextAliveIndex(state.playerIds, hp, nextIdx);
        continue;
      }
      text = `Xin quẻ thành công — thoát Ngục!`;
    }

    hands[nextId] = [...(hands[nextId] ?? []), ...deck.splice(0, 2)];
    break;
  }

  return {
    ...state,
    hands,
    hp,
    deck,
    inJail,
    dynamiteHolder,
    pendingDiscardFor: null,
    bangPlayedThisTurn: false,
    currentTurnIndex: nextIdx,
    turnCount: state.turnCount + 1,
    seedStep: state.seedStep + 1,
    lastActionText: text,
  };
}

export const loanTrieuPlugin: GamePlugin<LoanTrieuState, LoanTrieuMove, LoanTrieuConfig> = {
  id: 'loan-trieu',
  slug: 'loan-trieu',
  name: 'Loạn Triều (Bang)',
  shortDescription: 'Đấu súng vai trò ẩn: Chủ soái, Phó soái, Phản tặc và Kẻ hai mặt.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 4,
  maxPlayers: 7,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  clockMode: 'phase-window',
  defaultConfig: { startingHp: 4 },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: LoanTrieuConfig, seed: number): LoanTrieuState {
    const rng = createRng(seed);
    const assigned = buildRoles(players.length, rng);
    const deck = buildBangDeck(rng);
    const baseHp = config.startingHp || 4;

    const roles: Record<string, BangRole> = {};
    const hp: Record<string, number> = {};
    const maxHp: Record<string, number> = {};
    const hands: Record<string, BangCard[]> = {};
    const weaponRange: Record<string, number> = {};
    const hasScope: Record<string, boolean> = {};
    const hasMustang: Record<string, boolean> = {};
    const hasBarrel: Record<string, boolean> = {};
    const inJail: Record<string, boolean> = {};
    let sheriffIdx = 0;

    players.forEach((p, idx) => {
      const role = assigned[idx];
      roles[p.id] = role;
      const h = role === 'sheriff' ? baseHp + 1 : baseHp;
      hp[p.id] = h;
      maxHp[p.id] = h;
      hands[p.id] = deck.splice(0, h);
      weaponRange[p.id] = 1;
      hasScope[p.id] = false;
      hasMustang[p.id] = false;
      hasBarrel[p.id] = false;
      inJail[p.id] = false;
      if (role === 'sheriff') sheriffIdx = idx;
    });

    const firstId = players[sheriffIdx].id;
    hands[firstId] = [...hands[firstId], ...deck.splice(0, 2)];

    return {
      playerIds: players.map((p) => p.id),
      roles,
      hp,
      maxHp,
      hands,
      deck,
      weaponRange,
      hasScope,
      hasMustang,
      hasBarrel,
      inJail,
      dynamiteHolder: null,
      pendingDefense: null,
      pendingDiscardFor: null,
      bangPlayedThisTurn: false,
      hasDrawnThisTurn: true,
      currentTurnIndex: sheriffIdx,
      turnCount: 0,
      winnerIds: [],
      lastActionText: 'Chủ soái đi trước!',
      seedStep: seed + 1,
      config: { startingHp: baseHp },
    };
  },

  getActiveWindow(state: LoanTrieuState): ActiveWindow | null {
    if (state.winnerIds.length > 0) return null;
    if (state.pendingDefense) {
      return {
        windowId: `def-${state.turnCount}-${state.pendingDefense.targetId}-${state.pendingDefense.queue.length}`,
        kind: 'reaction-window',
        eligibleActorIds: [state.pendingDefense.targetId],
        publicActiveActorIds: [state.pendingDefense.targetId],
        durationMs: 12_000,
      };
    }
    if (state.pendingDiscardFor) {
      return {
        windowId: `disc-${state.turnCount}-${state.pendingDiscardFor}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingDiscardFor],
        publicActiveActorIds: [state.pendingDiscardFor],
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
      durationMs: 25_000,
    };
  },

  getCurrentPlayerId(state: LoanTrieuState): string | null {
    if (state.winnerIds.length > 0) return null;
    if (state.pendingDefense) return state.pendingDefense.targetId;
    if (state.pendingDiscardFor) return state.pendingDiscardFor;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: LoanTrieuState, playerId: string, move: LoanTrieuMove) {
    if (state.winnerIds.length > 0) return { valid: false, reason: 'Trận chiến đã kết thúc.' };
    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };

    if (state.pendingDefense) {
      if (move.type === 'take_hit') return { valid: true };
      if (move.type === 'defend') {
        const card = (state.hands[playerId] ?? []).find((c) => c.id === move.cardId);
        return card?.type === 'missed' ? { valid: true } : { valid: false, reason: 'Cần lá Né đòn để đỡ.' };
      }
      return { valid: false, reason: 'Hãy chọn Né đòn hoặc Chịu đòn.' };
    }

    if (state.pendingDiscardFor) {
      if (move.type !== 'discard_card') return { valid: false, reason: 'Hãy chọn bỏ bớt bài bằng số HP.' };
      const has = (state.hands[playerId] ?? []).some((c) => c.id === move.cardId);
      return has ? { valid: true } : { valid: false, reason: 'Không có lá này.' };
    }

    if (move.type === 'end_turn') return { valid: true };
    if (move.type !== 'play') return { valid: false, reason: 'Hành động không hợp lệ.' };

    const card = (state.hands[playerId] ?? []).find((c) => c.id === move.cardId);
    if (!card) return { valid: false, reason: 'Không tìm thấy lá bài.' };
    if (card.type === 'missed') return { valid: false, reason: 'Lá Né đòn dùng khi bị bắn.' };
    if (card.type === 'bang') {
      if (state.bangPlayedThisTurn) return { valid: false, reason: 'Mỗi lượt chỉ được bắn 1 lá Đấu súng.' };
      if (move.targetId) {
        const dist = seatDistance(state, playerId, move.targetId);
        if (dist > maxReach(state, playerId)) {
          return { valid: false, reason: `Mục tiêu ngoài tầm bắn (khoảng cách ${dist}, tầm ${maxReach(state, playerId)}).` };
        }
      }
    }
    if (card.type === 'panic' && move.targetId) {
      if (seatDistance(state, playerId, move.targetId) > 1) {
        return { valid: false, reason: 'Cướp lá chỉ dùng với người cách 1 bước.' };
      }
    }
    if (card.type === 'jail' && move.targetId && state.roles[move.targetId] === 'sheriff') {
      return { valid: false, reason: 'Không thể tống ngục Chủ soái.' };
    }
    return { valid: true };
  },

  applyMove(state: LoanTrieuState, playerId: string, move: LoanTrieuMove): LoanTrieuState {
    const rng = createRng(state.seedStep);
    let deck = [...state.deck];
    if (deck.length < 4) deck = [...deck, ...buildBangDeck(rng)];

    const hands = { ...state.hands };
    const hp = { ...state.hp };

    if (state.pendingDefense) {
      const def = state.pendingDefense;
      let text = '';
      if (move.type === 'defend') {
        hands[playerId] = hands[playerId].filter((c) => c.id !== move.cardId);
        text = 'Mục tiêu dùng lá Né đòn!';
      } else {
        hp[playerId] = Math.max(0, hp[playerId] - 1);
        text = 'Bắn trúng mục tiêu (-1 máu)!';
        if (hp[playerId] <= 0) {
          text += applyKillRewards(state, def.attackerId, playerId, hands, deck);
        }
      }

      const winners = checkWinners({ ...state, hp });
      if (winners.length > 0) {
        return { ...state, hands, hp, deck, pendingDefense: null, winnerIds: winners, lastActionText: text };
      }

      const nextQueue = def.queue.filter((id) => (hp[id] ?? 0) > 0);
      if (nextQueue.length > 0) {
        const nextTarget = nextQueue[0];
        return {
          ...state,
          hands,
          hp,
          deck,
          pendingDefense: { ...def, targetId: nextTarget, queue: nextQueue.slice(1) },
          lastActionText: text,
        };
      }

      return {
        ...state,
        hands,
        hp,
        deck,
        pendingDefense: null,
        turnCount: state.turnCount + 1,
        lastActionText: text,
      };
    }

    if (state.pendingDiscardFor && move.type === 'discard_card') {
      hands[playerId] = hands[playerId].filter((c) => c.id !== move.cardId);
      if (hands[playerId].length > hp[playerId]) {
        return {
          ...state,
          hands,
          lastActionText: `Cần bỏ thêm ${hands[playerId].length - hp[playerId]} lá nữa.`,
        };
      }
      return advanceTurnWithChecks({ ...state, hands });
    }

    if (move.type === 'end_turn') {
      if (hands[playerId].length > hp[playerId]) {
        return {
          ...state,
          pendingDiscardFor: playerId,
          lastActionText: `Bài trên tay (${hands[playerId].length}) vượt quá HP (${hp[playerId]}) — hãy chọn lá để bỏ.`,
        };
      }
      return advanceTurnWithChecks(state);
    }

    if (move.type !== 'play') return state;
    const card = hands[playerId].find((c) => c.id === move.cardId)!;
    hands[playerId] = hands[playerId].filter((c) => c.id !== move.cardId);
    const aliveOthers = state.playerIds.filter((id) => id !== playerId && hp[id] > 0);
    const targetId = move.targetId && aliveOthers.includes(move.targetId) ? move.targetId : aliveOthers[0];
    let bangPlayed = state.bangPlayedThisTurn;
    let text = '';

    if (card.type === 'bang' && targetId) {
      bangPlayed = true;
      // Barrel check ("Xin quẻ")
      if (state.hasBarrel[targetId] && rng() < 0.25) {
        return {
          ...state,
          hands,
          deck,
          bangPlayedThisTurn: bangPlayed,
          seedStep: state.seedStep + 1,
          lastActionText: 'Mục tiêu Xin quẻ Thùng gỗ thành công — né được đạn!',
        };
      }
      return {
        ...state,
        hands,
        deck,
        bangPlayedThisTurn: bangPlayed,
        pendingDefense: { attackerId: playerId, targetId, source: 'bang', queue: [] },
        seedStep: state.seedStep + 1,
        lastActionText: 'Bắn Đấu súng! Chờ mục tiêu Biện minh (12s)...',
      };
    } else if (card.type === 'gatling' && aliveOthers.length > 0) {
      return {
        ...state,
        hands,
        deck,
        pendingDefense: {
          attackerId: playerId,
          targetId: aliveOthers[0],
          source: 'gatling',
          queue: aliveOthers.slice(1),
        },
        seedStep: state.seedStep + 1,
        lastActionText: 'Xả súng cả bàn! Từng người lần lượt Né đòn...',
      };
    } else if (card.type === 'beer') {
      hp[playerId] = Math.min(state.maxHp[playerId], hp[playerId] + 1);
      text = `Hồi 1 máu (HP: ${hp[playerId]}).`;
    } else if (card.type === 'stagecoach') {
      hands[playerId] = [...hands[playerId], ...deck.splice(0, 2)];
      text = 'Rút thêm 2 lá.';
    } else if (card.type === 'panic' && targetId && hands[targetId].length > 0) {
      const tHand = [...hands[targetId]];
      const stolen = tHand.pop()!;
      hands[targetId] = tHand;
      hands[playerId] = [...hands[playerId], stolen];
      text = 'Cướp 1 lá từ đối thủ.';
    } else if (card.type === 'jail' && targetId) {
      return {
        ...state,
        hands,
        inJail: { ...state.inJail, [targetId]: true },
        lastActionText: 'Đã tống đối thủ vào Ngục!',
      };
    } else if (card.type === 'dynamite') {
      return {
        ...state,
        hands,
        dynamiteHolder: playerId,
        lastActionText: 'Đã đặt Thuốc nổ lên bàn!',
      };
    } else if (card.type === 'barrel') {
      return {
        ...state,
        hands,
        hasBarrel: { ...state.hasBarrel, [playerId]: true },
        lastActionText: 'Đã trang bị Thùng gỗ (Xin quẻ).',
      };
    } else if (card.type === 'scope') {
      return {
        ...state,
        hands,
        hasScope: { ...state.hasScope, [playerId]: true },
        lastActionText: 'Đã trang bị Ống nhòm (+1 tầm bắn).',
      };
    } else if (card.type === 'mustang') {
      return {
        ...state,
        hands,
        hasMustang: { ...state.hasMustang, [playerId]: true },
        lastActionText: 'Đã trang bị Ngựa (+1 khoảng cách né).',
      };
    } else if (card.type === 'gun_3') {
      return {
        ...state,
        hands,
        weaponRange: { ...state.weaponRange, [playerId]: 3 },
        lastActionText: 'Đã trang bị Súng tầm 3!',
      };
    }

    const nextState: LoanTrieuState = {
      ...state,
      hands,
      hp,
      deck,
      bangPlayedThisTurn: bangPlayed,
      seedStep: state.seedStep + 1,
      lastActionText: text,
    };
    const winners = checkWinners(nextState);
    return { ...nextState, winnerIds: winners };
  },

  onWindowTimeout(state: LoanTrieuState): LoanTrieuState {
    if (state.winnerIds.length > 0) return state;
    if (state.pendingDefense) {
      return this.applyMove(state, state.pendingDefense.targetId, { type: 'take_hit' });
    }
    if (state.pendingDiscardFor) {
      const card = state.hands[state.pendingDiscardFor]?.[0];
      if (card) return this.applyMove(state, state.pendingDiscardFor, { type: 'discard_card', cardId: card.id });
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    return this.applyMove(state, cur, { type: 'end_turn' });
  },

  getResult(state: LoanTrieuState) {
    if (state.winnerIds.length > 0) {
      return { finished: true, winnerIds: state.winnerIds, isDraw: false, reason: 'Phe chiến thắng hoàn thành mục tiêu' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: LoanTrieuState, botId: string, _level: BotLevel, rng: () => number): LoanTrieuMove | null {
    if (state.pendingDefense?.targetId === botId) {
      const miss = (state.hands[botId] ?? []).find((c) => c.type === 'missed');
      return miss ? { type: 'defend', cardId: miss.id } : { type: 'take_hit' };
    }
    if (state.pendingDiscardFor === botId) {
      const card = state.hands[botId]?.[0];
      return card ? { type: 'discard_card', cardId: card.id } : null;
    }

    const hand = state.hands[botId] ?? [];
    const aliveOthers = state.playerIds.filter((id) => id !== botId && (state.hp[id] ?? 0) > 0);
    const inRangeOthers = aliveOthers.filter((id) => seatDistance(state, botId, id) <= maxReach(state, botId));
    const myRole = state.roles[botId];
    const sheriffId = state.playerIds.find((id) => state.roles[id] === 'sheriff');

    const preferredTarget =
      myRole === 'outlaw' && sheriffId && inRangeOthers.includes(sheriffId)
        ? sheriffId
        : inRangeOthers.find((id) => id !== sheriffId) ?? inRangeOthers[0];

    const equip = hand.find((c) => c.type === 'gun_3' || c.type === 'barrel' || c.type === 'scope' || c.type === 'mustang');
    if (equip) return { type: 'play', cardId: equip.id };
    const stage = hand.find((c) => c.type === 'stagecoach');
    if (stage) return { type: 'play', cardId: stage.id };
    const beer = hand.find((c) => c.type === 'beer');
    if (beer && (state.hp[botId] ?? 0) < (state.maxHp[botId] ?? 4)) return { type: 'play', cardId: beer.id };
    const gatling = hand.find((c) => c.type === 'gatling');
    if (gatling) return { type: 'play', cardId: gatling.id };
    const bang = hand.find((c) => c.type === 'bang');
    if (bang && !state.bangPlayedThisTurn && preferredTarget && rng() < 0.8) {
      return { type: 'play', cardId: bang.id, targetId: preferredTarget };
    }
    return { type: 'end_turn' };
  },

  sanitizeStateForPlayer(state: LoanTrieuState, viewerId: string): LoanTrieuState {
    const safeRoles: Record<string, BangRole> = {};
    for (const id of state.playerIds) {
      const dead = (state.hp[id] ?? 0) <= 0;
      safeRoles[id] =
        id === viewerId || state.roles[id] === 'sheriff' || dead || state.winnerIds.length > 0
          ? state.roles[id]
          : ('outlaw' as BangRole);
    }
    return {
      ...state,
      deck: [],
      roles: safeRoles,
      hands: redactHands(state.hands, viewerId, (_c, i) => ({
        id: `h-${i}`,
        type: 'missed' as BangCardType,
        label: '?',
      })) as Record<string, BangCard[]>,
    };
  },
};

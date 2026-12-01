import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export type WerewolfRole =
  | 'villager'
  | 'werewolf'
  | 'alpha_wolf'
  | 'seer'
  | 'guard'
  | 'witch'
  | 'fool'
  | 'hunter'
  | 'cupid'
  | 'elder'
  | 'medium'
  | 'cursed'
  | 'mayor';

export interface MaSoiConfig extends Record<string, unknown> {
  includeFool: boolean;
}

export type MaSoiMove =
  | { type: 'night_action'; targetId: string | null; targetId2?: string | null; witchMode?: 'heal' | 'poison' | 'skip' }
  | { type: 'hunter_shot'; targetId: string | null }
  | { type: 'day_vote'; targetId: string | null };

export interface MaSoiState {
  playerIds: string[];
  roles: Record<string, WerewolfRole>;
  alive: Record<string, boolean>;
  phase: 'night' | 'hunter' | 'day_vote';
  dayNumber: number;
  nightPending: string[];
  nightActions: Record<string, { targetId: string | null; targetId2?: string | null; witchMode?: 'heal' | 'poison' | 'skip' }>;
  lastGuardTarget: string | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  elderShieldUsed: boolean;
  lovers: [string, string] | null;
  pendingHunterFor: string | null;
  hunterAfterPhase: 'day_vote' | 'night';
  seerResult: Record<string, string>;
  mediumResult: Record<string, string>;
  lastLynchedRole: string | null;
  votes: Record<string, string | null>;
  dayPending: string[];
  winnerIds: string[];
  winnerReason?: string;
  lastActionText: string;
  config: MaSoiConfig;
}

function buildRoles(count: number, includeFool: boolean, rng: () => number): WerewolfRole[] {
  const wolves = count >= 10 ? 3 : count >= 7 ? 2 : 1;
  const roles: WerewolfRole[] = [];
  for (let i = 0; i < wolves; i++) {
    roles.push(i === 0 && count >= 8 ? 'alpha_wolf' : 'werewolf');
  }
  roles.push('seer', 'guard');
  if (count >= 6) roles.push('witch');
  if (includeFool && count >= 6) roles.push('fool');
  if (count >= 7) roles.push('hunter');
  if (count >= 8) roles.push('cupid');
  if (count >= 9) roles.push('elder');
  if (count >= 10) roles.push('medium');
  if (count >= 11) roles.push('cursed');
  if (count >= 12) roles.push('mayor');
  while (roles.length < count) roles.push('villager');
  return shuffleWithRng(roles, rng);
}

function isWolf(r: WerewolfRole): boolean {
  return r === 'werewolf' || r === 'alpha_wolf';
}

function hasNightAction(role: WerewolfRole, dayNumber: number): boolean {
  if (role === 'guard' || isWolf(role) || role === 'seer' || role === 'witch') return true;
  if (role === 'cupid' && dayNumber === 1) return true;
  if (role === 'medium' && dayNumber > 1) return true;
  return false;
}

function buildNightPending(playerIds: string[], roles: Record<string, WerewolfRole>, alive: Record<string, boolean>, dayNumber: number): string[] {
  return playerIds.filter((id) => alive[id] && hasNightAction(roles[id], dayNumber));
}

function checkWin(playerIds: string[], roles: Record<string, WerewolfRole>, alive: Record<string, boolean>): { winners: string[]; reason?: string } {
  const living = playerIds.filter((id) => alive[id]);
  const wolves = living.filter((id) => isWolf(roles[id]));
  if (wolves.length === 0) {
    return {
      winners: playerIds.filter((id) => !isWolf(roles[id]) && roles[id] !== 'fool'),
      reason: 'Phe Dân làng đã tìm ra toàn bộ Ma Sói',
    };
  }
  if (wolves.length >= living.length - wolves.length) {
    return {
      winners: playerIds.filter((id) => isWolf(roles[id])),
      reason: 'Ma Sói áp đảo số lượng dân làng',
    };
  }
  return { winners: [] };
}

function killPlayerWithLover(
  id: string,
  alive: Record<string, boolean>,
  lovers: [string, string] | null,
): string[] {
  const dead: string[] = [];
  if (alive[id]) {
    alive[id] = false;
    dead.push(id);
    if (lovers && lovers.includes(id)) {
      const other = lovers[0] === id ? lovers[1] : lovers[0];
      if (alive[other]) {
        alive[other] = false;
        dead.push(other);
      }
    }
  }
  return dead;
}

function resolveNight(state: MaSoiState): MaSoiState {
  const alive = { ...state.alive };
  const roles = { ...state.roles };
  const seerResult = { ...state.seerResult };
  const mediumResult = { ...state.mediumResult };
  let lovers = state.lovers;
  let lastGuardTarget = state.lastGuardTarget;
  let witchHealUsed = state.witchHealUsed;
  let witchPoisonUsed = state.witchPoisonUsed;
  let elderShieldUsed = state.elderShieldUsed;

  // 1. Cupid (Night 1)
  for (const [pid, act] of Object.entries(state.nightActions)) {
    if (roles[pid] === 'cupid' && act.targetId && act.targetId2 && act.targetId !== act.targetId2) {
      lovers = [act.targetId, act.targetId2];
    }
  }

  // 2. Guard
  let guarded: string | null = null;
  for (const [pid, act] of Object.entries(state.nightActions)) {
    if (roles[pid] === 'guard' && act.targetId && act.targetId !== lastGuardTarget) {
      guarded = act.targetId;
      lastGuardTarget = act.targetId;
    }
  }

  // 3. Wolves vote
  const wolfVotes: Record<string, number> = {};
  for (const [pid, act] of Object.entries(state.nightActions)) {
    if (isWolf(roles[pid]) && act.targetId) {
      wolfVotes[act.targetId] = (wolfVotes[act.targetId] ?? 0) + 1;
    }
  }
  let wolfTarget: string | null =
    Object.entries(wolfVotes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // 4. Seer & Medium
  for (const [pid, act] of Object.entries(state.nightActions)) {
    if (roles[pid] === 'seer' && act.targetId) {
      seerResult[pid] = `${act.targetId}:${isWolf(roles[act.targetId]) ? 'SÓI' : 'NGƯỜI'}`;
    }
    if (roles[pid] === 'medium' && state.lastLynchedRole) {
      mediumResult[pid] = state.lastLynchedRole;
    }
  }

  // 5. Witch
  let poisonTarget: string | null = null;
  for (const [pid, act] of Object.entries(state.nightActions)) {
    if (roles[pid] === 'witch') {
      if (act.witchMode === 'heal' && !witchHealUsed) {
        witchHealUsed = true;
        wolfTarget = null;
      } else if (act.witchMode === 'poison' && !witchPoisonUsed && act.targetId) {
        witchPoisonUsed = true;
        poisonTarget = act.targetId;
      }
    }
  }

  const killedIds: string[] = [];
  if (wolfTarget && wolfTarget !== guarded) {
    if (roles[wolfTarget] === 'cursed') {
      roles[wolfTarget] = 'werewolf';
    } else if (roles[wolfTarget] === 'elder' && !elderShieldUsed) {
      elderShieldUsed = true;
    } else {
      killedIds.push(...killPlayerWithLover(wolfTarget, alive, lovers));
    }
  }
  if (poisonTarget) {
    killedIds.push(...killPlayerWithLover(poisonTarget, alive, lovers));
  }

  const deadHunter = killedIds.find((id) => roles[id] === 'hunter') ?? null;
  const win = checkWin(state.playerIds, roles, alive);
  const livingIds = state.playerIds.filter((id) => alive[id]);

  const dawnText =
    killedIds.length === 0
      ? 'Trời sáng! Đêm qua bình yên, không ai bị hại.'
      : `Trời sáng! Đêm qua có ${killedIds.length} người đã ngã xuống!`;

  if (deadHunter && win.winners.length === 0) {
    return {
      ...state,
      roles,
      alive,
      lovers,
      lastGuardTarget,
      witchHealUsed,
      witchPoisonUsed,
      elderShieldUsed,
      seerResult,
      mediumResult,
      nightPending: [],
      nightActions: {},
      phase: 'hunter',
      pendingHunterFor: deadHunter,
      hunterAfterPhase: 'day_vote',
      lastActionText: `${dawnText} Thợ Săn đang chọn người kéo theo!`,
    };
  }

  return {
    ...state,
    roles,
    alive,
    lovers,
    lastGuardTarget,
    witchHealUsed,
    witchPoisonUsed,
    elderShieldUsed,
    seerResult,
    mediumResult,
    nightPending: [],
    nightActions: {},
    phase: 'day_vote',
    dayPending: livingIds,
    votes: {},
    winnerIds: win.winners,
    winnerReason: win.reason,
    lastActionText: win.winners.length > 0 ? win.reason! : `${dawnText} Thảo luận và bỏ phiếu treo cổ!`,
  };
}

export const maSoiPlugin: GamePlugin<MaSoiState, MaSoiMove, MaSoiConfig> = {
  id: 'ma-soi',
  slug: 'ma-soi',
  name: 'Ma Sói',
  shortDescription: 'Suy luận ban ngày, hành động ban đêm với đầy đủ 13 vai trò Ma Sói.',
  category: 'board',
  primitiveGroup: 'party-deduction',
  minPlayers: 5,
  maxPlayers: 14,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 30,
  clockMode: 'phase-window',
  defaultConfig: { includeFool: true },
  configSchema: [
    { key: 'includeFool', label: 'Thêm vai Thằng Khờ', type: 'boolean', description: 'Thắng một mình nếu bị dân làng treo cổ.' },
  ],

  createInitialState(players: PlayerSlot[], config: MaSoiConfig, seed: number): MaSoiState {
    const rng = createRng(seed);
    const assigned = buildRoles(players.length, config.includeFool !== false, rng);
    const roles: Record<string, WerewolfRole> = {};
    const alive: Record<string, boolean> = {};
    players.forEach((p, i) => {
      roles[p.id] = assigned[i];
      alive[p.id] = true;
    });
    const pIds = players.map((p) => p.id);

    return {
      playerIds: pIds,
      roles,
      alive,
      phase: 'night',
      dayNumber: 1,
      nightPending: buildNightPending(pIds, roles, alive, 1),
      nightActions: {},
      lastGuardTarget: null,
      witchHealUsed: false,
      witchPoisonUsed: false,
      elderShieldUsed: false,
      lovers: null,
      pendingHunterFor: null,
      hunterAfterPhase: 'day_vote',
      seerResult: {},
      mediumResult: {},
      lastLynchedRole: null,
      votes: {},
      dayPending: [],
      winnerIds: [],
      lastActionText: 'Đêm đầu tiên buông xuống... Các vai đặc biệt hành động.',
      config: { includeFool: config.includeFool !== false },
    };
  },

  getActiveWindow(state: MaSoiState): ActiveWindow | null {
    if (state.winnerIds.length > 0) return null;
    if (state.phase === 'night') {
      return {
        windowId: `night-${state.dayNumber}`,
        kind: 'simultaneous',
        eligibleActorIds: state.nightPending,
        publicActiveActorIds: [], // Never leak night roles!
        durationMs: 30_000,
        resetTimerOnMove: false,
      };
    }
    if (state.phase === 'hunter' && state.pendingHunterFor) {
      return {
        windowId: `hunter-${state.dayNumber}-${state.pendingHunterFor}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingHunterFor],
        publicActiveActorIds: [state.pendingHunterFor],
        durationMs: 15_000,
      };
    }
    return {
      windowId: `day-${state.dayNumber}`,
      kind: 'simultaneous',
      eligibleActorIds: state.dayPending,
      publicActiveActorIds: state.dayPending,
      durationMs: 30_000,
      resetTimerOnMove: false,
    };
  },

  getCurrentPlayerId(state: MaSoiState): string | null {
    if (state.winnerIds.length > 0) return null;
    if (state.phase === 'hunter') return state.pendingHunterFor;
    if (state.phase === 'night') return state.nightPending[0] ?? null;
    return state.dayPending[0] ?? null;
  },

  validateMove(state: MaSoiState, playerId: string, move: MaSoiMove) {
    if (state.winnerIds.length > 0) return { valid: false, reason: 'Ván chơi đã kết thúc.' };
    if (state.phase === 'hunter') {
      return playerId === state.pendingHunterFor && move.type === 'hunter_shot'
        ? { valid: true }
        : { valid: false, reason: 'Đang chờ Thợ Săn bắn phát cuối.' };
    }
    if (state.phase === 'night') {
      if (move.type !== 'night_action') return { valid: false, reason: 'Đang là ban đêm.' };
      if (!state.nightPending.includes(playerId)) return { valid: false, reason: 'Bạn đã hành động xong hoặc không có chức năng đêm.' };
      if (state.roles[playerId] === 'guard' && move.targetId && move.targetId === state.lastGuardTarget) {
        return { valid: false, reason: 'Bảo vệ không được bảo vệ cùng 1 người 2 đêm liên tiếp.' };
      }
      return { valid: true };
    }
    if (state.phase === 'day_vote') {
      if (move.type !== 'day_vote') return { valid: false, reason: 'Đang bỏ phiếu ban ngày.' };
      if (!state.dayPending.includes(playerId)) return { valid: false, reason: 'Bạn đã bỏ phiếu rồi.' };
      return { valid: true };
    }
    return { valid: false, reason: 'Trạng thái không hợp lệ.' };
  },

  applyMove(state: MaSoiState, playerId: string, move: MaSoiMove): MaSoiState {
    const alive = { ...state.alive };

    if (state.phase === 'hunter' && move.type === 'hunter_shot') {
      if (move.targetId && alive[move.targetId]) {
        killPlayerWithLover(move.targetId, alive, state.lovers);
      }
      const win = checkWin(state.playerIds, state.roles, alive);
      const livingIds = state.playerIds.filter((id) => alive[id]);
      if (win.winners.length > 0) {
        return { ...state, alive, pendingHunterFor: null, winnerIds: win.winners, winnerReason: win.reason, lastActionText: win.reason! };
      }
      if (state.hunterAfterPhase === 'day_vote') {
        return {
          ...state,
          alive,
          pendingHunterFor: null,
          phase: 'day_vote',
          dayPending: livingIds,
          votes: {},
          lastActionText: 'Thợ Săn đã nổ súng! Bắt đầu bỏ phiếu ban ngày.',
        };
      }
      const nextDay = state.dayNumber + 1;
      return {
        ...state,
        alive,
        pendingHunterFor: null,
        phase: 'night',
        dayNumber: nextDay,
        nightPending: buildNightPending(state.playerIds, state.roles, alive, nextDay),
        nightActions: {},
        lastActionText: `Thợ Săn đã nổ súng! Màn đêm ngày ${nextDay} bắt đầu...`,
      };
    }

    if (state.phase === 'night' && move.type === 'night_action') {
      const nightActions = {
        ...state.nightActions,
        [playerId]: { targetId: move.targetId, targetId2: move.targetId2, witchMode: move.witchMode },
      };
      const remPending = state.nightPending.filter((id) => id !== playerId);
      const nextState: MaSoiState = { ...state, nightActions, nightPending: remPending };
      return remPending.length === 0 ? resolveNight(nextState) : nextState;
    }

    if (state.phase === 'day_vote' && move.type === 'day_vote') {
      const votes = { ...state.votes, [playerId]: move.targetId };
      const remDay = state.dayPending.filter((id) => id !== playerId);
      if (remDay.length > 0) {
        return { ...state, votes, dayPending: remDay };
      }

      const counts: Record<string, number> = {};
      for (const [voterId, target] of Object.entries(votes)) {
        if (target) {
          const weight = state.roles[voterId] === 'mayor' ? 2 : 1;
          counts[target] = (counts[target] ?? 0) + weight;
        }
      }
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const isTie = sorted.length >= 2 && sorted[0][1] === sorted[1][1];
      let text = isTie ? 'Hòa phiếu — không ai bị treo cổ hôm nay!' : 'Không ai bị treo cổ hôm nay.';
      let lastLynchedRole = state.lastLynchedRole;
      let deadHunter: string | null = null;

      if (sorted.length > 0 && !isTie) {
        const lynchedId = sorted[0][0];
        lastLynchedRole = state.roles[lynchedId];
        const killed = killPlayerWithLover(lynchedId, alive, state.lovers);
        if (state.roles[lynchedId] === 'fool') {
          return {
            ...state,
            alive,
            votes: {},
            dayPending: [],
            winnerIds: [lynchedId],
            winnerReason: 'Thằng khờ thắng một mình vì bị dân làng trục xuất!',
            lastActionText: 'Thằng khờ đã bị treo cổ và thắng ngay lập tức!',
          };
        }
        deadHunter = killed.find((id) => state.roles[id] === 'hunter') ?? null;
        text = `Dân làng đã trục xuất ${killed.length} người!`;
      }

      const win = checkWin(state.playerIds, state.roles, alive);
      if (deadHunter && win.winners.length === 0) {
        return {
          ...state,
          alive,
          lastLynchedRole,
          votes: {},
          dayPending: [],
          phase: 'hunter',
          pendingHunterFor: deadHunter,
          hunterAfterPhase: 'night',
          lastActionText: `${text} Thợ Săn đang chọn người kéo theo!`,
        };
      }

      const nextDay = state.dayNumber + 1;
      const nextNightPending = win.winners.length > 0 ? [] : buildNightPending(state.playerIds, state.roles, alive, nextDay);

      return {
        ...state,
        alive,
        lastLynchedRole,
        votes: {},
        dayPending: [],
        phase: 'night',
        dayNumber: nextDay,
        nightPending: nextNightPending,
        nightActions: {},
        winnerIds: win.winners,
        winnerReason: win.reason,
        lastActionText: win.winners.length > 0 ? win.reason! : `${text} Màn đêm ngày ${nextDay} bắt đầu...`,
      };
    }

    return state;
  },

  onWindowTimeout(state: MaSoiState): MaSoiState {
    if (state.winnerIds.length > 0) return state;
    if (state.phase === 'hunter' && state.pendingHunterFor) {
      return this.applyMove(state, state.pendingHunterFor, { type: 'hunter_shot', targetId: null });
    }
    if (state.phase === 'night') {
      return resolveNight(state);
    }
    if (state.phase === 'day_vote' && state.dayPending.length > 0) {
      let cur = state;
      for (const pid of state.dayPending) {
        cur = this.applyMove(cur, pid, { type: 'day_vote', targetId: null });
      }
      return cur;
    }
    return state;
  },

  getResult(state: MaSoiState) {
    if (state.winnerIds.length > 0) {
      return { finished: true, winnerIds: state.winnerIds, isDraw: false, reason: state.winnerReason };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: MaSoiState, botId: string, _level: BotLevel, rng: () => number): MaSoiMove | null {
    const livingOthers = state.playerIds.filter((id) => id !== botId && state.alive[id]);
    if (state.phase === 'hunter') {
      return { type: 'hunter_shot', targetId: livingOthers[Math.floor(rng() * livingOthers.length)] ?? null };
    }
    if (state.phase === 'night') {
      const role = state.roles[botId];
      if (isWolf(role)) {
        const nonWolves = livingOthers.filter((id) => !isWolf(state.roles[id]));
        return { type: 'night_action', targetId: nonWolves[Math.floor(rng() * nonWolves.length)] ?? livingOthers[0] };
      }
      if (role === 'guard') {
        const choices = livingOthers.filter((id) => id !== state.lastGuardTarget);
        return { type: 'night_action', targetId: choices[Math.floor(rng() * choices.length)] ?? null };
      }
      if (role === 'cupid' && livingOthers.length >= 2) {
        return { type: 'night_action', targetId: livingOthers[0], targetId2: livingOthers[1] };
      }
      if (role === 'witch') {
        return { type: 'night_action', targetId: null, witchMode: 'skip' };
      }
      return { type: 'night_action', targetId: livingOthers[Math.floor(rng() * livingOthers.length)] ?? null };
    }
    return { type: 'day_vote', targetId: livingOthers[Math.floor(rng() * livingOthers.length)] ?? null };
  },

  sanitizeStateForPlayer(state: MaSoiState, viewerId: string): MaSoiState {
    if (state.winnerIds.length > 0) return state;
    const safeRoles: Record<string, WerewolfRole> = { [viewerId]: state.roles[viewerId] };
    if (isWolf(state.roles[viewerId])) {
      for (const id of state.playerIds) {
        if (isWolf(state.roles[id])) safeRoles[id] = state.roles[id];
      }
    }
    return {
      ...state,
      roles: safeRoles,
      nightPending: state.nightPending.includes(viewerId) ? [viewerId] : [],
      nightActions: {},
      seerResult: viewerId in state.seerResult ? { [viewerId]: state.seerResult[viewerId] } : {},
      mediumResult: viewerId in state.mediumResult ? { [viewerId]: state.mediumResult[viewerId] } : {},
    };
  },
};

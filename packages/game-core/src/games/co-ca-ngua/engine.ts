import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng } from '../../prng.js';
import { rollDice } from '../../primitives/diceBoard.js';
import type { GamePlugin } from '../../types.js';

export interface CoCaNguaConfig extends Record<string, unknown> {
  horsesPerPlayer: number;
  ruleVariant: 'classic' | 'relaxed';
}

export type CoCaNguaMove =
  | { type: 'roll' }
  | { type: 'move'; horseIndex: number }
  | { type: 'pass' };

export interface HorsePiece {
  /** -1 = stable, 0..55 = perimeter track, 56..61 = home steps 1..6 */
  progress: number;
}

export interface CoCaNguaState {
  playerIds: string[];
  horses: Record<string, HorsePiece[]>;
  currentTurnIndex: number;
  phase: 'roll' | 'move';
  lastDice: number | null;
  extraRollsUsed: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: CoCaNguaConfig;
}

const TRACK_LENGTH = 56;
const HOME_TARGET = 61; // step 6 (indices 56..61 correspond to steps 1..6)

function getStartOffset(seatIndex: number): number {
  return (seatIndex * 14) % TRACK_LENGTH;
}

function toBoardCell(seatIndex: number, progress: number): number | null {
  if (progress < 0 || progress >= TRACK_LENGTH) return null;
  return (getStartOffset(seatIndex) + progress) % TRACK_LENGTH;
}

function isClassicHomeWin(horses: HorsePiece[]): boolean {
  // Traditional: 4 horses stand on steps 3, 4, 5, 6 (progress 58, 59, 60, 61)
  if (horses.length === 2) {
    return horses.every((h) => h.progress >= 60);
  }
  const set = new Set(horses.map((h) => h.progress));
  return set.has(58) && set.has(59) && set.has(60) && set.has(61);
}

function hasAnyHorseOnCell(state: CoCaNguaState, cell: number): boolean {
  return state.playerIds.some((pid, sIdx) =>
    (state.horses[pid] ?? []).some((h) => toBoardCell(sIdx, h.progress) === cell),
  );
}

function getMovableHorseIndices(state: CoCaNguaState, playerId: string, dice: number): number[] {
  const seatIndex = state.playerIds.indexOf(playerId);
  const myHorses = state.horses[playerId] ?? [];
  const isClassic = state.config.ruleVariant === 'classic';
  const movable: number[] = [];

  myHorses.forEach((h, idx) => {
    if (isClassic) {
      // Deploy on 1 or 6
      if (h.progress === -1) {
        if (dice === 1 || dice === 6) {
          const startCell = toBoardCell(seatIndex, 0)!;
          if (!myHorses.some((o, oi) => oi !== idx && toBoardCell(seatIndex, o.progress) === startCell)) {
            movable.push(idx);
          }
        }
        return;
      }
      // Inside home column: must climb 1 step at a time if exact or matching step
      if (h.progress >= 56) {
        const targetStep = 55 + dice; // dice 1..6 -> 56..61
        if (targetStep === h.progress + 1 && !myHorses.some((o, oi) => oi !== idx && o.progress === targetStep)) {
          movable.push(idx);
        }
        return;
      }
      // On perimeter: cannot jump ANY horse, must stop exact at gate (55) before entering home
      const nextProg = h.progress + dice;
      if (h.progress < 55 && nextProg > 55) return;
      if (h.progress === 55) {
        const targetHome = 55 + dice;
        if (!myHorses.some((o, oi) => oi !== idx && o.progress === targetHome)) movable.push(idx);
        return;
      }
      // Check path clearance for classic
      let blocked = false;
      for (let s = 1; s < dice; s++) {
        const midCell = toBoardCell(seatIndex, h.progress + s);
        if (midCell !== null && hasAnyHorseOnCell(state, midCell)) {
          blocked = true;
          break;
        }
      }
      if (!blocked && !myHorses.some((o, oi) => oi !== idx && o.progress === nextProg)) {
        movable.push(idx);
      }
      return;
    }

    // Relaxed mode: jump horses freely, overshoot counts as home finish
    if (h.progress === HOME_TARGET) return;
    if (h.progress === -1) {
      if (dice === 1 || dice === 6) {
        const startCell = toBoardCell(seatIndex, 0)!;
        if (!myHorses.some((o, oi) => oi !== idx && toBoardCell(seatIndex, o.progress) === startCell)) {
          movable.push(idx);
        }
      }
      return;
    }
    const nextProg = Math.min(HOME_TARGET, h.progress + dice);
    if (nextProg === HOME_TARGET || !myHorses.some((o, oi) => oi !== idx && o.progress === nextProg)) {
      movable.push(idx);
    }
  });

  return movable;
}

export const coCaNguaPlugin: GamePlugin<CoCaNguaState, CoCaNguaMove, CoCaNguaConfig> = {
  id: 'co-ca-ngua',
  slug: 'co-ca-ngua',
  name: 'Cờ Cá Ngựa',
  shortDescription: 'Tung xúc xắc đưa ngựa về chuồng; chọn luật Truyền thống hoặc Nới lỏng.',
  category: 'board',
  primitiveGroup: 'dice-board',
  minPlayers: 2,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 25,
  defaultConfig: {
    horsesPerPlayer: 4,
    ruleVariant: 'relaxed',
  },
  configSchema: [
    {
      key: 'ruleVariant',
      label: 'Luật chơi',
      type: 'select',
      options: [
        { value: 'relaxed', label: 'Nới lỏng (nhảy ngựa, đá thêm lượt)' },
        { value: 'classic', label: 'Truyền thống (cấm nhảy, đúng cửa)' },
      ],
    },
    {
      key: 'horsesPerPlayer',
      label: 'Số ngựa mỗi người',
      type: 'select',
      options: [
        { value: 2, label: '2 ngựa (Nhanh)' },
        { value: 4, label: '4 ngựa (Chuẩn)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: CoCaNguaConfig, seed: number): CoCaNguaState {
    const count = config.horsesPerPlayer === 2 ? 2 : 4;
    const variant = config.ruleVariant === 'classic' ? 'classic' : 'relaxed';
    const horses: Record<string, HorsePiece[]> = {};
    for (const p of players) {
      horses[p.id] = Array.from({ length: count }, () => ({ progress: -1 }));
    }
    return {
      playerIds: players.map((p) => p.id),
      horses,
      currentTurnIndex: 0,
      phase: 'roll',
      lastDice: null,
      extraRollsUsed: 0,
      winnerId: null,
      lastActionText: 'Tung xúc xắc để xuất phát (cần 1 hoặc 6).',
      seedStep: seed + 1,
      config: { horsesPerPlayer: count, ruleVariant: variant },
    };
  },

  getCurrentPlayerId(state: CoCaNguaState): string | null {
    if (state.winnerId) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: CoCaNguaState, playerId: string, move: CoCaNguaMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (move.type === 'roll') return state.phase === 'roll' ? { valid: true } : { valid: false, reason: 'Chọn ngựa để đi.' };
    if (state.phase !== 'move' || state.lastDice === null) return { valid: false, reason: 'Tung xúc xắc trước.' };
    const movable = getMovableHorseIndices(state, playerId, state.lastDice);
    if (move.type === 'pass') return movable.length === 0 ? { valid: true } : { valid: false, reason: 'Vẫn còn nước đi.' };
    return movable.includes(move.horseIndex) ? { valid: true } : { valid: false, reason: 'Ngựa này không đi được.' };
  },

  applyMove(state: CoCaNguaState, playerId: string, move: CoCaNguaMove): CoCaNguaState {
    const rng = createRng(state.seedStep);
    const total = state.playerIds.length;

    if (move.type === 'roll') {
      const [dice] = rollDice(rng, 1, 6);
      const movable = getMovableHorseIndices(state, playerId, dice);
      if (movable.length === 0) {
        const canExtra = dice === 6 && state.extraRollsUsed < 2;
        return {
          ...state,
          lastDice: dice,
          phase: 'roll',
          extraRollsUsed: canExtra ? state.extraRollsUsed + 1 : 0,
          currentTurnIndex: canExtra ? state.currentTurnIndex : (state.currentTurnIndex + 1) % total,
          lastActionText: `Tung được ${dice} — không có ngựa đi.${canExtra ? ' Thêm lượt!' : ''}`,
          seedStep: state.seedStep + 1,
        };
      }
      return {
        ...state,
        lastDice: dice,
        phase: 'move',
        lastActionText: `Tung được ${dice}. Chọn ngựa để đi.`,
        seedStep: state.seedStep + 1,
      };
    }

    if (move.type === 'pass') {
      return {
        ...state,
        phase: 'roll',
        extraRollsUsed: 0,
        currentTurnIndex: (state.currentTurnIndex + 1) % total,
        lastActionText: 'Qua lượt.',
      };
    }

    const dice = state.lastDice ?? 1;
    const seatIndex = state.playerIds.indexOf(playerId);
    const nextHorses: Record<string, HorsePiece[]> = {};
    for (const [id, list] of Object.entries(state.horses)) nextHorses[id] = list.map((h) => ({ ...h }));

    const piece = nextHorses[playerId][move.horseIndex];
    if (piece.progress === -1) {
      piece.progress = 0;
    } else if (state.config.ruleVariant === 'classic' && piece.progress === 55) {
      piece.progress = 55 + dice;
    } else if (state.config.ruleVariant === 'classic' && piece.progress >= 56) {
      piece.progress = 55 + dice;
    } else {
      piece.progress = Math.min(HOME_TARGET, piece.progress + dice);
    }

    let captured = false;
    const landedCell = toBoardCell(seatIndex, piece.progress);
    if (landedCell !== null) {
      state.playerIds.forEach((otherId, otherSeat) => {
        if (otherId === playerId) return;
        nextHorses[otherId].forEach((oppHorse) => {
          if (toBoardCell(otherSeat, oppHorse.progress) === landedCell) {
            oppHorse.progress = -1;
            captured = true;
          }
        });
      });
    }

    const won =
      state.config.ruleVariant === 'classic'
        ? isClassicHomeWin(nextHorses[playerId])
        : nextHorses[playerId].every((h) => h.progress === HOME_TARGET);

    const bonusRoll =
      !won &&
      state.extraRollsUsed < 2 &&
      (dice === 6 || (state.config.ruleVariant === 'relaxed' && captured));

    return {
      ...state,
      horses: nextHorses,
      phase: 'roll',
      extraRollsUsed: bonusRoll ? state.extraRollsUsed + 1 : 0,
      winnerId: won ? playerId : null,
      currentTurnIndex: won || bonusRoll ? state.currentTurnIndex : (state.currentTurnIndex + 1) % total,
      lastActionText: `${captured ? 'ĐÁ NGỰA ĐỐI THỦ! ' : ''}${bonusRoll ? 'Được tung thêm!' : 'Xong lượt.'}`,
      seedStep: state.seedStep + 1,
    };
  },

  getResult(state: CoCaNguaState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Đưa toàn bộ ngựa về đích' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: CoCaNguaState, botId: string, level: BotLevel, rng: () => number): CoCaNguaMove | null {
    if (state.phase === 'roll') return { type: 'roll' };
    const dice = state.lastDice ?? 1;
    const movable = getMovableHorseIndices(state, botId, dice);
    if (movable.length === 0) return { type: 'pass' };
    if (level === 'easy') return { type: 'move', horseIndex: movable[Math.floor(rng() * movable.length)] };

    const myHorses = state.horses[botId];
    let bestIdx = movable[0];
    let bestScore = -999;
    for (const idx of movable) {
      const prog = myHorses[idx].progress;
      const score = prog === -1 ? 45 : prog + dice;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    return { type: 'move', horseIndex: bestIdx };
  },
};

import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import type { GamePlugin } from '../../types.js';

export interface OAnQuanConfig extends Record<string, unknown> {
  stonesPerPit: number;
  quanValue: number;
  allowCaptureSmallQuan: boolean;
}

export interface OAnQuanMove {
  /** Player 0 owns pits 1..5, Player 1 owns pits 7..11. Pits 0 & 6 are Quan. */
  pitIndex: number;
  direction: 1 | -1;
}

export interface OAnQuanState {
  playerIds: string[];
  /** Circular 12 pits: 0=QuanLeft, 1..5=P0 bottom, 6=QuanRight, 7..11=P1 top (stones in Quan = small stones only; Quan piece tracked in hasQuan) */
  pits: number[];
  hasQuan: Record<number, boolean>;
  debts: Record<string, number>;
  scores: Record<string, number>;
  currentTurnIndex: number;
  winnerId: string | null;
  isDraw: boolean;
  lastActionText: string;
  config: OAnQuanConfig;
}

function ownedRange(seatIndex: number): number[] {
  return seatIndex === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
}

function stepIndex(idx: number, dir: 1 | -1): number {
  return (idx + dir + 12) % 12;
}

function isPitEmpty(pits: number[], hasQuan: Record<number, boolean>, idx: number): boolean {
  if (idx === 0 || idx === 6) {
    return !hasQuan[idx] && pits[idx] === 0;
  }
  return pits[idx] === 0;
}

function simulateMove(
  pitsIn: number[],
  hasQuanIn: Record<number, boolean>,
  debtsIn: Record<string, number>,
  scoresIn: Record<string, number>,
  playerIds: string[],
  turnIdx: number,
  move: OAnQuanMove,
  config: OAnQuanConfig,
) {
  const pits = [...pitsIn];
  const hasQuan = { ...hasQuanIn };
  const debts = { ...debtsIn };
  const scores = { ...scoresIn };
  const playerId = playerIds[turnIdx];
  const quanVal = config.quanValue === 5 ? 5 : 10;

  let hand = pits[move.pitIndex];
  pits[move.pitIndex] = 0;
  let pos = move.pitIndex;
  let captured = 0;

  for (let guard = 0; guard < 120; guard++) {
    while (hand > 0) {
      pos = stepIndex(pos, move.direction);
      pits[pos] += 1;
      hand--;
    }

    const nextPos = stepIndex(pos, move.direction);
    // Stop if next pit is Quan (cannot pick up Quan to keep sowing)
    if (nextPos === 0 || nextPos === 6) break;

    if (pits[nextPos] > 0) {
      hand = pits[nextPos];
      pits[nextPos] = 0;
      pos = nextPos;
      continue;
    }

    // Next pit is empty -> try capturing alternating empty + occupied pits
    let probe = nextPos;
    while (isPitEmpty(pits, hasQuan, probe)) {
      const target = stepIndex(probe, move.direction);
      if (target === 0 || target === 6) {
        const totalInQuan = (hasQuan[target] ? quanVal : 0) + pits[target];
        const smallStones = pits[target];
        const canEatQuan = config.allowCaptureSmallQuan || !hasQuan[target] || smallStones >= 5;
        if (totalInQuan > 0 && canEatQuan) {
          captured += totalInQuan;
          pits[target] = 0;
          hasQuan[target] = false;
          probe = stepIndex(target, move.direction);
        } else {
          break;
        }
      } else if (pits[target] > 0) {
        captured += pits[target];
        pits[target] = 0;
        probe = stepIndex(target, move.direction);
      } else {
        break;
      }
    }
    break;
  }

  scores[playerId] = (scores[playerId] ?? 0) + captured;

  const bothQuanEmpty = isPitEmpty(pits, hasQuan, 0) && isPitEmpty(pits, hasQuan, 6);
  if (bothQuanEmpty) {
    for (const p of ownedRange(0)) {
      scores[playerIds[0]] += pits[p];
      pits[p] = 0;
    }
    for (const p of ownedRange(1)) {
      scores[playerIds[1]] += pits[p];
      pits[p] = 0;
    }
    // Settle debts at end of game
    for (const id of playerIds) {
      if ((debts[id] ?? 0) > 0) {
        scores[id] -= debts[id];
        debts[id] = 0;
      }
    }
  } else {
    const nextTurn = (turnIdx + 1) % 2;
    const nextOwned = ownedRange(nextTurn);
    if (nextOwned.every((p) => pits[p] === 0)) {
      const nextPlayerId = playerIds[nextTurn];
      if ((scores[nextPlayerId] ?? 0) >= 5) {
        scores[nextPlayerId] -= 5;
      } else {
        const shortfall = 5 - Math.max(0, scores[nextPlayerId] ?? 0);
        scores[nextPlayerId] = Math.max(0, (scores[nextPlayerId] ?? 0) - 5);
        debts[nextPlayerId] = (debts[nextPlayerId] ?? 0) + shortfall;
      }
      for (const p of nextOwned) pits[p] = 1;
    }
  }

  return { pits, hasQuan, debts, scores, captured };
}

export const oAnQuanPlugin: GamePlugin<OAnQuanState, OAnQuanMove, OAnQuanConfig> = {
  id: 'o-an-quan',
  slug: 'o-an-quan',
  name: 'Ô Ăn Quan',
  shortDescription: 'Trò chơi dân gian rải sỏi ăn quan, tính toán từng bước đi.',
  category: 'other',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 2,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 30,
  defaultConfig: { stonesPerPit: 5, quanValue: 10, allowCaptureSmallQuan: false },
  configSchema: [
    {
      key: 'stonesPerPit',
      label: 'Số quân mỗi ô dân',
      type: 'select',
      options: [
        { value: 5, label: '5 quân (Chuẩn)' },
        { value: 4, label: '4 quân (Nhanh)' },
      ],
    },
    {
      key: 'quanValue',
      label: 'Giá trị 1 Quan',
      type: 'select',
      options: [
        { value: 10, label: '10 điểm (Chuẩn)' },
        { value: 5, label: '5 điểm' },
      ],
    },
    {
      key: 'allowCaptureSmallQuan',
      label: 'Cho phép ăn Quan non (<5 dân)',
      type: 'boolean',
    },
  ],

  createInitialState(players: PlayerSlot[], config: OAnQuanConfig): OAnQuanState {
    const s = config.stonesPerPit === 4 ? 4 : 5;
    const quanValue = config.quanValue === 5 ? 5 : 10;
    const allowCaptureSmallQuan = Boolean(config.allowCaptureSmallQuan);
    const pIds = players.slice(0, 2).map((p) => p.id);
    return {
      playerIds: pIds,
      pits: [0, s, s, s, s, s, 0, s, s, s, s, s],
      hasQuan: { 0: true, 6: true },
      debts: { [pIds[0]]: 0, [pIds[1]]: 0 },
      scores: { [pIds[0]]: 0, [pIds[1]]: 0 },
      currentTurnIndex: 0,
      winnerId: null,
      isDraw: false,
      lastActionText: 'Chọn một ô dân bên mình và hướng rải sỏi.',
      config: { stonesPerPit: s, quanValue, allowCaptureSmallQuan },
    };
  },

  getCurrentPlayerId(state: OAnQuanState): string | null {
    if (state.winnerId || state.isDraw) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: OAnQuanState, playerId: string, move: OAnQuanMove) {
    if (state.winnerId || state.isDraw) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) {
      return { valid: false, reason: 'Chưa tới lượt bạn.' };
    }
    const validPits = ownedRange(state.currentTurnIndex);
    if (!validPits.includes(move.pitIndex)) {
      return { valid: false, reason: 'Chỉ được bốc quân ở ô dân bên bạn.' };
    }
    if (state.pits[move.pitIndex] <= 0) {
      return { valid: false, reason: 'Ô này không có quân.' };
    }
    return { valid: true };
  },

  applyMove(state: OAnQuanState, _playerId: string, move: OAnQuanMove): OAnQuanState {
    const { pits, hasQuan, debts, scores, captured } = simulateMove(
      state.pits,
      state.hasQuan,
      state.debts,
      state.scores,
      state.playerIds,
      state.currentTurnIndex,
      move,
      state.config,
    );

    const finished = isPitEmpty(pits, hasQuan, 0) && isPitEmpty(pits, hasQuan, 6);
    let winnerId: string | null = null;
    let isDraw = false;
    if (finished) {
      const [p0, p1] = state.playerIds;
      if (scores[p0] > scores[p1]) winnerId = p0;
      else if (scores[p1] > scores[p0]) winnerId = p1;
      else isDraw = true;
    }

    return {
      ...state,
      pits,
      hasQuan,
      debts,
      scores,
      winnerId,
      isDraw,
      currentTurnIndex: finished ? state.currentTurnIndex : (state.currentTurnIndex + 1) % 2,
      lastActionText: captured > 0 ? `Ăn được ${captured} điểm!` : 'Đã rải quân xong.',
    };
  },

  getResult(state: OAnQuanState) {
    if (state.winnerId) {
      return {
        finished: true,
        winnerIds: [state.winnerId],
        isDraw: false,
        scores: state.scores,
        reason: 'Hết cả 2 ô quan',
      };
    }
    if (state.isDraw) {
      return { finished: true, winnerIds: [], isDraw: true, scores: state.scores, reason: 'Hòa điểm' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: OAnQuanState, botId: string, level: BotLevel, rng: () => number): OAnQuanMove | null {
    const seat = state.playerIds.indexOf(botId);
    const pits = ownedRange(seat).filter((p) => state.pits[p] > 0);
    if (pits.length === 0) return null;

    const moves: OAnQuanMove[] = [];
    for (const pitIndex of pits) {
      moves.push({ pitIndex, direction: 1 });
      moves.push({ pitIndex, direction: -1 });
    }
    if (level === 'easy') return moves[Math.floor(rng() * moves.length)];

    let bestMove = moves[0];
    let bestGain = -999;
    for (const m of moves) {
      const sim = simulateMove(
        state.pits,
        state.hasQuan,
        state.debts,
        state.scores,
        state.playerIds,
        seat,
        m,
        state.config,
      );
      const gain = sim.captured + (level === 'hard' ? rng() * 0.2 : rng() * 1.5);
      if (gain > bestGain) {
        bestGain = gain;
        bestMove = m;
      }
    }
    return bestMove;
  },
};

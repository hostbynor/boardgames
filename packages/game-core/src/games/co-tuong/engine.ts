import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import type { GamePlugin } from '../../types.js';

export type XiangqiColor = 'r' | 'b';
export type XiangqiType = 'G' | 'A' | 'E' | 'H' | 'R' | 'C' | 'S'; // General, Advisor, Elephant, Horse, Rook, Cannon, Soldier

export interface XiangqiPiece {
  color: XiangqiColor;
  type: XiangqiType;
}

export interface CoTuongConfig extends Record<string, unknown> {
  allowDrawOffer: boolean;
  timeMinutes: number;
  incrementSeconds: number;
}

export interface CoTuongMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
}

export interface CoTuongState {
  board: (XiangqiPiece | null)[][]; // 10 rows x 9 cols (row 0..4 black, row 5..9 red)
  playerIds: string[]; // [0]=red, [1]=black
  turn: XiangqiColor;
  lastMove: CoTuongMove | null;
  inCheck: boolean;
  moveCount: number;
  positionCounts: Record<string, number>;
  winnerId: string | null;
  isDraw: boolean;
  lastActionText: string;
  config: CoTuongConfig;
}

const VAL: Record<XiangqiType, number> = {
  G: 20000,
  R: 900,
  C: 450,
  H: 400,
  E: 200,
  A: 200,
  S: 100,
};

function initialBoard(): (XiangqiPiece | null)[][] {
  const b: (XiangqiPiece | null)[][] = Array.from({ length: 10 }, () => Array(9).fill(null));
  const back: XiangqiType[] = ['R', 'H', 'E', 'A', 'G', 'A', 'E', 'H', 'R'];
  for (let c = 0; c < 9; c++) {
    b[0][c] = { color: 'b', type: back[c] };
    b[9][c] = { color: 'r', type: back[c] };
  }
  b[2][1] = { color: 'b', type: 'C' };
  b[2][7] = { color: 'b', type: 'C' };
  b[7][1] = { color: 'r', type: 'C' };
  b[7][7] = { color: 'r', type: 'C' };
  for (const c of [0, 2, 4, 6, 8]) {
    b[3][c] = { color: 'b', type: 'S' };
    b[6][c] = { color: 'r', type: 'S' };
  }
  return b;
}

function inBoard(r: number, c: number) {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function inPalace(r: number, c: number, color: XiangqiColor) {
  if (c < 3 || c > 5) return false;
  return color === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

function findGeneral(board: (XiangqiPiece | null)[][], color: XiangqiColor): [number, number] | null {
  for (let r = 0; r < 10; r++) {
    for (let c = 3; c <= 5; c++) {
      if (board[r][c]?.color === color && board[r][c]?.type === 'G') return [r, c];
    }
  }
  return null;
}

function generalsFacing(board: (XiangqiPiece | null)[][]): boolean {
  const rg = findGeneral(board, 'r');
  const bg = findGeneral(board, 'b');
  if (!rg || !bg || rg[1] !== bg[1]) return false;
  const col = rg[1];
  for (let r = bg[0] + 1; r < rg[0]; r++) {
    if (board[r][col]) return false;
  }
  return true;
}

function generatePseudoMoves(board: (XiangqiPiece | null)[][], color: XiangqiColor): CoTuongMove[] {
  const moves: CoTuongMove[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      const pushIfValid = (nr: number, nc: number) => {
        if (inBoard(nr, nc) && board[nr][nc]?.color !== color) {
          moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
        }
      };

      if (p.type === 'G') {
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          if (inPalace(r + dr, c + dc, color)) pushIfValid(r + dr, c + dc);
        }
      } else if (p.type === 'A') {
        for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          if (inPalace(r + dr, c + dc, color)) pushIfValid(r + dr, c + dc);
        }
      } else if (p.type === 'E') {
        for (const [dr, dc] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) {
          const nr = r + dr;
          const nc = c + dc;
          const eyeR = r + dr / 2;
          const eyeC = c + dc / 2;
          const ownHalf = color === 'r' ? nr >= 5 : nr <= 4;
          if (inBoard(nr, nc) && ownHalf && !board[eyeR][eyeC]) pushIfValid(nr, nc);
        }
      } else if (p.type === 'H') {
        const horseDirs = [
          [-2, -1, -1, 0], [-2, 1, -1, 0],
          [2, -1, 1, 0], [2, 1, 1, 0],
          [-1, -2, 0, -1], [1, -2, 0, -1],
          [-1, 2, 0, 1], [1, 2, 0, 1],
        ];
        for (const [dr, dc, lr, lc] of horseDirs) {
          if (inBoard(r + lr, c + lc) && !board[r + lr][c + lc]) {
            pushIfValid(r + dr, c + dc);
          }
        }
      } else if (p.type === 'R' || p.type === 'C') {
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          let nr = r + dr;
          let nc = c + dc;
          let jumped = false;
          while (inBoard(nr, nc)) {
            const target = board[nr][nc];
            if (!jumped) {
              if (!target) {
                moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              } else {
                if (p.type === 'R') {
                  if (target.color !== color) moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
                  break;
                }
                jumped = true;
              }
            } else if (target) {
              if (target.color !== color) moves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (p.type === 'S') {
        const fwd = color === 'r' ? -1 : 1;
        pushIfValid(r + fwd, c);
        const crossedRiver = color === 'r' ? r <= 4 : r >= 5;
        if (crossedRiver) {
          pushIfValid(r, c - 1);
          pushIfValid(r, c + 1);
        }
      }
    }
  }
  return moves;
}

function applyBoardMove(board: (XiangqiPiece | null)[][], move: CoTuongMove) {
  const next = board.map((r) => r.map((c) => (c ? { ...c } : null)));
  next[move.toRow][move.toCol] = next[move.fromRow][move.fromCol];
  next[move.fromRow][move.fromCol] = null;
  return next;
}

function isGeneralInCheck(board: (XiangqiPiece | null)[][], color: XiangqiColor): boolean {
  const g = findGeneral(board, color);
  if (!g) return true;
  const opp: XiangqiColor = color === 'r' ? 'b' : 'r';
  return generatePseudoMoves(board, opp).some((m) => m.toRow === g[0] && m.toCol === g[1]);
}

export function getLegalXiangqiMoves(board: (XiangqiPiece | null)[][], color: XiangqiColor): CoTuongMove[] {
  return generatePseudoMoves(board, color).filter((m) => {
    const next = applyBoardMove(board, m);
    if (generalsFacing(next)) return false;
    return !isGeneralInCheck(next, color);
  });
}

function xiangqiPosKey(board: (XiangqiPiece | null)[][], turn: XiangqiColor): string {
  return (
    board.map((r) => r.map((p) => (p ? `${p.color}${p.type}` : '.')).join('')).join('/') + `|${turn}`
  );
}

export const coTuongPlugin: GamePlugin<CoTuongState, CoTuongMove, CoTuongConfig> = {
  id: 'co-tuong',
  slug: 'co-tuong',
  name: 'Cờ Tướng',
  shortDescription: 'Cờ tướng truyền thống 9×10 với sông, cung, pháo nhảy ngòi và chiếu bí.',
  category: 'board',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 2,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 600,
  clockMode: 'chess-clock',
  supportsDrawOffer: true,
  supportsResign: true,
  defaultConfig: { allowDrawOffer: true, timeMinutes: 10, incrementSeconds: 5 },
  configSchema: [
    {
      key: 'timeMinutes',
      label: 'Đồng hồ mỗi bên',
      type: 'select',
      options: [
        { value: 5, label: '5 phút' },
        { value: 10, label: '10 phút' },
        { value: 15, label: '15 phút' },
      ],
    },
    {
      key: 'incrementSeconds',
      label: 'Cộng giây mỗi nước',
      type: 'select',
      options: [
        { value: 0, label: '+0 giây' },
        { value: 3, label: '+3 giây' },
        { value: 5, label: '+5 giây' },
      ],
    },
  ],

  getInitialClockConfig(config: CoTuongConfig) {
    const mins = Math.max(1, Number(config.timeMinutes ?? 10));
    const inc = Math.max(0, Number(config.incrementSeconds ?? 5));
    return { initialMs: mins * 60_000, incrementMs: inc * 1_000 };
  },

  createInitialState(players: PlayerSlot[], config: CoTuongConfig): CoTuongState {
    const board = initialBoard();
    const initKey = xiangqiPosKey(board, 'r');
    return {
      board,
      playerIds: players.slice(0, 2).map((p) => p.id),
      turn: 'r',
      lastMove: null,
      inCheck: false,
      moveCount: 0,
      positionCounts: { [initKey]: 1 },
      winnerId: null,
      isDraw: false,
      lastActionText: 'Đỏ đi trước.',
      config: { ...this.defaultConfig, ...config },
    };
  },

  getCurrentPlayerId(state: CoTuongState): string | null {
    if (state.winnerId || state.isDraw) return null;
    return state.turn === 'r' ? state.playerIds[0] : state.playerIds[1];
  },

  validateMove(state: CoTuongState, playerId: string, move: CoTuongMove) {
    if (state.winnerId || state.isDraw) return { valid: false, reason: 'Ván cờ đã kết thúc.' };
    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    const legal = getLegalXiangqiMoves(state.board, state.turn);
    const ok = legal.some(
      (m) => m.fromRow === move.fromRow && m.fromCol === move.fromCol && m.toRow === move.toRow && m.toCol === move.toCol,
    );
    return ok ? { valid: true } : { valid: false, reason: 'Nước đi không hợp lệ.' };
  },

  applyMove(state: CoTuongState, playerId: string, move: CoTuongMove): CoTuongState {
    const nextBoard = applyBoardMove(state.board, move);
    const nextTurn: XiangqiColor = state.turn === 'r' ? 'b' : 'r';
    const nextMoves = getLegalXiangqiMoves(nextBoard, nextTurn);
    const inCheck = isGeneralInCheck(nextBoard, nextTurn);
    const nextCount = state.moveCount + 1;
    const key = xiangqiPosKey(nextBoard, nextTurn);
    const nextCounts = { ...state.positionCounts, [key]: (state.positionCounts[key] ?? 0) + 1 };

    let winnerId: string | null = null;
    let isDraw = false;
    if (nextMoves.length === 0) {
      winnerId = playerId; // Hết nước đi cũng thua trong Cờ Tướng
    } else if (nextCounts[key] >= 4 || nextCount >= 220) {
      isDraw = true;
    }

    return {
      ...state,
      board: nextBoard,
      turn: nextTurn,
      lastMove: move,
      inCheck,
      moveCount: nextCount,
      positionCounts: nextCounts,
      winnerId,
      isDraw,
      lastActionText: winnerId
        ? 'CHIẾU BÍ! Chiến thắng.'
        : isDraw
          ? nextCounts[key] >= 4
            ? 'Hòa cờ (Lặp lại thế cờ).'
            : 'Hòa cờ (Vượt giới hạn nước đi).'
          : inCheck
            ? 'Chiếu tướng!'
            : `${state.turn === 'r' ? 'Đỏ' : 'Đen'} đã đi.`,
    };
  },

  onPlayerResign(state: CoTuongState, playerId: string): CoTuongState {
    if (state.winnerId || state.isDraw) return state;
    const opp = state.playerIds.find((id) => id !== playerId) ?? null;
    return {
      ...state,
      winnerId: opp,
      lastActionText: 'Đối thủ đã đầu hàng.',
    };
  },

  getResult(state: CoTuongState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Chiếu bí hoặc đối thủ hết nước' };
    }
    if (state.isDraw) {
      return { finished: true, winnerIds: [], isDraw: true, reason: 'Hòa cờ' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: CoTuongState, _botId: string, level: BotLevel, rng: () => number): CoTuongMove | null {
    const moves = getLegalXiangqiMoves(state.board, state.turn);
    if (moves.length === 0) return null;
    if (level === 'easy') return moves[Math.floor(rng() * moves.length)];

    const myColor = state.turn;
    const evalBoard = (b: (XiangqiPiece | null)[][]) => {
      let s = 0;
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
          const p = b[r][c];
          if (!p) continue;
          const advance = p.type === 'S' ? (p.color === 'r' ? (9 - r) * 8 : r * 8) : 0;
          const v = VAL[p.type] + advance;
          s += p.color === myColor ? v : -v;
        }
      }
      return s;
    };

    let best = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      const nb = applyBoardMove(state.board, m);
      const s = evalBoard(nb) + rng() * (level === 'hard' ? 4 : 25);
      if (s > bestScore) {
        bestScore = s;
        best = m;
      }
    }
    return best;
  },
};

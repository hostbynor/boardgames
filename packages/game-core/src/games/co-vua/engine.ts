import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import type { GamePlugin } from '../../types.js';

export type ChessColor = 'w' | 'b';
export type ChessPieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export interface ChessPiece {
  color: ChessColor;
  type: ChessPieceType;
}

export interface ChessConfig extends Record<string, unknown> {
  allowUndo: boolean;
  timeMinutes: number;
  incrementSeconds: number;
}

export interface ChessMove {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  promoteTo?: 'Q' | 'R' | 'B' | 'N';
}

export interface ChessState {
  board: (ChessPiece | null)[][];
  playerIds: string[]; // [0]=white, [1]=black
  turn: ChessColor;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassant: { row: number; col: number } | null;
  halfMoveClock: number;
  positionCounts: Record<string, number>;
  lastMove: ChessMove | null;
  inCheck: boolean;
  winnerId: string | null;
  isDraw: boolean;
  drawReason?: string;
  lastActionText: string;
  config: ChessConfig;
}

const PIECE_VAL: Record<ChessPieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

function initialBoard(): (ChessPiece | null)[][] {
  const b: (ChessPiece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back: ChessPieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { color: 'b', type: back[c] };
    b[1][c] = { color: 'b', type: 'P' };
    b[6][c] = { color: 'w', type: 'P' };
    b[7][c] = { color: 'w', type: back[c] };
  }
  return b;
}

function cloneBoard(b: (ChessPiece | null)[][]): (ChessPiece | null)[][] {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function in8(r: number, c: number) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(board: (ChessPiece | null)[][], row: number, col: number, byColor: ChessColor): boolean {
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = row + pawnDir;
    const pc = col + dc;
    if (in8(pr, pc) && board[pr][pc]?.color === byColor && board[pr][pc]?.type === 'P') return true;
  }

  const knightOffsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (in8(nr, nc) && board[nr][nc]?.color === byColor && board[nr][nc]?.type === 'N') return true;
  }

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = row + dr;
      const kc = col + dc;
      if (in8(kr, kc) && board[kr][kc]?.color === byColor && board[kr][kc]?.type === 'K') return true;
    }
  }

  const ortho = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (const [dr, dc] of ortho) {
    let r = row + dr;
    let c = col + dc;
    while (in8(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'R' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [dr, dc] of diag) {
    let r = row + dr;
    let c = col + dc;
    while (in8(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === byColor && (p.type === 'B' || p.type === 'Q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

function findKing(board: (ChessPiece | null)[][], color: ChessColor): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color && board[r][c]?.type === 'K') return [r, c];
    }
  }
  return null;
}

function applyRawMove(state: ChessState, move: ChessMove) {
  const b = cloneBoard(state.board);
  const piece = b[move.fromRow][move.fromCol]!;
  const target = b[move.toRow][move.toCol];
  const castling = { ...state.castling };
  let enPassant: { row: number; col: number } | null = null;

  // En passant capture
  if (
    piece.type === 'P' &&
    state.enPassant &&
    move.toRow === state.enPassant.row &&
    move.toCol === state.enPassant.col &&
    !target
  ) {
    const capRow = piece.color === 'w' ? move.toRow + 1 : move.toRow - 1;
    b[capRow][move.toCol] = null;
  }

  // Castling rook move
  if (piece.type === 'K' && Math.abs(move.toCol - move.fromCol) === 2) {
    if (move.toCol === 6) {
      b[move.fromRow][5] = b[move.fromRow][7];
      b[move.fromRow][7] = null;
    } else if (move.toCol === 2) {
      b[move.fromRow][3] = b[move.fromRow][0];
      b[move.fromRow][0] = null;
    }
  }

  // Double pawn push sets en passant square
  if (piece.type === 'P' && Math.abs(move.toRow - move.fromRow) === 2) {
    enPassant = { row: (move.fromRow + move.toRow) / 2, col: move.fromCol };
  }

  // Promotion
  const promoted: ChessPiece =
    piece.type === 'P' && (move.toRow === 0 || move.toRow === 7)
      ? { color: piece.color, type: move.promoteTo ?? 'Q' }
      : piece;

  b[move.toRow][move.toCol] = promoted;
  b[move.fromRow][move.fromCol] = null;

  if (piece.type === 'K') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (move.fromRow === 7 && move.fromCol === 7) castling.wK = false;
  if (move.fromRow === 7 && move.fromCol === 0) castling.wQ = false;
  if (move.fromRow === 0 && move.fromCol === 7) castling.bK = false;
  if (move.fromRow === 0 && move.fromCol === 0) castling.bQ = false;
  if (move.toRow === 7 && move.toCol === 7) castling.wK = false;
  if (move.toRow === 7 && move.toCol === 0) castling.wQ = false;
  if (move.toRow === 0 && move.toCol === 7) castling.bK = false;
  if (move.toRow === 0 && move.toCol === 0) castling.bQ = false;

  return { board: b, castling, enPassant, resetClock: piece.type === 'P' || Boolean(target) };
}

export function getLegalChessMoves(state: ChessState, color = state.turn): ChessMove[] {
  const b = state.board;
  const opp: ChessColor = color === 'w' ? 'b' : 'w';
  const rawMoves: ChessMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.color !== color) continue;

      if (p.type === 'P') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        if (in8(r + dir, c) && !b[r + dir][c]) {
          rawMoves.push({ fromRow: r, fromCol: c, toRow: r + dir, toCol: c });
          if (r === startRow && !b[r + 2 * dir][c]) {
            rawMoves.push({ fromRow: r, fromCol: c, toRow: r + 2 * dir, toCol: c });
          }
        }
        for (const dc of [-1, 1]) {
          const nr = r + dir;
          const nc = c + dc;
          if (!in8(nr, nc)) continue;
          if (b[nr][nc]?.color === opp) {
            rawMoves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
          } else if (state.enPassant && state.enPassant.row === nr && state.enPassant.col === nc) {
            rawMoves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
          }
        }
      } else if (p.type === 'N') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (in8(nr, nc) && b[nr][nc]?.color !== color) {
            rawMoves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
          }
        }
      } else if (p.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (in8(nr, nc) && b[nr][nc]?.color !== color) {
              rawMoves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
            }
          }
        }
        // Castling
        const homeRow = color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(b, homeRow, 4, opp)) {
          const canK = color === 'w' ? state.castling.wK : state.castling.bK;
          const canQ = color === 'w' ? state.castling.wQ : state.castling.bQ;
          if (canK && !b[homeRow][5] && !b[homeRow][6] && !isSquareAttacked(b, homeRow, 5, opp) && !isSquareAttacked(b, homeRow, 6, opp)) {
            rawMoves.push({ fromRow: homeRow, fromCol: 4, toRow: homeRow, toCol: 6 });
          }
          if (canQ && !b[homeRow][1] && !b[homeRow][2] && !b[homeRow][3] && !isSquareAttacked(b, homeRow, 3, opp) && !isSquareAttacked(b, homeRow, 2, opp)) {
            rawMoves.push({ fromRow: homeRow, fromCol: 4, toRow: homeRow, toCol: 2 });
          }
        }
      } else {
        const dirs =
          p.type === 'R'
            ? [[0, 1], [0, -1], [1, 0], [-1, 0]]
            : p.type === 'B'
              ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
              : [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (in8(nr, nc)) {
            if (b[nr][nc]?.color === color) break;
            rawMoves.push({ fromRow: r, fromCol: c, toRow: nr, toCol: nc });
            if (b[nr][nc]) break;
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  return rawMoves.filter((m) => {
    const next = applyRawMove(state, m);
    const k = findKing(next.board, color);
    return k ? !isSquareAttacked(next.board, k[0], k[1], opp) : false;
  });
}

function positionKey(board: (ChessPiece | null)[][], turn: ChessColor, castling: ChessState['castling'], enPassant: ChessState['enPassant']): string {
  const rows = board
    .map((r) => r.map((p) => (p ? `${p.color}${p.type}` : '.')).join(''))
    .join('/');
  const c = `${castling.wK ? 'K' : ''}${castling.wQ ? 'Q' : ''}${castling.bK ? 'k' : ''}${castling.bQ ? 'q' : ''}`;
  const ep = enPassant ? `${enPassant.row},${enPassant.col}` : '-';
  return `${rows}|${turn}|${c}|${ep}`;
}

function insufficientMaterial(board: (ChessPiece | null)[][]): boolean {
  const pieces: { piece: ChessPiece; sqColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (cell && cell.type !== 'K') {
        pieces.push({ piece: cell, sqColor: (r + c) % 2 });
      }
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].piece.type === 'B' || pieces[0].piece.type === 'N')) return true;
  if (
    pieces.length === 2 &&
    pieces[0].piece.type === 'B' &&
    pieces[1].piece.type === 'B' &&
    pieces[0].piece.color !== pieces[1].piece.color &&
    pieces[0].sqColor === pieces[1].sqColor
  ) {
    return true;
  }
  return false;
}

export const coVuaPlugin: GamePlugin<ChessState, ChessMove, ChessConfig> = {
  id: 'co-vua',
  slug: 'co-vua',
  name: 'Cờ Vua',
  shortDescription: 'Cờ vua quốc tế 64 ô: nhập thành, bắt tốt qua đường, phong cấp, chiếu bí.',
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
  supportsUndo: true,
  supportsDrawOffer: true,
  supportsResign: true,
  defaultConfig: { allowUndo: true, timeMinutes: 10, incrementSeconds: 5 },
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
        { value: 10, label: '+10 giây' },
      ],
    },
    {
      key: 'allowUndo',
      label: 'Cho phép xin đi lại',
      type: 'boolean',
    },
  ],

  getInitialClockConfig(config: ChessConfig) {
    const mins = Math.max(1, Number(config.timeMinutes ?? 10));
    const inc = Math.max(0, Number(config.incrementSeconds ?? 5));
    return { initialMs: mins * 60_000, incrementMs: inc * 1_000 };
  },

  createInitialState(players: PlayerSlot[], config: ChessConfig): ChessState {
    const board = initialBoard();
    const castling = { wK: true, wQ: true, bK: true, bQ: true };
    const initKey = positionKey(board, 'w', castling, null);
    return {
      board,
      playerIds: players.slice(0, 2).map((p) => p.id),
      turn: 'w',
      castling,
      enPassant: null,
      halfMoveClock: 0,
      positionCounts: { [initKey]: 1 },
      lastMove: null,
      inCheck: false,
      winnerId: null,
      isDraw: false,
      lastActionText: 'Trắng đi trước.',
      config: { ...this.defaultConfig, ...config },
    };
  },

  getCurrentPlayerId(state: ChessState): string | null {
    if (state.winnerId || state.isDraw) return null;
    return state.turn === 'w' ? state.playerIds[0] : state.playerIds[1];
  },

  validateMove(state: ChessState, playerId: string, move: ChessMove) {
    if (state.winnerId || state.isDraw) return { valid: false, reason: 'Ván cờ đã kết thúc.' };
    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    const legal = getLegalChessMoves(state, state.turn);
    const ok = legal.some(
      (m) =>
        m.fromRow === move.fromRow &&
        m.fromCol === move.fromCol &&
        m.toRow === move.toRow &&
        m.toCol === move.toCol,
    );
    return ok ? { valid: true } : { valid: false, reason: 'Nước đi không hợp lệ.' };
  },

  applyMove(state: ChessState, playerId: string, move: ChessMove): ChessState {
    const next = applyRawMove(state, move);
    const nextTurn: ChessColor = state.turn === 'w' ? 'b' : 'w';
    const nextClock = next.resetClock ? 0 : state.halfMoveClock + 1;
    const key = positionKey(next.board, nextTurn, next.castling, next.enPassant);
    const nextCounts = { ...state.positionCounts, [key]: (state.positionCounts[key] ?? 0) + 1 };

    const tempState: ChessState = {
      ...state,
      board: next.board,
      turn: nextTurn,
      castling: next.castling,
      enPassant: next.enPassant,
      halfMoveClock: nextClock,
      positionCounts: nextCounts,
      lastMove: move,
    };

    const oppKing = findKing(next.board, nextTurn);
    const inCheck = oppKing ? isSquareAttacked(next.board, oppKing[0], oppKing[1], state.turn) : false;
    const oppMoves = getLegalChessMoves(tempState, nextTurn);

    let winnerId: string | null = null;
    let isDraw = false;
    let drawReason: string | undefined;
    let text = inCheck ? 'Chiếu!' : `${state.turn === 'w' ? 'Trắng' : 'Đen'} đã đi.`;

    if (oppMoves.length === 0) {
      if (inCheck) {
        winnerId = playerId;
        text = 'CHIẾU HẾT!';
      } else {
        isDraw = true;
        drawReason = 'Hòa cờ (Hết nước đi)';
        text = drawReason;
      }
    } else if (nextCounts[key] >= 3) {
      isDraw = true;
      drawReason = 'Hòa cờ (Lặp lại thế cờ 3 lần)';
      text = drawReason;
    } else if (nextClock >= 100 || insufficientMaterial(next.board)) {
      isDraw = true;
      drawReason = insufficientMaterial(next.board) ? 'Hòa cờ (Không đủ quân chiếu hết)' : 'Hòa theo luật 50 nước';
      text = drawReason;
    }

    return {
      ...tempState,
      inCheck,
      winnerId,
      isDraw,
      drawReason,
      lastActionText: text,
    };
  },

  onPlayerResign(state: ChessState, playerId: string): ChessState {
    if (state.winnerId || state.isDraw) return state;
    const opp = state.playerIds.find((id) => id !== playerId) ?? null;
    return {
      ...state,
      winnerId: opp,
      lastActionText: 'Đối thủ đã đầu hàng.',
    };
  },

  getResult(state: ChessState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Chiếu hết Vua' };
    }
    if (state.isDraw) {
      return { finished: true, winnerIds: [], isDraw: true, reason: state.drawReason ?? 'Hòa cờ' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: ChessState, _botId: string, level: BotLevel, rng: () => number): ChessMove | null {
    const moves = getLegalChessMoves(state, state.turn);
    if (moves.length === 0) return null;
    if (level === 'easy') return moves[Math.floor(rng() * moves.length)];

    const botColor = state.turn;
    const scoreBoard = (b: (ChessPiece | null)[][]) => {
      let s = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = b[r][c];
          if (!p) continue;
          const centerBonus = (3.5 - Math.abs(3.5 - r)) + (3.5 - Math.abs(3.5 - c));
          const v = PIECE_VAL[p.type] + centerBonus * 4;
          s += p.color === botColor ? v : -v;
        }
      }
      return s;
    };

    let bestMove = moves[0];
    let bestScore = -Infinity;
    const sampleMoves = moves.length > 35 && level === 'medium' ? moves.slice(0, 35) : moves;

    for (const m of sampleMoves) {
      const next = applyRawMove(state, m);
      let evalScore = scoreBoard(next.board) + rng() * (level === 'hard' ? 3 : 15);
      // 1-ply opponent reply lookahead on hard
      if (level === 'hard') {
        const oppTurn: ChessColor = botColor === 'w' ? 'b' : 'w';
        const childState: ChessState = {
          ...state,
          board: next.board,
          turn: oppTurn,
          castling: next.castling,
          enPassant: next.enPassant,
        };
        const oppMoves = getLegalChessMoves(childState, oppTurn);
        if (oppMoves.length === 0) {
          const k = findKing(next.board, oppTurn);
          evalScore = k && isSquareAttacked(next.board, k[0], k[1], botColor) ? 99999 : 0;
        } else {
          let worst = Infinity;
          for (const om of oppMoves.slice(0, 20)) {
            const afterOpp = applyRawMove(childState, om);
            const s = scoreBoard(afterOpp.board);
            if (s < worst) worst = s;
          }
          evalScore = worst + rng() * 2;
        }
      }
      if (evalScore > bestScore) {
        bestScore = evalScore;
        bestMove = m;
      }
    }
    return bestMove;
  },
};

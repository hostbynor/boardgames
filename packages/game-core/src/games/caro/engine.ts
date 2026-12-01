import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { cloneGrid, createGrid, findLineAt, inBounds } from '../../primitives/grid.js';
import type { GamePlugin } from '../../types.js';

export interface CaroConfig extends Record<string, unknown> {
  boardSize: number;
  winLength: number;
  blockTwoEnds: boolean;
  swap1: boolean;
}

export type CaroMove =
  | { row: number; col: number }
  | { type: 'swap_choose'; takeSecondPlayer: boolean };

export interface CaroState {
  board: number[][]; // 0 = empty, 1 = p0 (X), 2 = p1 (O)
  playerIds: string[];
  currentTurnIndex: number;
  swapPhase: 'opening_3' | 'choose_side' | 'play';
  lastMove: { row: number; col: number } | null;
  winningLine: { row: number; col: number }[];
  winnerId: string | null;
  isDraw: boolean;
  moveCount: number;
  lastActionText: string;
  config: CaroConfig;
}

export const caroPlugin: GamePlugin<CaroState, CaroMove, CaroConfig> = {
  id: 'caro',
  slug: 'caro',
  name: 'Cờ Caro',
  shortDescription: 'Xếp 5 quân liên tiếp; hỗ trợ chặn hai đầu và luật khai cuộc swap1.',
  category: 'board',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 2,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 30,
  supportsResign: true,
  defaultConfig: {
    boardSize: 15,
    winLength: 5,
    blockTwoEnds: false,
    swap1: false,
  },
  configSchema: [
    { key: 'boardSize', label: 'Kích thước bàn', type: 'number', min: 10, max: 19, step: 1 },
    {
      key: 'winLength',
      label: 'Số quân để thắng',
      type: 'select',
      options: [
        { value: 4, label: '4 quân' },
        { value: 5, label: '5 quân' },
      ],
    },
    { key: 'blockTwoEnds', label: 'Chặn hai đầu', type: 'boolean', description: 'Chặn 2 đầu không tính thắng.' },
    { key: 'swap1', label: 'Luật swap1', type: 'boolean', description: 'Đặt 3 quân X, O, X rồi đối thủ chọn cầm bên nào.' },
  ],

  createInitialState(players: PlayerSlot[], config: CaroConfig): CaroState {
    const size = Math.max(10, Math.min(19, config.boardSize || 15));
    const swap1 = Boolean(config.swap1);
    return {
      board: createGrid(size, size, 0),
      playerIds: players.slice(0, 2).map((p) => p.id),
      currentTurnIndex: 0,
      swapPhase: swap1 ? 'opening_3' : 'play',
      lastMove: null,
      winningLine: [],
      winnerId: null,
      isDraw: false,
      moveCount: 0,
      lastActionText: swap1 ? 'Luật swap1: Đặt 3 quân đầu (X, O, X).' : 'X đi trước.',
      config: { ...this.defaultConfig, ...config, boardSize: size, swap1 },
    };
  },

  getCurrentPlayerId(state: CaroState): string | null {
    if (state.winnerId || state.isDraw) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: CaroState, playerId: string, move: CaroMove) {
    if (state.winnerId || state.isDraw) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt của bạn.' };

    if ('type' in move && move.type === 'swap_choose') {
      return state.swapPhase === 'choose_side'
        ? { valid: true }
        : { valid: false, reason: 'Không trong pha chọn bên swap1.' };
    }
    if (state.swapPhase === 'choose_side') {
      return { valid: false, reason: 'Hãy chọn cầm X hay O trước.' };
    }

    const { row, col } = move as { row: number; col: number };
    const size = state.board.length;
    if (!inBounds(size, size, row, col)) return { valid: false, reason: 'Vị trí nằm ngoài bàn cờ.' };
    if (state.board[row][col] !== 0) return { valid: false, reason: 'Ô này đã có quân.' };
    return { valid: true };
  },

  applyMove(state: CaroState, playerId: string, move: CaroMove): CaroState {
    if ('type' in move && move.type === 'swap_choose') {
      const swappedIds = move.takeSecondPlayer ? [state.playerIds[1], state.playerIds[0]] : state.playerIds;
      return {
        ...state,
        playerIds: swappedIds,
        swapPhase: 'play',
        currentTurnIndex: 1, // O (second player) moves 4th stone
        lastActionText: move.takeSecondPlayer ? 'Đã đổi bên — O đánh tiếp!' : 'Giữ nguyên bên — O đánh tiếp!',
      };
    }

    const pos = move as { row: number; col: number };
    let mark = state.currentTurnIndex + 1;
    if (state.swapPhase === 'opening_3') {
      mark = state.moveCount === 1 ? 2 : 1; // X, O, X
    }

    const nextBoard = cloneGrid(state.board);
    nextBoard[pos.row][pos.col] = mark;
    const nextCount = state.moveCount + 1;

    if (state.swapPhase === 'opening_3') {
      if (nextCount < 3) {
        return {
          ...state,
          board: nextBoard,
          lastMove: pos,
          moveCount: nextCount,
          lastActionText: `Đặt quân khai cuộc ${nextCount}/3...`,
        };
      }
      return {
        ...state,
        board: nextBoard,
        lastMove: pos,
        moveCount: nextCount,
        swapPhase: 'choose_side',
        currentTurnIndex: 1,
        lastActionText: 'Đối thủ chọn cầm X (đi trước) hay O (đi tiếp).',
      };
    }

    const line = findLineAt(nextBoard, pos.row, pos.col, mark, state.config.winLength, 0);
    const won = line !== null && (!state.config.blockTwoEnds || line.blockedEnds < 2);
    const totalCells = nextBoard.length * nextBoard.length;

    return {
      ...state,
      board: nextBoard,
      lastMove: pos,
      moveCount: nextCount,
      winningLine: won && line ? line.cells : [],
      winnerId: won ? playerId : null,
      isDraw: !won && nextCount >= totalCells,
      currentTurnIndex: won ? state.currentTurnIndex : (state.currentTurnIndex + 1) % 2,
      lastActionText: won ? 'Chiến thắng!' : 'Đã đánh.',
    };
  },

  onPlayerResign(state: CaroState, playerId: string): CaroState {
    const winnerId = state.playerIds.find((id) => id !== playerId) ?? null;
    return { ...state, winnerId, lastActionText: 'Đối thủ đầu hàng.' };
  },

  getResult(state: CaroState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Đủ hàng chiến thắng hoặc đối thủ đầu hàng/hết giờ' };
    }
    if (state.isDraw) {
      return { finished: true, winnerIds: [], isDraw: true, reason: 'Kín bàn cờ' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: CaroState, botId: string, level: BotLevel, rng: () => number): CaroMove | null {
    if (state.swapPhase === 'choose_side') {
      return { type: 'swap_choose', takeSecondPlayer: rng() < 0.5 };
    }
    const size = state.board.length;
    if (state.moveCount === 0) {
      const mid = Math.floor(size / 2);
      return { row: mid, col: mid };
    }

    const botMark = state.playerIds.indexOf(botId) + 1;
    const oppMark = botMark === 1 ? 2 : 1;
    const candidates: { move: { row: number; col: number }; score: number }[] = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (state.board[r][c] !== 0) continue;
        if (!hasNeighbor(state.board, r, c, 2)) continue;
        const attack = evaluatePoint(state.board, r, c, botMark, state.config.winLength);
        const defend = evaluatePoint(state.board, r, c, oppMark, state.config.winLength);
        const jitter = level === 'easy' ? rng() * 60 : level === 'medium' ? rng() * 12 : rng() * 2;
        candidates.push({ move: { row: r, col: c }, score: Math.max(attack * 1.1, defend) + jitter });
      }
    }

    if (candidates.length === 0) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (state.board[r][c] === 0) return { row: r, col: c };
        }
      }
      return null;
    }

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].move;
  },
};

function hasNeighbor(board: number[][], row: number, col: number, radius: number): boolean {
  const size = board.length;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      if (dr === 0 && dc === 0) continue;
      if (inBounds(size, size, row + dr, col + dc) && board[row + dr][col + dc] !== 0) return true;
    }
  }
  return false;
}

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;

function evaluatePoint(board: number[][], row: number, col: number, mark: number, winLength: number): number {
  const size = board.length;
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [1, -1] as const) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(size, size, r, c) && board[r][c] === mark) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
      if (inBounds(size, size, r, c) && board[r][c] === 0) openEnds++;
    }
    if (count >= winLength) total += 100000;
    else if (count === winLength - 1) total += openEnds === 2 ? 12000 : openEnds === 1 ? 1500 : 0;
    else if (count === winLength - 2) total += openEnds === 2 ? 900 : openEnds === 1 ? 120 : 0;
    else total += count * 15 + openEnds * 8;
  }
  return total;
}

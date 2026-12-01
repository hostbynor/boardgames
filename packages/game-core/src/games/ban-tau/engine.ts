import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, randomInt } from '../../prng.js';
import { createGrid } from '../../primitives/grid.js';
import type { GamePlugin } from '../../types.js';

export interface BanTauConfig extends Record<string, unknown> {
  gridSize: number;
  allowAdjacentShips: boolean;
  continueOnHit: boolean;
}

export type BanTauMove =
  | { type: 'auto_place' }
  | { type: 'randomize_fleet' }
  | { type: 'place_ship'; shipId: number; row: number; col: number; horizontal: boolean }
  | { type: 'confirm_fleet' }
  | { type: 'fire'; row: number; col: number };

export interface ShipPlacement {
  id: number;
  length: number;
  cells: { row: number; col: number }[];
}

export interface BanTauState {
  playerIds: string[];
  ships: Record<string, ShipPlacement[]>;
  readyPlaced: Record<string, boolean>;
  /** 0 = untouched, 1 = miss, 2 = hit */
  shots: Record<string, number[][]>;
  phase: 'place' | 'battle';
  currentTurnIndex: number;
  turnCount: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: BanTauConfig;
}

const SHIP_LENGTHS = [5, 4, 3, 3, 2];

function hasAdjacentConflict(
  occupied: boolean[][],
  cells: { row: number; col: number }[],
  size: number,
  allowAdjacent: boolean,
): boolean {
  for (const p of cells) {
    if (p.row < 0 || p.row >= size || p.col < 0 || p.col >= size) return true;
    if (occupied[p.row][p.col]) return true;
    if (!allowAdjacent) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = p.row + dr;
          const nc = p.col + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && occupied[nr][nc]) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

function randomFleet(size: number, rng: () => number, allowAdjacent = false): ShipPlacement[] {
  const occupied = createGrid(size, size, false);
  const ships: ShipPlacement[] = [];

  for (let i = 0; i < SHIP_LENGTHS.length; i++) {
    const len = SHIP_LENGTHS[i];
    let placed = false;
    for (let attempt = 0; attempt < 300 && !placed; attempt++) {
      const horiz = rng() < 0.5;
      const r0 = randomInt(rng, 0, horiz ? size - 1 : size - len);
      const c0 = randomInt(rng, 0, horiz ? size - len : size - 1);
      const cells: { row: number; col: number }[] = [];
      for (let k = 0; k < len; k++) {
        cells.push({ row: horiz ? r0 : r0 + k, col: horiz ? c0 + k : c0 });
      }
      if (!hasAdjacentConflict(occupied, cells, size, allowAdjacent)) {
        cells.forEach((p) => (occupied[p.row][p.col] = true));
        ships.push({ id: i + 1, length: len, cells });
        placed = true;
      }
    }
    if (!placed && !allowAdjacent) {
      return randomFleet(size, rng, true);
    }
  }
  return ships;
}

function allSunk(fleet: ShipPlacement[], shotGrid: number[][]): boolean {
  return fleet.every((ship) => ship.cells.every((c) => shotGrid[c.row][c.col] === 2));
}

export const banTauPlugin: GamePlugin<BanTauState, BanTauMove, BanTauConfig> = {
  id: 'ban-tau',
  slug: 'ban-tau',
  name: 'Bắn Tàu',
  shortDescription: 'Xếp hạm đội và đoán tọa độ đánh chìm toàn bộ tàu đối phương.',
  category: 'board',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 2,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 25,
  clockMode: 'phase-window',
  defaultConfig: { gridSize: 10, allowAdjacentShips: false, continueOnHit: true },
  configSchema: [
    {
      key: 'gridSize',
      label: 'Kích thước biển',
      type: 'select',
      options: [
        { value: 8, label: '8×8 (Nhanh)' },
        { value: 10, label: '10×10 (Chuẩn)' },
      ],
    },
    {
      key: 'allowAdjacentShips',
      label: 'Cho phép tàu đặt sát nhau',
      type: 'boolean',
    },
    {
      key: 'continueOnHit',
      label: 'Bắn trúng được bắn tiếp',
      type: 'boolean',
    },
  ],

  createInitialState(players: PlayerSlot[], config: BanTauConfig, seed: number): BanTauState {
    const size = config.gridSize === 8 ? 8 : 10;
    const allowAdjacentShips = Boolean(config.allowAdjacentShips);
    const continueOnHit = config.continueOnHit !== false;
    const rng = createRng(seed);
    const pIds = players.slice(0, 2).map((p) => p.id);
    const ships: Record<string, ShipPlacement[]> = {};
    const readyPlaced: Record<string, boolean> = {};
    const shots: Record<string, number[][]> = {};

    for (const p of players.slice(0, 2)) {
      ships[p.id] = randomFleet(size, rng, allowAdjacentShips);
      readyPlaced[p.id] = p.isBot;
      shots[p.id] = createGrid(size, size, 0);
    }

    const bothReady = pIds.every((id) => readyPlaced[id]);
    return {
      playerIds: pIds,
      ships,
      readyPlaced,
      shots,
      phase: bothReady ? 'battle' : 'place',
      currentTurnIndex: 0,
      turnCount: 0,
      winnerId: null,
      lastActionText: 'Xếp hạm đội rồi nhấn Sẵn sàng để khai hỏa.',
      seedStep: seed + 1,
      config: { gridSize: size, allowAdjacentShips, continueOnHit },
    };
  },

  getActiveWindow(state: BanTauState): ActiveWindow | null {
    if (state.winnerId) return null;
    if (state.phase === 'place') {
      const pending = state.playerIds.filter((id) => !state.readyPlaced[id]);
      if (pending.length === 0) return null;
      return {
        windowId: 'place',
        kind: 'simultaneous',
        eligibleActorIds: pending,
        publicActiveActorIds: pending,
        durationMs: 60_000,
        resetTimerOnMove: false,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `battle-${state.turnCount}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 25_000,
    };
  },

  getCurrentPlayerId(state: BanTauState): string | null {
    if (state.winnerId) return null;
    if (state.phase === 'place') {
      return state.playerIds.find((id) => !state.readyPlaced[id]) ?? null;
    }
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: BanTauState, playerId: string, move: BanTauMove) {
    if (state.winnerId) return { valid: false, reason: 'Trận đấu đã kết thúc.' };
    if (!state.playerIds.includes(playerId)) return { valid: false, reason: 'Không thuộc phòng.' };

    if (state.phase === 'place') {
      if (state.readyPlaced[playerId]) return { valid: false, reason: 'Bạn đã chốt đội hình.' };
      if (move.type === 'auto_place' || move.type === 'randomize_fleet' || move.type === 'confirm_fleet') {
        return { valid: true };
      }
      if (move.type === 'place_ship') {
        const fleet = state.ships[playerId] ?? [];
        const ship = fleet.find((s) => s.id === move.shipId);
        if (!ship) return { valid: false, reason: 'Không tìm thấy tàu.' };
        const size = state.config.gridSize;
        const occupied = createGrid(size, size, false);
        for (const other of fleet) {
          if (other.id === move.shipId) continue;
          for (const c of other.cells) occupied[c.row][c.col] = true;
        }
        const cells: { row: number; col: number }[] = [];
        for (let k = 0; k < ship.length; k++) {
          cells.push({
            row: move.horizontal ? move.row : move.row + k,
            col: move.horizontal ? move.col + k : move.col,
          });
        }
        if (hasAdjacentConflict(occupied, cells, size, state.config.allowAdjacentShips)) {
          return { valid: false, reason: 'Vị trí đặt tàu không hợp lệ hoặc bị chồng/sát tàu khác.' };
        }
        return { valid: true };
      }
      return { valid: false, reason: 'Đang trong bước xếp tàu.' };
    }

    if (state.playerIds[state.currentTurnIndex] !== playerId) {
      return { valid: false, reason: 'Chưa tới lượt bắn.' };
    }
    if (move.type !== 'fire') return { valid: false, reason: 'Hãy chọn ô để bắn.' };
    const size = state.config.gridSize;
    if (move.row < 0 || move.row >= size || move.col < 0 || move.col >= size) {
      return { valid: false, reason: 'Tọa độ ngoài bản đồ.' };
    }
    if (state.shots[playerId][move.row][move.col] !== 0) {
      return { valid: false, reason: 'Ô này đã bắn rồi.' };
    }
    return { valid: true };
  },

  applyMove(state: BanTauState, playerId: string, move: BanTauMove): BanTauState {
    if (move.type === 'randomize_fleet') {
      const rng = createRng(state.seedStep);
      const nextShips = {
        ...state.ships,
        [playerId]: randomFleet(state.config.gridSize, rng, state.config.allowAdjacentShips),
      };
      return {
        ...state,
        ships: nextShips,
        seedStep: state.seedStep + 1,
        lastActionText: 'Đã xếp ngẫu nhiên hạm đội.',
      };
    }

    if (move.type === 'place_ship') {
      const fleet = state.ships[playerId] ?? [];
      const nextFleet = fleet.map((s) => {
        if (s.id !== move.shipId) return s;
        const cells: { row: number; col: number }[] = [];
        for (let k = 0; k < s.length; k++) {
          cells.push({
            row: move.horizontal ? move.row : move.row + k,
            col: move.horizontal ? move.col + k : move.col,
          });
        }
        return { ...s, cells };
      });
      return {
        ...state,
        ships: { ...state.ships, [playerId]: nextFleet },
        lastActionText: `Đã di chuyển tàu ${nextFleet.find((s) => s.id === move.shipId)?.length ?? ''} ô.`,
      };
    }

    if (move.type === 'confirm_fleet' || move.type === 'auto_place') {
      const rng = createRng(state.seedStep);
      const nextShips =
        move.type === 'auto_place'
          ? {
              ...state.ships,
              [playerId]: randomFleet(state.config.gridSize, rng, state.config.allowAdjacentShips),
            }
          : state.ships;
      const nextReady = { ...state.readyPlaced, [playerId]: true };
      const allReady = state.playerIds.every((id) => nextReady[id]);
      return {
        ...state,
        ships: nextShips,
        readyPlaced: nextReady,
        phase: allReady ? 'battle' : 'place',
        seedStep: move.type === 'auto_place' ? state.seedStep + 1 : state.seedStep,
        lastActionText: allReady ? 'Cả hai bên đã sẵn sàng! Khai hỏa!' : 'Đã chốt đội hình tàu.',
      };
    }

    const oppId = state.playerIds.find((id) => id !== playerId)!;
    const nextShots = {
      ...state.shots,
      [playerId]: state.shots[playerId].map((r) => [...r]),
    };

    const oppFleet = state.ships[oppId] ?? [];
    const hitShip = oppFleet.find((s) => s.cells.some((c) => c.row === move.row && c.col === move.col));
    nextShots[playerId][move.row][move.col] = hitShip ? 2 : 1;

    const sunkNow = hitShip && hitShip.cells.every((c) => nextShots[playerId][c.row][c.col] === 2);
    const won = allSunk(oppFleet, nextShots[playerId]);
    const keepTurn = Boolean(hitShip && state.config.continueOnHit);

    return {
      ...state,
      shots: nextShots,
      winnerId: won ? playerId : null,
      currentTurnIndex: won || keepTurn ? state.currentTurnIndex : (state.currentTurnIndex + 1) % 2,
      turnCount: state.turnCount + 1,
      lastActionText: won
        ? 'Đánh chìm toàn bộ hạm đội đối phương!'
        : sunkNow
          ? `Trúng đích! Đánh chìm tàu ${hitShip.length} ô!`
          : hitShip
            ? keepTurn
              ? 'Trúng tàu! Được bắn tiếp.'
              : 'Trúng tàu!'
            : 'Bắn trượt nước.',
    };
  },

  onWindowTimeout(state: BanTauState, _windowId: string, rng: () => number): BanTauState {
    if (state.winnerId) return state;
    if (state.phase === 'place') {
      const nextReady = { ...state.readyPlaced };
      for (const id of state.playerIds) nextReady[id] = true;
      return {
        ...state,
        readyPlaced: nextReady,
        phase: 'battle',
        lastActionText: 'Hết giờ xếp tàu — tự động chốt đội hình và khai hỏa!',
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    const size = state.config.gridSize;
    const grid = state.shots[cur];
    const unhit: { row: number; col: number }[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0) unhit.push({ row: r, col: c });
      }
    }
    if (unhit.length === 0) return state;
    const pick = unhit[Math.floor(rng() * unhit.length)];
    return this.applyMove(state, cur, { type: 'fire', row: pick.row, col: pick.col });
  },

  getResult(state: BanTauState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Đánh chìm toàn bộ hạm đội' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: BanTauState, botId: string, level: BotLevel, rng: () => number): BanTauMove | null {
    if (state.phase === 'place') return { type: 'auto_place' };
    const size = state.config.gridSize;
    const grid = state.shots[botId];
    const unhit: { row: number; col: number }[] = [];
    const huntTargets: { row: number; col: number }[] = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 0) {
          unhit.push({ row: r, col: c });
          if (
            level !== 'easy' &&
            ((r > 0 && grid[r - 1][c] === 2) ||
              (r < size - 1 && grid[r + 1][c] === 2) ||
              (c > 0 && grid[r][c - 1] === 2) ||
              (c < size - 1 && grid[r][c + 1] === 2))
          ) {
            huntTargets.push({ row: r, col: c });
          }
        }
      }
    }

    if (huntTargets.length > 0) {
      const pick = huntTargets[Math.floor(rng() * huntTargets.length)];
      return { type: 'fire', row: pick.row, col: pick.col };
    }
    if (unhit.length === 0) return null;
    const pick = unhit[Math.floor(rng() * unhit.length)];
    return { type: 'fire', row: pick.row, col: pick.col };
  },

  sanitizeStateForPlayer(state: BanTauState, viewerId: string): BanTauState {
    const safeShips: Record<string, ShipPlacement[]> = {};
    for (const id of state.playerIds) {
      if (id === viewerId || state.winnerId) {
        safeShips[id] = state.ships[id];
      } else {
        const myShots = state.shots[viewerId];
        safeShips[id] = (state.ships[id] ?? []).filter((s) =>
          s.cells.every((c) => myShots?.[c.row]?.[c.col] === 2),
        );
      }
    }
    return { ...state, ships: safeShips };
  },
};

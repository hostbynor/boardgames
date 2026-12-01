export interface GridPoint {
  row: number;
  col: number;
}

export function createGrid<T>(rows: number, cols: number, fill: T): T[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

export function cloneGrid<T>(grid: readonly (readonly T[])[]): T[][] {
  return grid.map((row) => [...row]);
}

export function inBounds(rows: number, cols: number, row: number, col: number): boolean {
  return row >= 0 && row < rows && col >= 0 && col < cols;
}

const DIRECTIONS: readonly GridPoint[] = [
  { row: 0, col: 1 },
  { row: 1, col: 0 },
  { row: 1, col: 1 },
  { row: 1, col: -1 },
];

export interface LineMatch {
  cells: GridPoint[];
  blockedEnds: number;
}

/**
 * Checks whether placing `target` at (row, col) completes a contiguous line
 * of length >= `winLength`, and counts how many ends are blocked by `opponent`.
 */
export function findLineAt<T>(
  grid: readonly (readonly T[])[],
  row: number,
  col: number,
  target: T,
  winLength: number,
  emptyValue: T,
): LineMatch | null {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  for (const dir of DIRECTIONS) {
    const cells: GridPoint[] = [{ row, col }];

    let r = row + dir.row;
    let c = col + dir.col;
    while (inBounds(rows, cols, r, c) && grid[r][c] === target) {
      cells.push({ row: r, col: c });
      r += dir.row;
      c += dir.col;
    }
    const forwardBlocked = !inBounds(rows, cols, r, c) || grid[r][c] !== emptyValue ? 1 : 0;

    r = row - dir.row;
    c = col - dir.col;
    while (inBounds(rows, cols, r, c) && grid[r][c] === target) {
      cells.unshift({ row: r, col: c });
      r -= dir.row;
      c -= dir.col;
    }
    const backwardBlocked = !inBounds(rows, cols, r, c) || grid[r][c] !== emptyValue ? 1 : 0;

    if (cells.length >= winLength) {
      return { cells, blockedEnds: forwardBlocked + backwardBlocked };
    }
  }

  return null;
}

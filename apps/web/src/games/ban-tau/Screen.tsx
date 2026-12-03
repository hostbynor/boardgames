import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BanTauMove, BanTauState, ShipPlacement } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const COLS_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const SHIP_NAMES: Record<number, string> = {
  1: 'Tàu sân bay',
  2: 'Thiết giáp',
  3: 'Tuần dương',
  4: 'Tàu ngầm',
  5: 'Khu trục',
};

const PAD = 22;
const CELL = 36;

interface CellCoord {
  row: number;
  col: number;
}

interface ImpactFx {
  row: number;
  col: number;
  kind: 'hit' | 'miss' | 'sunk';
  seq: number;
}

function getShipOrientation(ship: ShipPlacement): boolean {
  return ship.cells.length <= 1 || ship.cells[0].row === ship.cells[1].row;
}

function getShipOrigin(ship: ShipPlacement): CellCoord {
  let minR = ship.cells[0]?.row ?? 0;
  let minC = ship.cells[0]?.col ?? 0;
  for (const p of ship.cells) {
    if (p.row < minR) minR = p.row;
    if (p.col < minC) minC = p.col;
  }
  return { row: minR, col: minC };
}

function buildFootprint(row: number, col: number, length: number, horizontal: boolean): CellCoord[] {
  const out: CellCoord[] = [];
  for (let i = 0; i < length; i++) {
    out.push({
      row: horizontal ? row : row + i,
      col: horizontal ? col + i : col,
    });
  }
  return out;
}

function validatePlacement(
  shipId: number,
  row: number,
  col: number,
  length: number,
  horizontal: boolean,
  ships: ShipPlacement[],
  gridSize: number,
  allowAdjacent: boolean,
): { valid: boolean; cells: CellCoord[]; blockedKeys: Set<string> } {
  const cells = buildFootprint(row, col, length, horizontal);
  const blockedKeys = new Set<string>();
  const occupied = new Set<string>();

  for (const other of ships) {
    if (other.id === shipId) continue;
    for (const p of other.cells) {
      occupied.add(`${p.row},${p.col}`);
    }
  }

  let valid = true;
  for (const p of cells) {
    if (p.row < 0 || p.row >= gridSize || p.col < 0 || p.col >= gridSize) {
      valid = false;
      blockedKeys.add(`${p.row},${p.col}`);
      continue;
    }
    if (allowAdjacent) {
      if (occupied.has(`${p.row},${p.col}`)) {
        valid = false;
        blockedKeys.add(`${p.row},${p.col}`);
      }
    } else {
      let conflict = false;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (occupied.has(`${p.row + dr},${p.col + dc}`)) {
            conflict = true;
          }
        }
      }
      if (conflict) {
        valid = false;
        blockedKeys.add(`${p.row},${p.col}`);
      }
    }
  }

  return { valid, cells, blockedKeys };
}

function isShipSunk(cells: CellCoord[], shots: number[][]): boolean {
  return cells.length > 0 && cells.every((p) => shots[p.row]?.[p.col] === 2);
}

interface WarshipSvgProps {
  shipId: number;
  length: number;
  row: number;
  col: number;
  horizontal: boolean;
  tone: 'fleet' | 'selected' | 'ghost-ok' | 'ghost-bad' | 'sunk';
  dimmed?: boolean;
}

function WarshipSvg({ shipId, length, row, col, horizontal, tone, dimmed }: WarshipSvgProps) {
  const w = length * CELL;
  const h = CELL;
  const x = PAD + col * CELL;
  const y = PAD + row * CELL;

  // Draw horizontally in local (0..w, 0..h) space, then rotate 90deg around first cell center if vertical
  const transform = horizontal
    ? `translate(${x}, ${y})`
    : `translate(${x + CELL}, ${y}) rotate(90)`;

  const hullFill =
    tone === 'ghost-ok'
      ? 'color-mix(in srgb, var(--ok) 28%, transparent)'
      : tone === 'ghost-bad'
        ? 'color-mix(in srgb, var(--rec) 28%, transparent)'
        : tone === 'sunk'
          ? 'color-mix(in srgb, var(--text) 78%, var(--bg))'
          : tone === 'selected'
            ? 'color-mix(in srgb, var(--rec) 18%, var(--text))'
            : 'var(--text)';

  const hullStroke =
    tone === 'ghost-ok'
      ? 'var(--ok)'
      : tone === 'ghost-bad'
        ? 'var(--rec)'
        : tone === 'sunk'
          ? 'var(--rec)'
          : tone === 'selected'
            ? 'var(--rec)'
            : 'var(--border-strong)';

  const detailStroke =
    tone === 'ghost-ok'
      ? 'var(--ok)'
      : tone === 'ghost-bad'
        ? 'var(--rec)'
        : tone === 'sunk'
          ? 'var(--rec)'
          : 'var(--bg)';

  const isGhost = tone === 'ghost-ok' || tone === 'ghost-bad';
  const padY = 5;
  const midY = h / 2;
  const bowX = w - 4;
  const sternX = 5;

  const isSubmarine = shipId === 4 && length === 3;
  const isCarrier = length >= 5;

  return (
    <g
      transform={transform}
      opacity={dimmed ? 0.28 : 1}
      style={{ pointerEvents: 'none' }}
      className={tone === 'sunk' ? 'nor-sunk-flash' : undefined}
    >
      {/* Hull Silhouette */}
      {isCarrier ? (
        <path
          d={`M ${sternX} ${padY + 2} L ${w - 16} ${padY} L ${bowX} ${padY + 4} L ${bowX} ${h - padY - 4} L ${w - 16} ${h - padY} L ${sternX} ${h - padY - 2} Z`}
          fill={hullFill}
          stroke={hullStroke}
          strokeWidth={isGhost ? 1.8 : 1.5}
          strokeDasharray={isGhost ? '4 2' : undefined}
        />
      ) : isSubmarine ? (
        <path
          d={`M ${sternX + 4} ${padY + 3} L ${w - 18} ${padY + 2} Q ${bowX + 1} ${midY} ${w - 18} ${h - padY - 2} L ${sternX + 4} ${h - padY - 3} Q ${sternX - 1} ${midY} ${sternX + 4} ${padY + 3} Z`}
          fill={hullFill}
          stroke={hullStroke}
          strokeWidth={isGhost ? 1.8 : 1.5}
          strokeDasharray={isGhost ? '4 2' : undefined}
        />
      ) : (
        <path
          d={`M ${sternX} ${padY + 3} L ${w - 22} ${padY + 1} L ${bowX} ${midY} L ${w - 22} ${h - padY - 1} L ${sternX} ${h - padY - 3} Z`}
          fill={hullFill}
          stroke={hullStroke}
          strokeWidth={isGhost ? 1.8 : 1.5}
          strokeDasharray={isGhost ? '4 2' : undefined}
        />
      )}

      {/* Architectural Deck Superstructure Details */}
      {isCarrier && (
        <g stroke={detailStroke} fill="none" strokeWidth="1.2" opacity={isGhost ? 0.85 : 0.9}>
          {/* Flight deck runway line */}
          <line x1={sternX + 8} y1={midY - 2} x2={bowX - 10} y2={midY - 2} strokeDasharray="6 4" />
          {/* Angled deck stripe */}
          <line x1={sternX + 14} y1={h - padY - 4} x2={w * 0.62} y2={padY + 5} strokeWidth="0.9" opacity="0.65" />
          {/* Starboard island bridge */}
          <rect x={w * 0.48} y={h - padY - 9} width="22" height="6" fill={detailStroke} opacity="0.8" />
          {/* Launch markings */}
          <line x1={bowX - 24} y1={padY + 5} x2={bowX - 24} y2={h - padY - 5} strokeWidth="0.9" opacity="0.55" />
        </g>
      )}

      {!isCarrier && isSubmarine && (
        <g stroke={detailStroke} fill="none" strokeWidth="1.2" opacity={isGhost ? 0.85 : 0.9}>
          {/* Diving planes */}
          <line x1={w * 0.66} y1={padY + 1} x2={w * 0.66} y2={h - padY - 1} strokeWidth="1.4" />
          {/* Conning tower / sail */}
          <rect x={w * 0.42} y={midY - 4} width="16" height="8" rx="3" fill={detailStroke} opacity="0.82" />
          {/* Stern rudder */}
          <line x1={sternX + 3} y1={padY + 4} x2={sternX + 3} y2={h - padY - 4} strokeWidth="1.3" />
        </g>
      )}

      {!isCarrier && !isSubmarine && (
        <g stroke={detailStroke} fill="none" strokeWidth="1.2" opacity={isGhost ? 0.85 : 0.9}>
          {/* Center bridge superstructure */}
          <rect x={w * 0.36} y={midY - 5} width={Math.max(14, w * 0.22)} height="10" />
          <rect x={w * 0.43} y={midY - 2.5} width="6" height="5" fill={detailStroke} />
          {/* Forward turret + gun barrels */}
          <circle cx={w - 24} cy={midY} r="3.6" fill={detailStroke} />
          <line x1={w - 21} y1={midY - 1.2} x2={bowX - 7} y2={midY - 1.2} strokeWidth="1.3" />
          <line x1={w - 21} y1={midY + 1.2} x2={bowX - 7} y2={midY + 1.2} strokeWidth="1.3" />
          {/* Aft turret on larger vessels */}
          {length >= 3 && (
            <>
              <circle cx={sternX + 14} cy={midY} r="3.2" fill={detailStroke} />
              <line x1={sternX + 11} y1={midY} x2={sternX + 4} y2={midY} strokeWidth="1.3" />
            </>
          )}
        </g>
      )}

      {/* Structural breach marks when sunk */}
      {tone === 'sunk' && (
        <g stroke="var(--rec)" strokeWidth="1.5" opacity="0.9">
          <line x1={w * 0.28} y1={padY} x2={w * 0.38} y2={h - padY} />
          <line x1={w * 0.64} y1={padY} x2={w * 0.56} y2={h - padY} />
        </g>
      )}
    </g>
  );
}

export function BanTauScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<BanTauState, BanTauMove>) {
  const [selectedShipId, setSelectedShipId] = useState<number>(1);
  const [horizontal, setHorizontal] = useState<boolean>(true);
  const [hoverCell, setHoverCell] = useState<CellCoord | null>(null);
  const [dragState, setDragState] = useState<{
    shipId: number;
    length: number;
    horizontal: boolean;
    grabOffset: number;
    startCell: CellCoord;
    currentCell: CellCoord;
    moved: boolean;
  } | null>(null);

  const [aim, setAim] = useState<CellCoord | null>(null);
  const [battleView, setBattleView] = useState<'attack' | 'fleet'>('attack');
  const [impacts, setImpacts] = useState<ImpactFx[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const prevShotsRef = useRef<number[][] | null>(null);
  const prevSunkRef = useRef<Set<number>>(new Set());
  const seqRef = useRef(0);

  const size = state.config.gridSize;
  const oppId = state.playerIds.find((id) => id !== viewerId)!;
  const myShips = state.ships[viewerId] ?? [];
  const oppShips = state.ships[oppId] ?? [];
  const myShots = state.shots[viewerId] ?? [];
  const oppShots = state.shots[oppId] ?? [];

  const boardPx = PAD + size * CELL + 6;

  const selectedShip = useMemo(
    () => myShips.find((s) => s.id === selectedShipId) ?? myShips[0] ?? null,
    [myShips, selectedShipId],
  );

  // Sync orientation when selecting another ship
  const handleSelectShip = useCallback(
    (ship: ShipPlacement) => {
      setSelectedShipId(ship.id);
      setHorizontal(getShipOrientation(ship));
    },
    [],
  );

  // Rotate selected ship in-place if possible, otherwise toggle preview orientation
  const handleRotate = useCallback(() => {
    const nextHoriz = !horizontal;
    setHorizontal(nextHoriz);
    if (state.phase === 'place' && !state.readyPlaced[viewerId] && selectedShip) {
      const origin = getShipOrigin(selectedShip);
      const check = validatePlacement(
        selectedShip.id,
        origin.row,
        origin.col,
        selectedShip.length,
        nextHoriz,
        myShips,
        size,
        state.config.allowAdjacentShips,
      );
      if (check.valid) {
        onMove({
          type: 'place_ship',
          shipId: selectedShip.id,
          row: origin.row,
          col: origin.col,
          horizontal: nextHoriz,
        });
      }
    }
  }, [horizontal, state.phase, state.readyPlaced, viewerId, selectedShip, myShips, size, state.config.allowAdjacentShips, onMove]);

  // Keyboard shortcut 'R' to rotate during placement
  useEffect(() => {
    if (state.phase !== 'place' || state.readyPlaced[viewerId]) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'r' || ev.key === 'R') {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
        handleRotate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.phase, state.readyPlaced, viewerId, handleRotate]);

  // Detect new hits, misses, and sunk ships during battle to trigger naval FX
  useEffect(() => {
    if (state.phase !== 'battle') {
      prevShotsRef.current = null;
      prevSunkRef.current = new Set();
      setImpacts([]);
      return;
    }

    const prev = prevShotsRef.current;
    const newlySunkIds = new Set<number>();
    for (const ship of oppShips) {
      if (isShipSunk(ship.cells, myShots) && !prevSunkRef.current.has(ship.id)) {
        newlySunkIds.add(ship.id);
      }
    }

    if (prev) {
      const added: ImpactFx[] = [];
      let hadHit = false;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const oldVal = prev[r]?.[c] ?? 0;
          const newVal = myShots[r]?.[c] ?? 0;
          if (oldVal === 0 && newVal !== 0) {
            seqRef.current += 1;
            const kind: ImpactFx['kind'] =
              newVal === 2
                ? newlySunkIds.size > 0
                  ? 'sunk'
                  : 'hit'
                : 'miss';
            if (newVal === 2) hadHit = true;
            added.push({ row: r, col: c, kind, seq: seqRef.current });
          }
        }
      }
      if (added.length > 0) {
        setImpacts((cur) => [...cur.slice(-6), ...added]);
        if (newlySunkIds.size > 0) {
          onFx?.('ĐÁNH CHÌM TÀU!', true);
        } else if (hadHit) {
          onFx?.('TRÚNG TÀU!', true);
        }
      }
    }

    prevShotsRef.current = myShots.map((row) => [...row]);
    prevSunkRef.current = new Set(oppShips.filter((s) => isShipSunk(s.cells, myShots)).map((s) => s.id));
  }, [state.phase, myShots, oppShips, size, onFx]);

  const shipAt = useCallback(
    (r: number, c: number) => myShips.find((s) => s.cells.some((p) => p.row === r && p.col === c)) ?? null,
    [myShips],
  );

  const clientToCell = useCallback(
    (clientX: number, clientY: number): CellCoord | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      const svgX = ((clientX - rect.left) / rect.width) * boardPx;
      const svgY = ((clientY - rect.top) / rect.height) * boardPx;
      const col = Math.floor((svgX - PAD) / CELL);
      const row = Math.floor((svgY - PAD) / CELL);
      if (row < 0 || row >= size || col < 0 || col >= size) return null;
      return { row, col };
    },
    [boardPx, size],
  );

  // ================= PLACEMENT PHASE =================
  if (state.phase === 'place') {
    const ready = state.readyPlaced[viewerId];

    // Compute live ghost placement preview (either dragging or hovering)
    let preview: {
      shipId: number;
      length: number;
      row: number;
      col: number;
      horizontal: boolean;
      valid: boolean;
      cells: CellCoord[];
      blockedKeys: Set<string>;
    } | null = null;

    if (!ready) {
      if (dragState) {
        const anchorRow = dragState.horizontal
          ? dragState.currentCell.row
          : dragState.currentCell.row - dragState.grabOffset;
        const anchorCol = dragState.horizontal
          ? dragState.currentCell.col - dragState.grabOffset
          : dragState.currentCell.col;
        const check = validatePlacement(
          dragState.shipId,
          anchorRow,
          anchorCol,
          dragState.length,
          dragState.horizontal,
          myShips,
          size,
          state.config.allowAdjacentShips,
        );
        preview = {
          shipId: dragState.shipId,
          length: dragState.length,
          row: anchorRow,
          col: anchorCol,
          horizontal: dragState.horizontal,
          ...check,
        };
      } else if (hoverCell && selectedShip) {
        const check = validatePlacement(
          selectedShip.id,
          hoverCell.row,
          hoverCell.col,
          selectedShip.length,
          horizontal,
          myShips,
          size,
          state.config.allowAdjacentShips,
        );
        preview = {
          shipId: selectedShip.id,
          length: selectedShip.length,
          row: hoverCell.row,
          col: hoverCell.col,
          horizontal,
          ...check,
        };
      }
    }

    const handlePointerDown = (ev: React.PointerEvent<SVGSVGElement>) => {
      if (ready) return;
      const cell = clientToCell(ev.clientX, ev.clientY);
      if (!cell) return;
      ev.currentTarget.setPointerCapture(ev.pointerId);

      const hitShip = shipAt(cell.row, cell.col);
      if (hitShip) {
        const isHoriz = getShipOrientation(hitShip);
        const origin = getShipOrigin(hitShip);
        const grabOffset = isHoriz ? cell.col - origin.col : cell.row - origin.row;
        setSelectedShipId(hitShip.id);
        setHorizontal(isHoriz);
        setDragState({
          shipId: hitShip.id,
          length: hitShip.length,
          horizontal: isHoriz,
          grabOffset,
          startCell: cell,
          currentCell: cell,
          moved: false,
        });
      } else if (selectedShip) {
        setDragState({
          shipId: selectedShip.id,
          length: selectedShip.length,
          horizontal,
          grabOffset: 0,
          startCell: cell,
          currentCell: cell,
          moved: false,
        });
      }
    };

    const handlePointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
      if (ready) return;
      const cell = clientToCell(ev.clientX, ev.clientY);
      setHoverCell(cell);
      if (dragState && cell) {
        const moved =
          dragState.moved ||
          cell.row !== dragState.startCell.row ||
          cell.col !== dragState.startCell.col;
        if (cell.row !== dragState.currentCell.row || cell.col !== dragState.currentCell.col || moved !== dragState.moved) {
          setDragState({ ...dragState, currentCell: cell, moved });
        }
      }
    };

    const handlePointerUp = (ev: React.PointerEvent<SVGSVGElement>) => {
      if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
        ev.currentTarget.releasePointerCapture(ev.pointerId);
      }
      if (!dragState || ready) {
        setDragState(null);
        return;
      }

      const cell = clientToCell(ev.clientX, ev.clientY) ?? dragState.currentCell;
      const anchorRow = dragState.horizontal ? cell.row : cell.row - dragState.grabOffset;
      const anchorCol = dragState.horizontal ? cell.col - dragState.grabOffset : cell.col;

      const hitAtStart = shipAt(dragState.startCell.row, dragState.startCell.col);
      // If user tapped a ship without dragging, keep it selected (no redundant move)
      if (!dragState.moved && hitAtStart && hitAtStart.id === dragState.shipId) {
        setDragState(null);
        return;
      }

      const check = validatePlacement(
        dragState.shipId,
        anchorRow,
        anchorCol,
        dragState.length,
        dragState.horizontal,
        myShips,
        size,
        state.config.allowAdjacentShips,
      );
      if (check.valid) {
        onMove({
          type: 'place_ship',
          shipId: dragState.shipId,
          row: anchorRow,
          col: anchorCol,
          horizontal: dragState.horizontal,
        });
      }
      setDragState(null);
    };

    return (
      <TabletopFrame
        top={
          <>
            <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
              {myShips.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`tag ${selectedShipId === s.id ? 'tag--danger' : ''}`}
                  style={{
                    cursor: ready ? 'default' : 'pointer',
                    background: selectedShipId === s.id ? 'var(--bg)' : 'var(--surface)',
                    minHeight: 32,
                  }}
                  disabled={ready}
                  onClick={() => handleSelectShip(s)}
                >
                  #{s.id}·{s.length}ô
                </button>
              ))}
            </div>
            <span className="osd">
              {selectedShip ? `${SHIP_NAMES[selectedShip.id] ?? `Tàu #${selectedShip.id}`} · Kéo thả để xếp` : 'Kéo thả tàu'}
            </span>
          </>
        }
        stage={
          <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={440}>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${boardPx} ${boardPx}`}
              width="100%"
              height="100%"
              role="application"
              aria-label="Bản đồ xếp hạm đội (kéo thả hoặc chạm để đặt tàu)"
              style={{
                display: 'block',
                border: 'var(--line) solid var(--border-strong)',
                background: 'var(--surface)',
                touchAction: 'none',
                userSelect: 'none',
                cursor: ready ? 'default' : dragState ? 'grabbing' : 'crosshair',
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => setDragState(null)}
              onPointerLeave={() => {
                if (!dragState) setHoverCell(null);
              }}
            >
              {/* Coordinate labels */}
              {Array.from({ length: size }, (_, i) => (
                <g key={`lbl-${i}`}>
                  <text
                    x={PAD + (i + 0.5) * CELL}
                    y={15}
                    textAnchor="middle"
                    fontSize="12"
                    fontFamily="var(--font-osd)"
                    fill="var(--muted)"
                  >
                    {COLS_LABELS[i] ?? i + 1}
                  </text>
                  <text
                    x={11}
                    y={PAD + (i + 0.5) * CELL + 4}
                    textAnchor="middle"
                    fontSize="12"
                    fontFamily="var(--font-osd)"
                    fill="var(--muted)"
                  >
                    {i + 1}
                  </text>
                </g>
              ))}

              {/* Sea chart background & subtle radar rings */}
              <rect
                x={PAD}
                y={PAD}
                width={size * CELL}
                height={size * CELL}
                fill="var(--bg)"
                stroke="var(--border-strong)"
                strokeWidth="1.2"
              />
              <circle
                cx={PAD + (size * CELL) / 2}
                cy={PAD + (size * CELL) / 2}
                r={size * CELL * 0.25}
                fill="none"
                stroke="var(--border)"
                strokeWidth="0.8"
                strokeDasharray="3 4"
                opacity="0.65"
              />
              <circle
                cx={PAD + (size * CELL) / 2}
                cy={PAD + (size * CELL) / 2}
                r={size * CELL * 0.44}
                fill="none"
                stroke="var(--border)"
                strokeWidth="0.8"
                strokeDasharray="3 4"
                opacity="0.65"
              />

              {/* Grid lines */}
              {Array.from({ length: size + 1 }, (_, i) => (
                <g key={`grid-${i}`} stroke="var(--border)" strokeWidth="0.9">
                  <line x1={PAD + i * CELL} y1={PAD} x2={PAD + i * CELL} y2={PAD + size * CELL} />
                  <line x1={PAD} y1={PAD + i * CELL} x2={PAD + size * CELL} y2={PAD + i * CELL} />
                </g>
              ))}

              {/* Preview cell highlights under ghost ship */}
              {preview &&
                preview.cells.map((p, idx) => {
                  if (p.row < 0 || p.row >= size || p.col < 0 || p.col >= size) return null;
                  const bad = !preview!.valid || preview!.blockedKeys.has(`${p.row},${p.col}`);
                  return (
                    <g key={`prev-cell-${idx}`}>
                      <rect
                        x={PAD + p.col * CELL + 1}
                        y={PAD + p.row * CELL + 1}
                        width={CELL - 2}
                        height={CELL - 2}
                        fill={
                          bad
                            ? 'color-mix(in srgb, var(--rec) 18%, transparent)'
                            : 'color-mix(in srgb, var(--ok) 18%, transparent)'
                        }
                        stroke={bad ? 'var(--rec)' : 'var(--ok)'}
                        strokeWidth="1.2"
                      />
                    </g>
                  );
                })}

              {/* Placed Warships */}
              {myShips.map((ship) => {
                const origin = getShipOrigin(ship);
                const isHoriz = getShipOrientation(ship);
                const isDraggingThis = dragState?.shipId === ship.id && dragState.moved;
                const isSelected = ship.id === selectedShipId;
                return (
                  <WarshipSvg
                    key={`ship-${ship.id}`}
                    shipId={ship.id}
                    length={ship.length}
                    row={origin.row}
                    col={origin.col}
                    horizontal={isHoriz}
                    tone={isSelected ? 'selected' : 'fleet'}
                    dimmed={isDraggingThis}
                  />
                );
              })}

              {/* Ghost Ship Preview */}
              {preview && (
                <g>
                  <WarshipSvg
                    shipId={preview.shipId}
                    length={preview.length}
                    row={preview.row}
                    col={preview.col}
                    horizontal={preview.horizontal}
                    tone={preview.valid ? 'ghost-ok' : 'ghost-bad'}
                  />
                  {!preview.valid &&
                    preview.cells.map((p, idx) => {
                      if (p.row < 0 || p.row >= size || p.col < 0 || p.col >= size) return null;
                      if (!preview!.blockedKeys.has(`${p.row},${p.col}`)) return null;
                      const cx = PAD + (p.col + 0.5) * CELL;
                      const cy = PAD + (p.row + 0.5) * CELL;
                      return (
                        <g key={`bad-${idx}`} stroke="var(--rec)" strokeWidth="2">
                          <line x1={cx - 6} y1={cy - 6} x2={cx + 6} y2={cy + 6} />
                          <line x1={cx + 6} y1={cy - 6} x2={cx - 6} y2={cy + 6} />
                        </g>
                      );
                    })}
                </g>
              )}
            </svg>
          </BoardViewport>
        }
        dock={
          !ready ? (
            <div className="board-action-bar">
              <button type="button" className="btn" onClick={handleRotate}>
                Xoay: {horizontal ? 'Ngang ↔' : 'Dọc ↕'}
              </button>
              <button type="button" className="btn" onClick={() => onMove({ type: 'randomize_fleet' })}>
                Ngẫu nhiên
              </button>
              <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'confirm_fleet' })}>
                Sẵn sàng
              </button>
            </div>
          ) : (
            <span className="osd">Đã chốt đội hình · Chờ đối thủ sẵn sàng...</span>
          )
        }
      />
    );
  }

  // ================= BATTLE PHASE =================
  const sunkOppShips = oppShips.filter((s) => isShipSunk(s.cells, myShots));
  const sunkCount = sunkOppShips.length;
  const myAliveShips = myShips.filter((s) => !isShipSunk(s.cells, oppShots)).length;
  const hitsCount = myShots.flat().filter((v) => v === 2).length;
  const showingFleet = battleView === 'fleet';
  const activeShots = showingFleet ? oppShots : myShots;

  const handleBattleCellClick = (r: number, c: number) => {
    if (showingFleet || !isMyTurn) return;
    const cellVal = myShots[r]?.[c] ?? 0;
    if (cellVal !== 0) return;

    if (aim?.row === r && aim?.col === c) {
      setAim(null);
      onMove({ type: 'fire', row: r, col: c });
    } else {
      setAim({ row: r, col: c });
    }
  };

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd nor-action-feed" key={state.lastActionText}>
            {state.lastActionText}
          </span>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <span className="tag tag--ok game-num">Chìm: {sunkCount}/{myShips.length || 5}</span>
            <span className="tag game-num">Tàu ta: {myAliveShips}/{myShips.length}</span>
            <span className="tag tag--danger game-num">Trúng: {hitsCount}</span>
          </div>
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={440}>
          <svg
            viewBox={`0 0 ${boardPx} ${boardPx}`}
            width="100%"
            height="100%"
            role="grid"
            aria-label={showingFleet ? 'Hạm đội của bạn' : 'Bản đồ radar mục tiêu'}
            style={{
              display: 'block',
              border: 'var(--line) solid var(--border-strong)',
              background: 'var(--surface)',
              userSelect: 'none',
            }}
          >
            {/* Coordinate labels */}
            {Array.from({ length: size }, (_, i) => (
              <g key={`blbl-${i}`}>
                <text
                  x={PAD + (i + 0.5) * CELL}
                  y={15}
                  textAnchor="middle"
                  fontSize="12"
                  fontFamily="var(--font-osd)"
                  fill="var(--muted)"
                >
                  {COLS_LABELS[i] ?? i + 1}
                </text>
                <text
                  x={11}
                  y={PAD + (i + 0.5) * CELL + 4}
                  textAnchor="middle"
                  fontSize="12"
                  fontFamily="var(--font-osd)"
                  fill="var(--muted)"
                >
                  {i + 1}
                </text>
              </g>
            ))}

            {/* Sea grid background */}
            <rect
              x={PAD}
              y={PAD}
              width={size * CELL}
              height={size * CELL}
              fill="var(--bg)"
              stroke="var(--border-strong)"
              strokeWidth="1.2"
            />
            <circle
              cx={PAD + (size * CELL) / 2}
              cy={PAD + (size * CELL) / 2}
              r={size * CELL * 0.25}
              fill="none"
              stroke="var(--border)"
              strokeWidth="0.8"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <circle
              cx={PAD + (size * CELL) / 2}
              cy={PAD + (size * CELL) / 2}
              r={size * CELL * 0.44}
              fill="none"
              stroke="var(--border)"
              strokeWidth="0.8"
              strokeDasharray="3 4"
              opacity="0.6"
            />

            {/* Grid lines */}
            {Array.from({ length: size + 1 }, (_, i) => (
              <g key={`bgrid-${i}`} stroke="var(--border)" strokeWidth="0.9">
                <line x1={PAD + i * CELL} y1={PAD} x2={PAD + i * CELL} y2={PAD + size * CELL} />
                <line x1={PAD} y1={PAD + i * CELL} x2={PAD + size * CELL} y2={PAD + i * CELL} />
              </g>
            ))}

            {/* Render ships: own fleet in fleet view, or revealed sunken enemy ships in attack view */}
            {showingFleet
              ? myShips.map((ship) => {
                  const origin = getShipOrigin(ship);
                  const sunk = isShipSunk(ship.cells, oppShots);
                  return (
                    <WarshipSvg
                      key={`myship-${ship.id}`}
                      shipId={ship.id}
                      length={ship.length}
                      row={origin.row}
                      col={origin.col}
                      horizontal={getShipOrientation(ship)}
                      tone={sunk ? 'sunk' : 'fleet'}
                    />
                  );
                })
              : sunkOppShips.map((ship) => {
                  const origin = getShipOrigin(ship);
                  return (
                    <WarshipSvg
                      key={`sunkopp-${ship.id}`}
                      shipId={ship.id}
                      length={ship.length}
                      row={origin.row}
                      col={origin.col}
                      horizontal={getShipOrientation(ship)}
                      tone="sunk"
                    />
                  );
                })}

            {/* Interactive cells, shots, impacts, and aiming reticle */}
            {Array.from({ length: size }, (_, r) =>
              Array.from({ length: size }, (_, c) => {
                const val = activeShots[r]?.[c] ?? 0;
                const x = PAD + c * CELL;
                const y = PAD + r * CELL;
                const cx = x + CELL / 2;
                const cy = y + CELL / 2;
                const isAim = !showingFleet && aim?.row === r && aim?.col === c;
                const canFire = !showingFleet && isMyTurn && val === 0;
                let latestFx: ImpactFx | undefined;
                if (!showingFleet) {
                  for (let k = impacts.length - 1; k >= 0; k--) {
                    if (impacts[k].row === r && impacts[k].col === c) {
                      latestFx = impacts[k];
                      break;
                    }
                  }
                }

                return (
                  <g
                    key={`cell-${r}-${c}`}
                    role="button"
                    aria-label={
                      showingFleet
                        ? `Hạm đội ${COLS_LABELS[c] ?? c + 1}${r + 1}`
                        : `Bắn ${COLS_LABELS[c] ?? c + 1}${r + 1}`
                    }
                    onClick={() => handleBattleCellClick(r, c)}
                    style={{ cursor: canFire ? 'pointer' : 'default' }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={CELL}
                      height={CELL}
                      fill={
                        isAim
                          ? 'color-mix(in srgb, var(--rec) 14%, transparent)'
                          : val === 2
                            ? 'color-mix(in srgb, var(--rec) 16%, transparent)'
                            : val === 1
                              ? 'color-mix(in srgb, var(--muted) 10%, transparent)'
                              : 'transparent'
                      }
                    />

                    {/* Miss: sonar ripple & splash dot */}
                    {val === 1 && (
                      <g style={{ pointerEvents: 'none' }}>
                        {latestFx && latestFx.kind === 'miss' && (
                          <circle
                            key={`rip-${latestFx.seq}`}
                            className="nor-water-ripple"
                            cx={cx}
                            cy={cy}
                            r={CELL * 0.44}
                            fill="none"
                            stroke="var(--team-2)"
                            strokeWidth="2"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={6.5}
                          fill="none"
                          stroke="var(--muted)"
                          strokeWidth="1.2"
                          strokeDasharray="2 2"
                        />
                        <circle cx={cx} cy={cy} r={2.4} fill="var(--muted)" />
                      </g>
                    )}

                    {/* Hit: burning starburst crater + shockwave burst on impact */}
                    {val === 2 && (
                      <g style={{ pointerEvents: 'none' }}>
                        {latestFx && (latestFx.kind === 'hit' || latestFx.kind === 'sunk') && (
                          <g key={`exp-${latestFx.seq}`} className="nor-explosion-burst">
                            <circle
                              cx={cx}
                              cy={cy}
                              r={CELL * 0.48}
                              fill="color-mix(in srgb, var(--rec) 32%, transparent)"
                              stroke="var(--rec)"
                              strokeWidth="2.5"
                            />
                            <polygon
                              points={`${cx},${cy - 14} ${cx + 4},${cy - 4} ${cx + 14},${cy} ${cx + 4},${cy + 4} ${cx},${cy + 14} ${cx - 4},${cy + 4} ${cx - 14},${cy} ${cx - 4},${cy - 4}`}
                              fill="var(--warn)"
                              stroke="var(--rec)"
                              strokeWidth="1.2"
                            />
                          </g>
                        )}
                        <polygon
                          points={`${cx},${cy - 9} ${cx + 3},${cy - 3} ${cx + 9},${cy} ${cx + 3},${cy + 3} ${cx},${cy + 9} ${cx - 3},${cy + 3} ${cx - 9},${cy} ${cx - 3},${cy - 3}`}
                          fill="var(--rec)"
                        />
                        <circle cx={cx} cy={cy} r={2.8} fill="var(--nga)" />
                      </g>
                    )}

                    {/* Tactical aiming reticle */}
                    {isAim && (
                      <g stroke="var(--rec)" strokeWidth="1.8" fill="none" style={{ pointerEvents: 'none' }}>
                        <path
                          d={`M ${x + 3} ${y + 9} V ${y + 3} H ${x + 9} M ${x + CELL - 9} ${y + 3} H ${x + CELL - 3} V ${y + 9} M ${x + 3} ${y + CELL - 9} V ${y + CELL - 3} H ${x + 9} M ${x + CELL - 9} ${y + CELL - 3} H ${x + CELL - 3} V ${y + CELL - 9}`}
                        />
                        <circle cx={cx} cy={cy} r="5" className="nor-pulse" />
                        <line x1={cx - 8} y1={cy} x2={cx + 8} y2={cy} strokeWidth="1" />
                        <line x1={cx} y1={cy - 8} x2={cx} y2={cy + 8} strokeWidth="1" />
                      </g>
                    )}
                  </g>
                );
              }),
            )}
          </svg>
        </BoardViewport>
      }
      dock={
        <div className="board-action-bar">
          <button
            type="button"
            className={`btn ${battleView === 'attack' ? 'btn--primary' : ''}`}
            onClick={() => setBattleView('attack')}
          >
            Radar địch
          </button>
          <button
            type="button"
            className={`btn ${battleView === 'fleet' ? 'btn--primary' : ''}`}
            onClick={() => setBattleView('fleet')}
          >
            Hạm đội ta
          </button>
          {!showingFleet && aim && isMyTurn ? (
            <>
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  onMove({ type: 'fire', row: aim.row, col: aim.col });
                  setAim(null);
                }}
              >
                Khai hỏa ({COLS_LABELS[aim.col] ?? aim.col + 1}{aim.row + 1})
              </button>
              <button type="button" className="btn" onClick={() => setAim(null)}>
                Hủy
              </button>
            </>
          ) : (
            <span className="osd" style={{ marginLeft: 4 }}>
              {showingFleet
                ? 'Đang xem tàu của bạn'
                : isMyTurn
                  ? 'Chạm ô để ngắm, chạm lần 2 để bắn'
                  : 'Đang chờ đối thủ bắn...'}
            </span>
          )}
        </div>
      }
    />
  );
}

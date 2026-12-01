import { useState } from 'react';
import type { BanTauMove, BanTauState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard, type LockedGridCell } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function BanTauScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<BanTauState, BanTauMove>) {
  const [selectedShipId, setSelectedShipId] = useState<number>(1);
  const [horizontal, setHorizontal] = useState<boolean>(true);
  const [aim, setAim] = useState<{ row: number; col: number } | null>(null);

  const size = state.config.gridSize;
  const oppId = state.playerIds.find((id) => id !== viewerId)!;
  const myShips = state.ships[viewerId] ?? [];
  const oppShips = state.ships[oppId] ?? [];
  const myShots = state.shots[viewerId] ?? [];
  const oppShots = state.shots[oppId] ?? [];

  const shipAt = (r: number, c: number) =>
    myShips.find((s) => s.cells.some((p) => p.row === r && p.col === c)) ?? null;

  const isShipSunk = (s: (typeof oppShips)[number]) =>
    s.cells.length > 0 && s.cells.every((p) => myShots[p.row]?.[p.col] === 2);

  const isOppSunkCell = (r: number, c: number) =>
    oppShips.some((s) => isShipSunk(s) && s.cells.some((p) => p.row === r && p.col === c));

  if (state.phase === 'place') {
    const ready = state.readyPlaced[viewerId];
    const placeCells: LockedGridCell[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const ship = shipAt(r, c);
        const isSelShip = ship?.id === selectedShipId;
        placeCells.push({
          key: `p-${r}-${c}`,
          ariaLabel: `Ô ${r + 1},${c + 1}`,
          selected: isSelShip,
          disabled: ready,
          onClick: () => {
            if (ready) return;
            if (ship && ship.id !== selectedShipId) {
              setSelectedShipId(ship.id);
            } else {
              onMove({ type: 'place_ship', shipId: selectedShipId, row: r, col: c, horizontal });
            }
          },
          style: {
            background: ship ? (isSelShip ? 'var(--rec)' : 'var(--text)') : 'var(--surface)',
            color: ship ? 'var(--bg)' : 'var(--muted)',
            fontSize: '0.78rem',
            fontFamily: 'var(--font-osd)',
          },
          content: ship ? `${ship.length}` : '',
        });
      }
    }

    return (
      <TabletopFrame
        top={
          <>
            <span className="osd">Xếp hạm đội · Chọn tàu rồi chạm ô</span>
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
                  onClick={() => setSelectedShipId(s.id)}
                >
                  #{s.id}·{s.length}ô
                </button>
              ))}
            </div>
          </>
        }
        stage={
          <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={440}>
            <LockedGridBoard rows={size} cols={size} cells={placeCells} ariaLabel="Xếp hạm đội" />
          </BoardViewport>
        }
        dock={
          !ready ? (
            <div className="board-action-bar">
              <button type="button" className="btn" onClick={() => setHorizontal((h) => !h)}>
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
            <span className="osd">Đã chốt đội hình · Chờ đối thủ...</span>
          )
        }
      />
    );
  }

  const sunkCount = oppShips.filter(isShipSunk).length;
  const battleCells: LockedGridCell[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = myShots[r]?.[c] ?? 0;
      const isAim = aim?.row === r && aim?.col === c;
      const sunk = cell === 2 && isOppSunkCell(r, c);
      battleCells.push({
        key: `b-${r}-${c}`,
        ariaLabel: `Bắn ${r + 1},${c + 1}`,
        selected: isAim,
        disabled: !isMyTurn || cell !== 0,
        onClick: () => {
          if (!isMyTurn || cell !== 0) return;
          if (isAim) {
            setAim(null);
            onFx?.('BẮN!');
            onMove({ type: 'fire', row: r, col: c });
          } else {
            setAim({ row: r, col: c });
          }
        },
        style: {
          background: sunk
            ? 'var(--text)'
            : cell === 2
              ? 'var(--rec)'
              : cell === 1
                ? 'var(--bg)'
                : 'var(--surface)',
          color: sunk ? 'var(--bg)' : cell === 2 ? 'var(--nga)' : isAim ? 'var(--rec)' : 'var(--muted)',
          fontFamily: 'var(--font-osd)',
          fontSize: 'clamp(0.85rem, 3.2cqi, 1.25rem)',
          cursor: isMyTurn && cell === 0 ? 'pointer' : 'default',
        },
        content: sunk ? '■' : cell === 2 ? '✕' : cell === 1 ? '·' : isAim ? '⌖' : '',
      });
    }
  }

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd">{state.lastActionText}</span>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <span className="tag tag--ok game-num">Chìm: {sunkCount}/{oppShips.length}</span>
            <span className="tag game-num">Trúng: {myShots.flat().filter((v) => v === 2).length}</span>
            <span className="tag tag--danger game-num">Bị bắn: {oppShots.flat().filter((v) => v === 2).length}</span>
          </div>
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={440}>
          <LockedGridBoard rows={size} cols={size} cells={battleCells} ariaLabel="Bản đồ radar mục tiêu" />
        </BoardViewport>
      }
      dock={
        aim && isMyTurn ? (
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onFx?.('BẮN!');
                onMove({ type: 'fire', row: aim.row, col: aim.col });
                setAim(null);
              }}
            >
              Khai hỏa ({aim.row + 1},{aim.col + 1})
            </button>
            <button type="button" className="btn" onClick={() => setAim(null)}>
              Hủy
            </button>
          </div>
        ) : (
          <span className="osd">
            {isMyTurn ? 'Chạm ô để ngắm, chạm lần 2 để khai hỏa' : 'Chờ đối thủ bắn...'}
          </span>
        )
      }
    />
  );
}

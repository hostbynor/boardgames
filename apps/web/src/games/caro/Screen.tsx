import { useState } from 'react';
import type { CaroMove, CaroState } from '@boardgames/game-core';
import type { PlayerSlot } from '@boardgames/protocol';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';

export interface GameScreenProps<TState = unknown, TMove = unknown> {
  state: TState;
  players: PlayerSlot[];
  viewerId: string;
  isMyTurn: boolean;
  onMove: (move: TMove) => void;
  onFx?: (text: string, shake?: boolean) => void;
}

function CaroMark({ kind, won, animate }: { kind: 1 | 2; won: boolean; animate?: boolean }) {
  const stroke = won ? 'var(--bg)' : kind === 1 ? 'var(--team-1)' : 'var(--team-2)';
  return (
    <svg
      viewBox="0 0 24 24"
      width="76%"
      height="76%"
      className={animate ? 'nor-piece-enter' : undefined}
      aria-hidden="true"
    >
      {kind === 1 ? (
        <path d="M5 5 L19 19 M19 5 L5 19" stroke={stroke} strokeWidth="2.6" strokeLinecap="square" />
      ) : (
        <circle cx="12" cy="12" r="7.2" fill="none" stroke={stroke} strokeWidth="2.4" />
      )}
    </svg>
  );
}

export function CaroScreen({ state, isMyTurn, onMove }: GameScreenProps<CaroState, CaroMove>) {
  const [preview, setPreview] = useState<{ row: number; col: number } | null>(null);
  const [confirmTouch, setConfirmTouch] = useState(true);
  const size = state.board.length;

  const isWinCell = (r: number, c: number) =>
    state.winningLine.some((p) => p.row === r && p.col === c);

  const handleCellClick = (row: number, col: number) => {
    if (!isMyTurn || state.swapPhase === 'choose_side' || state.board[row][col] !== 0) return;
    if (confirmTouch) {
      if (preview && preview.row === row && preview.col === col) {
        onMove({ row, col });
        setPreview(null);
      } else {
        setPreview({ row, col });
      }
    } else {
      onMove({ row, col });
    }
  };

  const cells = state.board.flatMap((rowArr, r) =>
    rowArr.map((cell, c) => {
      const isPreview = preview?.row === r && preview?.col === c;
      const isLast = state.lastMove?.row === r && state.lastMove?.col === c;
      const won = isWinCell(r, c);
      return {
        key: `${r}-${c}`,
        ariaLabel: `Ô ${r + 1},${c + 1}`,
        disabled: !isMyTurn || state.swapPhase === 'choose_side' || cell !== 0,
        selected: isPreview,
        highlight: isLast && !won,
        background: won
          ? 'var(--text)'
          : isLast
            ? 'color-mix(in srgb, var(--ok) 14%, var(--bg))'
            : undefined,
        color: won ? 'var(--bg)' : cell === 1 ? 'var(--team-1)' : 'var(--team-2)',
        onClick: () => handleCellClick(r, c),
        content:
          cell === 1 || cell === 2 ? (
            <CaroMark kind={cell} won={won} animate={isLast} />
          ) : isPreview ? (
            <span className="nor-pulse" style={{ color: 'var(--rec)', fontSize: '0.85em' }}>⌖</span>
          ) : (
            ''
          ),
      };
    }),
  );

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd game-num">
            {size}×{size} · Nước {state.moveCount} · {state.lastActionText}
          </span>
          <label className="row" style={{ fontSize: 'var(--text-xs)', cursor: 'pointer', gap: 6, flexShrink: 0, minHeight: 36 }}>
            <input
              type="checkbox"
              checked={confirmTouch}
              style={{ width: 16, height: 16, accentColor: 'var(--rec)' }}
              onChange={(e) => {
                setConfirmTouch(e.target.checked);
                setPreview(null);
              }}
            />
            <span>Chạm 2 lần</span>
          </label>
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={540}>
          <LockedGridBoard rows={size} cols={size} cells={cells} ariaLabel="Bàn Cờ Caro" />
        </BoardViewport>
      }
      popover={
        state.swapPhase === 'choose_side' && isMyTurn ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Luật swap1 — Chọn quân cầm</span>
            <div className="row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onMove({ type: 'swap_choose', takeSecondPlayer: false })}
              >
                Cầm O (đi tiếp)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onMove({ type: 'swap_choose', takeSecondPlayer: true })}
              >
                Đổi sang X
              </button>
            </div>
          </div>
        ) : null
      }
      dock={
        preview && isMyTurn ? (
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onMove(preview);
                setPreview(null);
              }}
            >
              Đặt ({preview.row + 1}, {preview.col + 1})
            </button>
            <button type="button" className="btn" onClick={() => setPreview(null)}>
              Hủy
            </button>
          </div>
        ) : (
          <span className="osd">
            {isMyTurn ? 'Lượt của bạn — chạm ô để đánh' : 'Đang chờ đối thủ...'}
          </span>
        )
      }
    />
  );
}

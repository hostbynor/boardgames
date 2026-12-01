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
        background: won ? 'var(--text)' : isLast ? 'var(--bg)' : undefined,
        color: won ? 'var(--bg)' : cell === 1 ? 'var(--team-1)' : 'var(--team-2)',
        onClick: () => handleCellClick(r, c),
        content: cell === 1 ? 'X' : cell === 2 ? 'O' : isPreview ? '?' : '',
      };
    }),
  );

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd">
            Bàn {size}×{size} · Nước {state.moveCount} · {state.lastActionText}
          </span>
          <label className="row" style={{ fontSize: 'var(--text-xs)', cursor: 'pointer', gap: 6, flexShrink: 0 }}>
            <input
              type="checkbox"
              checked={confirmTouch}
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
            <span className="osd rec">Luật swap1 — Chọn bên của bạn</span>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'swap_choose', takeSecondPlayer: false })}>
                Cầm O (đi tiếp)
              </button>
              <button type="button" className="btn" onClick={() => onMove({ type: 'swap_choose', takeSecondPlayer: true })}>
                Đổi sang X
              </button>
            </div>
          </div>
        ) : null
      }
      dock={
        preview && isMyTurn ? (
          <>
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
          </>
        ) : (
          <span className="osd">
            {isMyTurn ? 'Lượt của bạn — chạm ô để đánh' : 'Đang chờ đối thủ...'}
          </span>
        )
      }
    />
  );
}

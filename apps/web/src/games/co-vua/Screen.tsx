import { useMemo, useState } from 'react';
import { getLegalChessMoves, type ChessMove, type ChessPieceType, type ChessState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard, type LockedGridCell } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const GLYPH: Record<string, string> = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

export function CoVuaScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<ChessState, ChessMove>) {
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [promoPending, setPromoPending] = useState<ChessMove | null>(null);

  const mySeat = state.playerIds.indexOf(viewerId);
  const flip = mySeat === 1;

  const legalMoves = useMemo(() => (isMyTurn ? getLegalChessMoves(state, state.turn) : []), [state, isMyTurn]);
  const targetsForSelected = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.fromRow === selected[0] && m.fromCol === selected[1]);
  }, [legalMoves, selected]);

  const handleSquareClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    const match = targetsForSelected.find((m) => m.toRow === r && m.toCol === c);
    if (match) {
      const piece = state.board[match.fromRow][match.fromCol];
      if (piece?.type === 'P' && (r === 0 || r === 7)) {
        setPromoPending(match);
      } else {
        if (state.board[r][c]) onFx?.('ĂN QUÂN!');
        onMove(match);
      }
      setSelected(null);
      return;
    }

    const p = state.board[r][c];
    if (p && p.color === state.turn) {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  };

  const rows = flip ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const cols = flip ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const cells: LockedGridCell[] = [];
  for (const r of rows) {
    for (const c of cols) {
      const p = state.board[r][c];
      const isDark = (r + c) % 2 === 1;
      const isSel = selected?.[0] === r && selected?.[1] === c;
      const isTarget = targetsForSelected.some((m) => m.toRow === r && m.toCol === c);
      const isLast =
        (state.lastMove?.fromRow === r && state.lastMove?.fromCol === c) ||
        (state.lastMove?.toRow === r && state.lastMove?.toCol === c);

      cells.push({
        key: `${r}-${c}`,
        ariaLabel: `Ô ${r + 1},${c + 1}`,
        selected: isSel,
        disabled: !isMyTurn && !p && !isTarget,
        onClick: () => handleSquareClick(r, c),
        style: {
          background: isLast
            ? 'color-mix(in srgb, var(--rec) 18%, var(--surface))'
            : isDark
              ? 'color-mix(in srgb, var(--text) 16%, var(--bg))'
              : 'var(--surface)',
          color: 'var(--text)',
          fontSize: 'clamp(1.25rem, 5.2cqi, 2.5rem)',
          lineHeight: 1,
          cursor: isMyTurn ? 'pointer' : 'default',
        },
        content: (
          <span style={{ position: 'relative', display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}>
            {p ? GLYPH[`${p.color}${p.type}`] : ''}
            {isTarget && (
              <span
                style={{
                  position: 'absolute',
                  inset: p ? 3 : '34%',
                  borderRadius: '50%',
                  border: p ? '2px solid var(--rec)' : 'none',
                  background: p ? 'transparent' : 'var(--rec)',
                  pointerEvents: 'none',
                }}
              />
            )}
          </span>
        ),
      });
    }
  }

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span className="osd">{state.lastActionText}</span>
          {state.inCheck && <span className="tag tag--danger">CHIẾU!</span>}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={520}>
          <LockedGridBoard rows={8} cols={8} cells={cells} ariaLabel="Bàn Cờ Vua" />
        </BoardViewport>
      }
      dock={
        <span className="osd">{isMyTurn ? 'Chạm quân để xem nước đi hợp lệ' : 'Chờ đối thủ...'}</span>
      }
      popover={
        promoPending ? (
          <div className="board-action-bar" style={{ background: 'var(--bg)', padding: 'var(--s2) var(--s3)', border: 'var(--line) solid var(--border-strong)' }}>
            <span className="osd">Phong cấp:</span>
            {(['Q', 'R', 'B', 'N'] as ChessPieceType[]).map((pt) => (
              <button
                key={pt}
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  onMove({ ...promoPending, promoteTo: pt as 'Q' | 'R' | 'B' | 'N' });
                  setPromoPending(null);
                }}
              >
                {GLYPH[`${state.turn}${pt}`]}
              </button>
            ))}
          </div>
        ) : undefined
      }
    />
  );
}

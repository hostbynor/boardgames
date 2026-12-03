import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getLegalChessMoves, type ChessMove, type ChessPieceType, type ChessState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard, type LockedGridCell } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { ChessPieceSvg, type ChessPieceCode } from '../../skins/pieces.art';
import type { GameScreenProps } from '../caro/Screen';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PROMO_NAMES: Record<'Q' | 'R' | 'B' | 'N', string> = {
  Q: 'Hậu',
  R: 'Xe',
  B: 'Tượng',
  N: 'Mã',
};

function countPieces(board: ChessState['board']): number {
  let n = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c]) n++;
    }
  }
  return n;
}

export function CoVuaScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<ChessState, ChessMove>) {
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [promoPending, setPromoPending] = useState<ChessMove | null>(null);
  const [captureFx, setCaptureFx] = useState<{ row: number; col: number; seq: number } | null>(null);

  const pieceCount = useMemo(() => countPieces(state.board), [state.board]);
  const prevCountRef = useRef(pieceCount);
  const moveSeqRef = useRef(0);

  useEffect(() => {
    if (pieceCount < prevCountRef.current && state.lastMove) {
      moveSeqRef.current += 1;
      setCaptureFx({ row: state.lastMove.toRow, col: state.lastMove.toCol, seq: moveSeqRef.current });
      onFx?.('ĂN QUÂN!', true);
    }
    prevCountRef.current = pieceCount;
  }, [pieceCount, state.lastMove, onFx]);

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
  const toDispR = (r: number) => (flip ? 7 - r : r);
  const toDispC = (c: number) => (flip ? 7 - c : c);

  const cells: LockedGridCell[] = [];
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri];
    for (let ci = 0; ci < cols.length; ci++) {
      const c = cols[ci];
      const p = state.board[r][c];
      const isDark = (r + c) % 2 === 1;
      const isSel = selected?.[0] === r && selected?.[1] === c;
      const isTarget = targetsForSelected.some((m) => m.toRow === r && m.toCol === c);
      const isKingInCheck = state.inCheck && p?.type === 'K' && p.color === state.turn;
      const isArrived = state.lastMove?.toRow === r && state.lastMove?.toCol === c;
      const isOrigin = state.lastMove?.fromRow === r && state.lastMove?.fromCol === c;
      const isLast = isArrived || isOrigin;
      const isCaptureHere = captureFx?.row === r && captureFx?.col === c && isArrived;

      const showRank = ci === 0;
      const showFile = ri === 7;
      const coordColor = 'var(--muted)';

      let glideStyle: CSSProperties | undefined;
      if (isArrived && state.lastMove) {
        const dx = toDispC(state.lastMove.fromCol) - toDispC(state.lastMove.toCol);
        const dy = toDispR(state.lastMove.fromRow) - toDispR(state.lastMove.toRow);
        glideStyle = {
          '--slide-x': `calc(${dx} * (100% + 2px))`,
          '--slide-y': `calc(${dy} * (100% + 2px))`,
        } as CSSProperties;
      }

      cells.push({
        key: `${r}-${c}`,
        ariaLabel: `Ô ${r + 1},${c + 1}`,
        selected: isSel || isKingInCheck,
        disabled: !isMyTurn && !p && !isTarget,
        onClick: () => handleSquareClick(r, c),
        style: {
          background: isKingInCheck
            ? 'color-mix(in srgb, var(--rec) 26%, var(--surface))'
            : isLast
              ? 'color-mix(in srgb, var(--warn) 22%, var(--surface))'
              : isDark
                ? 'color-mix(in srgb, var(--text) 16%, var(--bg))'
                : 'var(--surface)',
          color: 'var(--text)',
          cursor: isMyTurn ? 'pointer' : 'default',
          overflow: isArrived ? 'visible' : 'hidden',
          zIndex: isArrived ? 10 : undefined,
        },
        content: (
          <span style={{ position: 'relative', display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}>
            {showRank && (
              <span
                style={{
                  position: 'absolute',
                  top: 2,
                  left: 3,
                  fontSize: 'clamp(0.55rem, 2cqi, 0.78rem)',
                  fontFamily: 'var(--font-osd)',
                  color: coordColor,
                  lineHeight: 1,
                }}
              >
                {8 - r}
              </span>
            )}
            {showFile && (
              <span
                style={{
                  position: 'absolute',
                  bottom: 2,
                  right: 3,
                  fontSize: 'clamp(0.55rem, 2cqi, 0.78rem)',
                  fontFamily: 'var(--font-osd)',
                  color: coordColor,
                  lineHeight: 1,
                }}
              >
                {FILES[c]}
              </span>
            )}
            {isCaptureHere && (
              <span
                key={`cap-${captureFx.seq}`}
                className="nor-capture-ring"
                style={{
                  position: 'absolute',
                  inset: '8%',
                  borderRadius: '50%',
                  border: '3px solid var(--rec)',
                  background: 'color-mix(in srgb, var(--rec) 24%, transparent)',
                }}
              />
            )}
            {p && (
              <span
                key={isArrived && state.lastMove ? `arr-${state.lastMove.fromRow}-${state.lastMove.fromCol}-${r}-${c}-${pieceCount}` : 'stay'}
                className={isArrived ? 'nor-piece-glide' : undefined}
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  width: '100%',
                  height: '100%',
                  ...glideStyle,
                }}
              >
                <ChessPieceSvg type={p.type as ChessPieceCode} color={p.color} />
              </span>
            )}
            {isTarget && (
              <span
                className="nor-pulse"
                style={{
                  position: 'absolute',
                  inset: p ? 4 : '36%',
                  borderRadius: '50%',
                  border: p ? '2.5px solid var(--rec)' : 'none',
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
        <>
          <span className="osd">
            {state.turn === 'w' ? 'Lượt Trắng' : 'Lượt Đen'} · {state.lastActionText}
          </span>
          {state.inCheck && <span className="tag tag--danger">CHIẾU!</span>}
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={520}>
          <LockedGridBoard rows={8} cols={8} cells={cells} ariaLabel="Bàn Cờ Vua" />
        </BoardViewport>
      }
      dock={
        <span className="osd">
          {isMyTurn ? 'Chạm quân cờ để xem nước đi hợp lệ' : 'Đang chờ đối thủ...'}
        </span>
      }
      popover={
        promoPending ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Chọn quân phong cấp</span>
            <div className="board-action-bar">
              {(['Q', 'R', 'B', 'N'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  className="btn"
                  aria-label={`Phong cấp ${PROMO_NAMES[pt]}`}
                  style={{ width: 54, height: 54, padding: 4 }}
                  onClick={() => {
                    onMove({ ...promoPending, promoteTo: pt as ChessPieceType as 'Q' | 'R' | 'B' | 'N' });
                    setPromoPending(null);
                  }}
                >
                  <ChessPieceSvg type={pt} color={state.turn} />
                </button>
              ))}
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getLegalXiangqiMoves, type CoTuongMove, type CoTuongState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const LABEL: Record<string, string> = {
  rG: '帥', rA: '仕', rE: '相', rH: '傌', rR: '俥', rC: '炮', rS: '兵',
  bG: '將', bA: '士', bE: '象', bH: '馬', bR: '車', bC: '砲', bS: '卒',
};

const CELL = 40;
const BOARD_W = CELL * 9;
const BOARD_H = CELL * 10;

// Standard Xiangqi registration cross marks (cannon & soldier starting points)
const MARK_POINTS: [number, number][] = [
  [2, 1], [2, 7],
  [7, 1], [7, 7],
  [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
  [6, 0], [6, 2], [6, 4], [6, 6], [6, 8],
];

function countXiangqiPieces(board: CoTuongState['board']): number {
  let n = 0;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c]) n++;
    }
  }
  return n;
}

function CrossMark({ r, c }: { r: number; c: number }) {
  const cx = (c + 0.5) * CELL;
  const cy = (r + 0.5) * CELL;
  const g = 3.5;
  const l = 5;
  const parts: string[] = [];
  if (c > 0) {
    parts.push(`M${cx - g - l} ${cy - g} H${cx - g} V${cy - g - l}`);
    parts.push(`M${cx - g - l} ${cy + g} H${cx - g} V${cy + g + l}`);
  }
  if (c < 8) {
    parts.push(`M${cx + g + l} ${cy - g} H${cx + g} V${cy - g - l}`);
    parts.push(`M${cx + g + l} ${cy + g} H${cx + g} V${cy + g + l}`);
  }
  return <path d={parts.join(' ')} fill="none" stroke="var(--border-strong)" strokeWidth="1" />;
}

export function CoTuongScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<CoTuongState, CoTuongMove>) {
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [captureFx, setCaptureFx] = useState<{ row: number; col: number; seq: number } | null>(null);

  const pieceCount = useMemo(() => countXiangqiPieces(state.board), [state.board]);
  const prevCountRef = useRef(pieceCount);
  const seqRef = useRef(0);
  const lastMove = (state as CoTuongState & { lastMove?: CoTuongMove | null }).lastMove;

  useEffect(() => {
    if (pieceCount < prevCountRef.current && lastMove) {
      seqRef.current += 1;
      setCaptureFx({ row: lastMove.toRow, col: lastMove.toCol, seq: seqRef.current });
      onFx?.('ĂN QUÂN!', true);
    }
    prevCountRef.current = pieceCount;
  }, [pieceCount, lastMove, onFx]);

  const flip = state.playerIds.indexOf(viewerId) === 1;

  const legalMoves = useMemo(() => (isMyTurn ? getLegalXiangqiMoves(state.board, state.turn) : []), [state, isMyTurn]);
  const targets = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.fromRow === selected[0] && m.fromCol === selected[1]);
  }, [legalMoves, selected]);

  const handlePointClick = (r: number, c: number) => {
    if (!isMyTurn) return;
    const match = targets.find((m) => m.toRow === r && m.toCol === c);
    if (match) {
      onMove(match);
      setSelected(null);
      return;
    }
    const p = state.board[r][c];
    if (p && p.color === state.turn) setSelected([r, c]);
    else setSelected(null);
  };

  const displayR = (r: number) => (flip ? 9 - r : r);
  const displayC = (c: number) => (flip ? 8 - c : c);

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd">
            {state.turn === 'r' ? 'Lượt Đỏ' : 'Lượt Đen'} · {state.lastActionText}
          </span>
          {state.inCheck && <span className="tag tag--danger">CHIẾU TƯỚNG!</span>}
        </>
      }
      stage={
        <BoardViewport aspectWidth={9} aspectHeight={10} maxWidth={460}>
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
            style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--surface)' }}
            aria-label="Bàn Cờ Tướng"
          >
            {/* Outer architectural double border */}
            <rect
              x={CELL * 0.35}
              y={CELL * 0.35}
              width={BOARD_W - CELL * 0.7}
              height={BOARD_H - CELL * 0.7}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="1.5"
            />
            {/* River subtle fill */}
            <rect x={CELL * 0.5} y={4.5 * CELL} width={BOARD_W - CELL} height={CELL} fill="var(--bg)" />

            {/* Horizontal lines */}
            {Array.from({ length: 10 }, (_, r) => (
              <line
                key={`hr-${r}`}
                x1={CELL * 0.5}
                y1={(r + 0.5) * CELL}
                x2={BOARD_W - CELL * 0.5}
                y2={(r + 0.5) * CELL}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
            ))}
            {/* Vertical lines split at river */}
            {Array.from({ length: 9 }, (_, c) => (
              <g key={`vc-${c}`}>
                <line
                  x1={(c + 0.5) * CELL}
                  y1={CELL * 0.5}
                  x2={(c + 0.5) * CELL}
                  y2={c === 0 || c === 8 ? BOARD_H - CELL * 0.5 : 4.5 * CELL}
                  stroke="var(--border-strong)"
                  strokeWidth="1"
                />
                {c > 0 && c < 8 && (
                  <line
                    x1={(c + 0.5) * CELL}
                    y1={5.5 * CELL}
                    x2={(c + 0.5) * CELL}
                    y2={BOARD_H - CELL * 0.5}
                    stroke="var(--border-strong)"
                    strokeWidth="1"
                  />
                )}
              </g>
            ))}

            {/* Palace diagonals */}
            <line x1={3.5 * CELL} y1={0.5 * CELL} x2={5.5 * CELL} y2={2.5 * CELL} stroke="var(--border-strong)" strokeWidth="1" />
            <line x1={5.5 * CELL} y1={0.5 * CELL} x2={3.5 * CELL} y2={2.5 * CELL} stroke="var(--border-strong)" strokeWidth="1" />
            <line x1={3.5 * CELL} y1={7.5 * CELL} x2={5.5 * CELL} y2={9.5 * CELL} stroke="var(--border-strong)" strokeWidth="1" />
            <line x1={5.5 * CELL} y1={7.5 * CELL} x2={3.5 * CELL} y2={9.5 * CELL} stroke="var(--border-strong)" strokeWidth="1" />

            {/* Cannon & Soldier point marks */}
            {MARK_POINTS.map(([mr, mc]) => (
              <CrossMark key={`mk-${mr}-${mc}`} r={displayR(mr)} c={displayC(mc)} />
            ))}

            <text
              x={BOARD_W / 2}
              y={5.14 * CELL}
              textAnchor="middle"
              fontSize={CELL * 0.38}
              fill="var(--muted)"
              fontFamily="var(--font-serif)"
              letterSpacing="4"
            >
              SỞ HÀ · HÁN GIỚI
            </text>

            {/* Last move bracket markers */}
            {lastMove &&
              [
                [lastMove.fromRow, lastMove.fromCol],
                [lastMove.toRow, lastMove.toCol],
              ].map(([lr, lc], idx) => {
                const lx = displayC(lc) * CELL + 3;
                const ly = displayR(lr) * CELL + 3;
                return (
                  <rect
                    key={`lm-${idx}`}
                    x={lx}
                    y={ly}
                    width={CELL - 6}
                    height={CELL - 6}
                    fill="none"
                    stroke="var(--ok)"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                );
              })}

            {/* Capture shockwave ring */}
            {captureFx && lastMove && captureFx.row === lastMove.toRow && captureFx.col === lastMove.toCol && (
              <circle
                key={`cap-${captureFx.seq}`}
                className="nor-capture-ring"
                cx={(displayC(captureFx.col) + 0.5) * CELL}
                cy={(displayR(captureFx.row) + 0.5) * CELL}
                r={CELL * 0.48}
                fill="color-mix(in srgb, var(--rec) 24%, transparent)"
                stroke="var(--rec)"
                strokeWidth="3"
              />
            )}

            {/* Stationary pieces & hit zones */}
            {state.board.map((rowArr, r) =>
              rowArr.map((p, c) => {
                const dr = displayR(r);
                const dc = displayC(c);
                const cx = (dc + 0.5) * CELL;
                const cy = (dr + 0.5) * CELL;
                const isSel = selected?.[0] === r && selected?.[1] === c;
                const isTarget = targets.some((m) => m.toRow === r && m.toCol === c);
                const isGeneralCheck = state.inCheck && p?.type === 'G' && p.color === state.turn;
                const isArrived = lastMove?.toRow === r && lastMove?.toCol === c;
                const pieceColor = p?.color === 'r' ? 'var(--team-1)' : 'var(--text)';

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => handlePointClick(r, c)}
                    style={{ cursor: isMyTurn ? 'pointer' : 'default' }}
                  >
                    <rect x={dc * CELL} y={dr * CELL} width={CELL} height={CELL} fill="transparent" />
                    {p && !isArrived && (
                      <g>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.43}
                          fill={isGeneralCheck ? 'color-mix(in srgb, var(--rec) 18%, var(--bg))' : 'var(--bg)'}
                          stroke={isSel || isGeneralCheck ? 'var(--rec)' : pieceColor}
                          strokeWidth={isSel || isGeneralCheck ? 2.4 : 1.6}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.35}
                          fill="none"
                          stroke={pieceColor}
                          strokeWidth="0.7"
                          opacity="0.7"
                        />
                        <text
                          x={cx}
                          y={cy + CELL * 0.16}
                          textAnchor="middle"
                          fontSize={CELL * 0.45}
                          fill={pieceColor}
                          fontFamily="var(--font-serif)"
                          fontWeight="500"
                        >
                          {LABEL[`${p.color}${p.type}`]}
                        </text>
                      </g>
                    )}
                    {isTarget && (
                      <circle
                        className="nor-pulse"
                        cx={cx}
                        cy={cy}
                        r={p ? CELL * 0.46 : CELL * 0.15}
                        fill={p ? 'none' : 'var(--rec)'}
                        stroke="var(--rec)"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                );
              }),
            )}

            {/* Moving/Arrived piece rendered on top layer so it glides cleanly over other pieces */}
            {lastMove && (() => {
              const r = lastMove.toRow;
              const c = lastMove.toCol;
              const p = state.board[r]?.[c];
              if (!p) return null;
              const dr = displayR(r);
              const dc = displayC(c);
              const cx = (dc + 0.5) * CELL;
              const cy = (dr + 0.5) * CELL;
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isGeneralCheck = state.inCheck && p.type === 'G' && p.color === state.turn;
              const pieceColor = p.color === 'r' ? 'var(--team-1)' : 'var(--text)';
              const dx = (displayC(lastMove.fromCol) - dc) * CELL;
              const dy = (displayR(lastMove.fromRow) - dr) * CELL;
              const glideStyle = {
                '--slide-x': `${dx}px`,
                '--slide-y': `${dy}px`,
              } as CSSProperties;

              return (
                <g
                  key={`arr-${r}-${c}-${lastMove.fromRow}-${lastMove.fromCol}-${pieceCount}`}
                  className="nor-piece-glide"
                  style={{ ...glideStyle, cursor: isMyTurn ? 'pointer' : 'default' }}
                  onClick={() => handlePointClick(r, c)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL * 0.43}
                    fill={isGeneralCheck ? 'color-mix(in srgb, var(--rec) 18%, var(--bg))' : 'var(--bg)'}
                    stroke={isSel || isGeneralCheck ? 'var(--rec)' : pieceColor}
                    strokeWidth={isSel || isGeneralCheck ? 2.4 : 1.6}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL * 0.35}
                    fill="none"
                    stroke={pieceColor}
                    strokeWidth="0.7"
                    opacity="0.7"
                  />
                  <text
                    x={cx}
                    y={cy + CELL * 0.16}
                    textAnchor="middle"
                    fontSize={CELL * 0.45}
                    fill={pieceColor}
                    fontFamily="var(--font-serif)"
                    fontWeight="500"
                  >
                    {LABEL[`${p.color}${p.type}`]}
                  </text>
                </g>
              );
            })()}
          </svg>
        </BoardViewport>
      }
      dock={
        <span className="osd">
          {selected && state.board[selected[0]][selected[1]]
            ? `Đang chọn ${LABEL[`${state.board[selected[0]][selected[1]]!.color}${state.board[selected[0]][selected[1]]!.type}`]} — chạm chấm đỏ để đi`
            : isMyTurn
              ? 'Chạm quân cờ để xem nước đi hợp lệ'
              : 'Đang chờ đối thủ...'}
        </span>
      }
    />
  );
}

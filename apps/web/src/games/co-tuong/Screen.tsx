import { useMemo, useState } from 'react';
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

export function CoTuongScreen({ state, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<CoTuongState, CoTuongMove>) {
  const [selected, setSelected] = useState<[number, number] | null>(null);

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
      if (state.board[r][c]) onFx?.('ĂN QUÂN!');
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
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span className="osd">{state.lastActionText}</span>
          {state.inCheck && <span className="tag tag--danger">CHIẾU TƯỚNG!</span>}
        </div>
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
            {Array.from({ length: 10 }, (_, r) => (
              <line
                key={`hr-${r}`}
                x1={CELL * 0.5}
                y1={(r + 0.5) * CELL}
                x2={BOARD_W - CELL * 0.5}
                y2={(r + 0.5) * CELL}
                stroke="var(--border-strong)"
              />
            ))}
            {Array.from({ length: 9 }, (_, c) => (
              <g key={`vc-${c}`}>
                <line
                  x1={(c + 0.5) * CELL}
                  y1={CELL * 0.5}
                  x2={(c + 0.5) * CELL}
                  y2={c === 0 || c === 8 ? BOARD_H - CELL * 0.5 : 4.5 * CELL}
                  stroke="var(--border-strong)"
                />
                {c > 0 && c < 8 && (
                  <line
                    x1={(c + 0.5) * CELL}
                    y1={5.5 * CELL}
                    x2={(c + 0.5) * CELL}
                    y2={BOARD_H - CELL * 0.5}
                    stroke="var(--border-strong)"
                  />
                )}
              </g>
            ))}
            <line x1={3.5 * CELL} y1={0.5 * CELL} x2={5.5 * CELL} y2={2.5 * CELL} stroke="var(--border-strong)" />
            <line x1={5.5 * CELL} y1={0.5 * CELL} x2={3.5 * CELL} y2={2.5 * CELL} stroke="var(--border-strong)" />
            <line x1={3.5 * CELL} y1={7.5 * CELL} x2={5.5 * CELL} y2={9.5 * CELL} stroke="var(--border-strong)" />
            <line x1={5.5 * CELL} y1={7.5 * CELL} x2={3.5 * CELL} y2={9.5 * CELL} stroke="var(--border-strong)" />
            <text x={BOARD_W / 2} y={5.15 * CELL} textAnchor="middle" fontSize={CELL * 0.42} fill="var(--muted)" fontFamily="var(--font-serif)">
              SỞ HÀ · HÁN GIỚI
            </text>

            {state.board.map((rowArr, r) =>
              rowArr.map((p, c) => {
                const dr = displayR(r);
                const dc = displayC(c);
                const cx = (dc + 0.5) * CELL;
                const cy = (dr + 0.5) * CELL;
                const isSel = selected?.[0] === r && selected?.[1] === c;
                const isTarget = targets.some((m) => m.toRow === r && m.toCol === c);

                return (
                  <g key={`${r}-${c}`} onClick={() => handlePointClick(r, c)} style={{ cursor: isMyTurn ? 'pointer' : 'default' }}>
                    <rect x={dc * CELL} y={dr * CELL} width={CELL} height={CELL} fill="transparent" />
                    {p && (
                      <>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={CELL * 0.42}
                          fill="var(--bg)"
                          stroke={isSel ? 'var(--rec)' : p.color === 'r' ? 'var(--team-1)' : 'var(--text)'}
                          strokeWidth={isSel ? 2.5 : 1.5}
                        />
                        <text
                          x={cx}
                          y={cy + CELL * 0.16}
                          textAnchor="middle"
                          fontSize={CELL * 0.46}
                          fill={p.color === 'r' ? 'var(--team-1)' : 'var(--text)'}
                          fontWeight="500"
                        >
                          {LABEL[`${p.color}${p.type}`]}
                        </text>
                      </>
                    )}
                    {isTarget && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={p ? CELL * 0.44 : CELL * 0.16}
                        fill={p ? 'none' : 'var(--rec)'}
                        stroke="var(--rec)"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                );
              }),
            )}
          </svg>
        </BoardViewport>
      }
      dock={<span className="osd">{isMyTurn ? 'Chạm quân để đi' : 'Chờ đối thủ...'}</span>}
    />
  );
}

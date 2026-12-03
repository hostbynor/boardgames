import type { CoCaNguaMove, CoCaNguaState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

// Exact 56-cell clockwise cross track on a 15x15 grid (0..14).
// Each quadrant = 14 cells; index 55/13/27/41 lands directly at each player's home ladder gate!
const CROSS_TRACK_56: [number, number][] = [
  // Quadrant 0: Seat 0 start (8,0) -> down -> right -> Seat 1 gate (14,7)
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7],
  // Quadrant 1: Seat 1 start (14,8) -> left -> down -> Seat 2 gate (7,14)
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14],
  // Quadrant 2: Seat 2 start (6,14) -> up -> left -> Seat 3 gate (0,7)
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [6, 8],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7],
  // Quadrant 3: Seat 3 start (0,6) -> right -> up -> Seat 0 gate (7,0)
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0],
];

// Home ladders (steps 1..6 -> progress 56..61) for each seat
const HOME_LADDERS: [number, number][][] = [
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Seat 0 (top -> center)
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Seat 1 (right -> center)
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Seat 2 (bottom -> center)
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // Seat 3 (left -> center)
];

const STABLE_BOXES: { x: number; y: number; slots: [number, number][] }[] = [
  { x: 9.5, y: 0.5, slots: [[10.8, 1.8], [13.2, 1.8], [10.8, 4.2], [13.2, 4.2]] }, // Seat 0 top-right
  { x: 9.5, y: 9.5, slots: [[10.8, 10.8], [13.2, 10.8], [10.8, 13.2], [13.2, 13.2]] }, // Seat 1 bottom-right
  { x: 0.5, y: 9.5, slots: [[1.8, 10.8], [4.2, 10.8], [1.8, 13.2], [4.2, 13.2]] }, // Seat 2 bottom-left
  { x: 0.5, y: 0.5, slots: [[1.8, 1.8], [4.2, 1.8], [1.8, 4.2], [4.2, 4.2]] }, // Seat 3 top-left
];

const TEAM_COLORS = ['var(--team-1)', 'var(--team-2)', 'var(--team-3)', 'var(--team-4)'];
const TEAM_GLYPHS = ['▲', '●', '■', '◆'];
const CELL = 24;

function horseCenterPx(seatIndex: number, progress: number, horseIdx: number): [number, number] {
  const s = seatIndex % 4;
  if (progress < 0) {
    const [sx, sy] = STABLE_BOXES[s].slots[horseIdx % 4];
    return [sx * CELL, sy * CELL];
  }
  if (progress >= 56) {
    const step = Math.min(5, progress - 56);
    const [gx, gy] = HOME_LADDERS[s][step];
    return [(gx + 0.5) * CELL, (gy + 0.5) * CELL];
  }
  const idx = (s * 14 + progress) % 56;
  const [gx, gy] = CROSS_TRACK_56[idx];
  return [(gx + 0.5) * CELL, (gy + 0.5) * CELL];
}

export function CoCaNguaScreen({ state, players, isMyTurn, onMove, onFx }: GameScreenProps<CoCaNguaState, CoCaNguaMove>) {
  const Dice = getGameSkin('co-ca-ngua').Dice;
  const currentId = state.playerIds[state.currentTurnIndex];

  return (
    <TabletopFrame
      top={
        <>
          <span className="tag">{state.config.ruleVariant === 'classic' ? 'TRUYỀN THỐNG' : 'NỚI LỎNG'}</span>
          <span className="osd nor-action-feed" key={state.lastActionText} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {state.lastActionText}
          </span>
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={480}>
          <svg
            viewBox={`0 0 ${15 * CELL} ${15 * CELL}`}
            width="100%"
            height="100%"
            style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--bg)' }}
            aria-label="Bàn Cờ Cá Ngựa"
          >
            {/* 4 Corner Stables */}
            {STABLE_BOXES.map((box, i) => (
              <g key={`st-${i}`}>
                <rect
                  x={box.x * CELL}
                  y={box.y * CELL}
                  width={5 * CELL}
                  height={5 * CELL}
                  fill="var(--surface)"
                  stroke={TEAM_COLORS[i]}
                  strokeWidth="2"
                />
                <text
                  x={(box.x + 2.5) * CELL}
                  y={(box.y + 0.9) * CELL}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="var(--font-osd)"
                  fill={TEAM_COLORS[i]}
                >
                  {TEAM_GLYPHS[i]} CHUỒNG {i + 1}
                </text>
                {box.slots.map(([sx, sy], si) => (
                  <circle
                    key={si}
                    cx={sx * CELL}
                    cy={sy * CELL}
                    r={9.5}
                    fill="var(--bg)"
                    stroke={TEAM_COLORS[i]}
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                ))}
              </g>
            ))}

            {/* 4 Colored Home Ladders (Steps 1..6) */}
            {HOME_LADDERS.map((ladder, sIdx) =>
              ladder.map(([gx, gy], stepIdx) => (
                <g key={`hm-${sIdx}-${stepIdx}`}>
                  <rect
                    x={gx * CELL + 1.5}
                    y={gy * CELL + 1.5}
                    width={CELL - 3}
                    height={CELL - 3}
                    fill={TEAM_COLORS[sIdx]}
                    opacity="0.22"
                    stroke={TEAM_COLORS[sIdx]}
                    strokeWidth="1"
                  />
                  <text
                    x={(gx + 0.5) * CELL}
                    y={(gy + 0.66) * CELL}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="var(--font-osd)"
                    fill={TEAM_COLORS[sIdx]}
                  >
                    {stepIdx + 1}
                  </text>
                </g>
              )),
            )}

            {/* 56 Perimeter Track Cells */}
            {CROSS_TRACK_56.map(([gx, gy], idx) => {
              const isStart = idx % 14 === 0;
              const startTeam = Math.floor(idx / 14);
              const isGate = idx % 14 === 13;
              const gateTeam = (Math.floor(idx / 14) + 1) % 4;
              return (
                <g key={`tr-${idx}`}>
                  <rect
                    x={gx * CELL + 1}
                    y={gy * CELL + 1}
                    width={CELL - 2}
                    height={CELL - 2}
                    fill={isStart ? TEAM_COLORS[startTeam] : 'var(--surface)'}
                    opacity={isStart ? 0.35 : 1}
                    stroke={isStart ? TEAM_COLORS[startTeam] : isGate ? TEAM_COLORS[gateTeam] : 'var(--border-strong)'}
                    strokeWidth={isStart || isGate ? 1.5 : 0.8}
                  />
                  {isStart && (
                    <text
                      x={(gx + 0.5) * CELL}
                      y={(gy + 0.68) * CELL}
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="var(--font-osd)"
                      fill="var(--text)"
                    >
                      {TEAM_GLYPHS[startTeam]}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Center Goal Crown */}
            <rect x={7 * CELL + 1} y={7 * CELL + 1} width={CELL - 2} height={CELL - 2} fill="var(--bg)" stroke="var(--rec)" strokeWidth="2" />
            <text x={7.5 * CELL} y={7.66 * CELL} textAnchor="middle" fontSize="10" fill="var(--rec)" fontFamily="var(--font-osd)">
              ★
            </text>

            {/* Horses with smooth CSS transform movement */}
            {players.map((p, sIdx) =>
              (state.horses[p.id] ?? []).map((h, hIdx) => {
                const [hx, hy] = horseCenterPx(sIdx, h.progress, hIdx);
                const canClick = isMyTurn && p.id === currentId && state.phase === 'move';
                return (
                  <g
                    key={`${p.id}-${hIdx}`}
                    className="nor-piece-move"
                    style={{
                      transform: `translate(${hx}px, ${hy}px)`,
                      cursor: canClick ? 'pointer' : 'default',
                    }}
                    onClick={() => canClick && onMove({ type: 'move', horseIndex: hIdx })}
                  >
                    {canClick && (
                      <circle r={11.5} fill="none" stroke="var(--rec)" strokeWidth="2" className="nor-pulse" />
                    )}
                    <circle
                      r={9}
                      fill={TEAM_COLORS[sIdx % 4]}
                      stroke="var(--bg)"
                      strokeWidth="1.8"
                    />
                    <text y="3.5" textAnchor="middle" fontSize="10" fill="var(--nga)" fontFamily="var(--font-osd)">
                      {hIdx + 1}
                    </text>
                  </g>
                );
              }),
            )}
          </svg>
        </BoardViewport>
      }
      dock={
        <div className="board-action-bar">
          <Dice value={state.lastDice ?? 1} size={42} />
          {isMyTurn && state.phase === 'roll' && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onFx?.('TUNG!');
                onMove({ type: 'roll' });
              }}
            >
              Tung xúc xắc
            </button>
          )}
          {isMyTurn && state.phase === 'move' && (
            <>
              {(state.horses[currentId] ?? []).map((h, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="btn"
                  onClick={() => onMove({ type: 'move', horseIndex: idx })}
                >
                  Ngựa #{idx + 1} {h.progress < 0 ? '(Chuồng)' : h.progress >= 56 ? `(Bậc ${h.progress - 55})` : ''}
                </button>
              ))}
            </>
          )}
          {!isMyTurn && <span className="osd">Chờ đối thủ tung xúc xắc...</span>}
        </div>
      }
    />
  );
}

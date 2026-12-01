import type { CoCaNguaMove, CoCaNguaState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

// Tọa độ chính xác 56 ô vòng ngoài trên bàn 17x17 (mỗi cạnh 14 bước -> 4 * 14 = 56 ô!)
function getTrackCoords56(): [number, number][] {
  const coords: [number, number][] = [];
  for (let r = 0; r <= 6; r++) coords.push([9, r]); // 7
  for (let c = 10; c <= 16; c++) coords.push([c, 7]); // 7
  coords.push([16, 8]); // 1 -> wait: 7+7+1=15; let's build exact 56:
  return coords;
}
void getTrackCoords56;

// Exact 56-cell clockwise perimeter on a 15x15 SVG coordinate system
const PERIMETER_56: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const total = 56;
  const side = 14;
  for (let i = 0; i < total; i++) {
    const leg = Math.floor(i / side);
    const step = i % side;
    if (leg === 0) pts.push([1 + step, 0.5]); // Top edge left->right
    else if (leg === 1) pts.push([14.5, 1 + step]); // Right edge top->bottom
    else if (leg === 2) pts.push([14 - step, 14.5]); // Bottom edge right->left
    else pts.push([0.5, 14 - step]); // Left edge bottom->top
  }
  return pts;
})();

const TEAM_COLORS = ['var(--team-1)', 'var(--team-2)', 'var(--team-3)', 'var(--team-4)'];
const STABLES: [number, number][] = [
  [2.2, 2.2],
  [10.8, 2.2],
  [10.8, 10.8],
  [2.2, 10.8],
];

function horseSvgPos(seatIndex: number, progress: number, horseIdx: number): [number, number] {
  if (progress < 0) {
    const [sx, sy] = STABLES[seatIndex % 4];
    return [sx + (horseIdx % 2) * 1.3 + 0.5, sy + Math.floor(horseIdx / 2) * 1.3 + 0.5];
  }
  if (progress >= 56) {
    const step = progress - 56; // 0..5
    if (seatIndex === 0) return [7.5, 1.5 + step * 0.9];
    if (seatIndex === 1) return [13.5 - step * 0.9, 7.5];
    if (seatIndex === 2) return [7.5, 13.5 - step * 0.9];
    return [1.5 + step * 0.9, 7.5];
  }
  const offset = seatIndex * 14;
  const idx = (offset + progress) % 56;
  return PERIMETER_56[idx];
}

export function CoCaNguaScreen({ state, players, isMyTurn, onMove }: GameScreenProps<CoCaNguaState, CoCaNguaMove>) {
  const Dice = getGameSkin('co-ca-ngua').Dice;
  const currentId = state.playerIds[state.currentTurnIndex];

  return (
    <TabletopFrame
      top={
        <>
          <span className="osd">{state.config.ruleVariant === 'classic' ? 'TRUYỀN THỐNG' : 'NỚI LỎNG'}</span>
          <span className="osd" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{state.lastActionText}</span>
        </>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={460}>
          <svg
            viewBox="0 0 15 15"
            width="100%"
            height="100%"
            style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--surface)' }}
            aria-label="Bàn Cờ Cá Ngựa"
          >
            {STABLES.map(([sx, sy], i) => (
              <rect key={`st-${i}`} x={sx} y={sy} width={2.8} height={2.8} fill="var(--bg)" stroke={TEAM_COLORS[i]} strokeWidth="0.12" />
            ))}

            {PERIMETER_56.map(([gx, gy], idx) => (
              <circle
                key={`tr-${idx}`}
                cx={gx}
                cy={gy}
                r={0.36}
                fill={idx % 14 === 0 ? TEAM_COLORS[Math.floor(idx / 14)] : 'var(--bg)'}
                stroke="var(--border-strong)"
                strokeWidth="0.06"
              />
            ))}

            <rect x={6.4} y={6.4} width={2.2} height={2.2} fill="var(--bg)" stroke="var(--border-strong)" strokeWidth="0.1" />
            <text x={7.5} y={7.7} textAnchor="middle" fontSize="0.65" fill="currentColor" fontFamily="var(--font-osd)">ĐÍCH</text>

            {players.map((p, sIdx) =>
              (state.horses[p.id] ?? []).map((h, hIdx) => {
                const [hx, hy] = horseSvgPos(sIdx, h.progress, hIdx);
                const canClick = isMyTurn && p.id === currentId && state.phase === 'move';
                return (
                  <g
                    key={`${p.id}-${hIdx}`}
                    style={{ cursor: canClick ? 'pointer' : 'default' }}
                    onClick={() => canClick && onMove({ type: 'move', horseIndex: hIdx })}
                  >
                    <circle
                      cx={hx}
                      cy={hy}
                      r={0.38}
                      fill={TEAM_COLORS[sIdx % 4]}
                      stroke={canClick ? 'var(--text)' : 'var(--bg)'}
                      strokeWidth={canClick ? 0.14 : 0.06}
                    />
                    <text x={hx} y={hy + 0.14} textAnchor="middle" fontSize="0.4" fill="#FFF" fontFamily="var(--font-osd)">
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
        <div className="row" style={{ flexWrap: 'nowrap', justifyContent: 'center' }}>
          <Dice value={state.lastDice ?? 1} size={42} />
          {isMyTurn && state.phase === 'roll' && (
            <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'roll' })}>
              Tung xúc xắc
            </button>
          )}
          {isMyTurn && state.phase === 'move' && (
            <>
              {(state.horses[currentId] ?? []).map((_, idx) => (
                <button key={idx} type="button" className="btn" onClick={() => onMove({ type: 'move', horseIndex: idx })}>
                  #{idx + 1}
                </button>
              ))}
            </>
          )}
        </div>
      }
    />
  );
}

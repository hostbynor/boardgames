import { useRef, useState } from 'react';
import type { BiAMove, BiAState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function BiAScreen({ state, players, isMyTurn, onMove, onFx }: GameScreenProps<BiAState, BiAMove>) {
  const [angleDeg, setAngleDeg] = useState(0);
  const [spin, setSpin] = useState(0);
  const [power, setPower] = useState(0.75);
  const svgRef = useRef<SVGSVGElement>(null);
  const cue = state.balls.find((b) => b.number === 0)!;
  const rad = (angleDeg * Math.PI) / 180;

  const handlePlaceCue = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isMyTurn || !state.ballInHand || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(20, Math.min(340, Math.round(((e.clientX - rect.left) / rect.width) * 360)));
    const y = Math.max(20, Math.min(200, Math.round(((e.clientY - rect.top) / rect.height) * 220)));
    onMove({ type: 'place_cue', x, y });
  };

  return (
    <TabletopFrame
      dockHeight={106}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players.map((p) => (
            <span key={p.id} className="tag">
              {p.name}: {state.groups[p.id] === 'solid' ? 'Trơn (1-7)' : state.groups[p.id] === 'stripe' ? 'Sọc (9-15)' : 'Tự do'}
            </span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={360} aspectHeight={220} maxWidth={540}>
          <svg
            ref={svgRef}
            viewBox="0 0 360 220"
            width="100%"
            height="100%"
            onClick={handlePlaceCue}
            style={{
              display: 'block',
              border: '4px solid var(--border-strong)',
              background: 'var(--surface)',
              cursor: state.ballInHand && isMyTurn ? 'crosshair' : 'default',
            }}
            aria-label="Bàn Bi-a 8 bi"
          >
            {[
              [10, 10], [180, 8], [350, 10],
              [10, 210], [180, 212], [350, 210],
            ].map(([px, py], i) => (
              <circle key={i} cx={px} cy={py} r={13} fill="var(--noir)" />
            ))}
            {isMyTurn && !state.ballInHand && (
              <line
                x1={cue.x}
                y1={cue.y}
                x2={cue.x + Math.cos(rad) * 140}
                y2={cue.y + Math.sin(rad) * 140}
                stroke="var(--rec)"
                strokeDasharray="4 4"
                strokeWidth="2"
              />
            )}
            {state.balls
              .filter((b) => !b.pocketed)
              .map((b) => (
                <g key={b.id}>
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={9}
                    fill={
                      b.number === 0
                        ? '#FFFFFF'
                        : b.number === 8
                          ? '#111111'
                          : b.number <= 7
                            ? 'var(--team-1)'
                            : 'var(--team-2)'
                    }
                    stroke="var(--text)"
                    strokeWidth="1.2"
                  />
                  {b.number > 0 && (
                    <text x={b.x} y={b.y + 3} textAnchor="middle" fontSize="8" fill="#FFF" fontFamily="var(--font-osd)">
                      {b.number}
                    </text>
                  )}
                </g>
              ))}
          </svg>
        </BoardViewport>
      }
      dock={
        <div className="stack" style={{ width: '100%', maxWidth: 480, gap: 4 }}>
          {state.ballInHand ? (
            <span className="osd rec" style={{ textAlign: 'center' }}>
              {isMyTurn ? 'Chạm lên bàn để đặt lại bi cái!' : 'Đối thủ đang đặt bi cái...'}
            </span>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <label className="field" style={{ flex: 1 }}>
                  <span className="osd" style={{ fontSize: '0.8rem' }}>Góc ({angleDeg}°)</span>
                  <input type="range" min={-180} max={180} step={2} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} />
                </label>
                <label className="field" style={{ flex: 1 }}>
                  <span className="osd" style={{ fontSize: '0.8rem' }}>Xoáy</span>
                  <input type="range" min={-1} max={1} step={0.1} value={spin} onChange={(e) => setSpin(Number(e.target.value))} />
                </label>
                <label className="field" style={{ flex: 1 }}>
                  <span className="osd" style={{ fontSize: '0.8rem' }}>Lực {Math.round(power * 100)}%</span>
                  <input type="range" min={0.25} max={1} step={0.05} value={power} onChange={(e) => setPower(Number(e.target.value))} />
                </label>
              </div>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!isMyTurn}
                onClick={() => {
                  onFx?.('CÚ ĐÁNH!');
                  onMove({ type: 'shot', angle: rad, power, spin });
                }}
              >
                Đánh bi ({state.lastActionText})
              </button>
            </>
          )}
        </div>
      }
    />
  );
}

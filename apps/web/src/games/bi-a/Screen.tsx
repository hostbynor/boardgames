import { useRef, useState } from 'react';
import type { BiAMove, BiAState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

function ballColor(num: number): string {
  if (num === 0) return 'var(--nga)';
  if (num === 8) return 'var(--noir)';
  const idx = ((num - 1) % 4) + 1;
  return `var(--team-${idx})`;
}

export function BiAScreen({ state, players, isMyTurn, onMove, onFx }: GameScreenProps<BiAState, BiAMove>) {
  const [angleDeg, setAngleDeg] = useState(0);
  const [spin, setSpin] = useState(0);
  const [power, setPower] = useState(0.75);
  const svgRef = useRef<SVGSVGElement>(null);
  const cue = state.balls.find((b) => b.number === 0)!;
  const rad = (angleDeg * Math.PI) / 180;

  const handleTableClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isMyTurn || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(18, Math.min(342, ((e.clientX - rect.left) / rect.width) * 360));
    const y = Math.max(18, Math.min(202, ((e.clientY - rect.top) / rect.height) * 220));
    if (state.ballInHand) {
      onMove({ type: 'place_cue', x: Math.round(x), y: Math.round(y) });
    } else {
      // Tap anywhere on the table to aim directly toward that point!
      const deg = Math.round((Math.atan2(y - cue.y, x - cue.x) * 180) / Math.PI);
      setAngleDeg(deg);
    }
  };

  const pullback = 14 + power * 24;
  const stickStartX = cue.x - Math.cos(rad) * pullback;
  const stickStartY = cue.y - Math.sin(rad) * pullback;
  const stickEndX = cue.x - Math.cos(rad) * (pullback + 82);
  const stickEndY = cue.y - Math.sin(rad) * (pullback + 82);

  return (
    <TabletopFrame
      dockHeight={112}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1}`}>
              {p.name}: {state.groups[p.id] === 'solid' ? '● Trơn (1–7)' : state.groups[p.id] === 'stripe' ? '◐ Sọc (9–15)' : 'Tự do'}
            </span>
          ))}
          <span className="osd nor-action-feed" key={state.lastActionText}>
            {state.lastActionText}
          </span>
        </div>
      }
      stage={
        <BoardViewport aspectWidth={360} aspectHeight={220} maxWidth={560}>
          <svg
            ref={svgRef}
            viewBox="0 0 360 220"
            width="100%"
            height="100%"
            onClick={handleTableClick}
            style={{
              display: 'block',
              border: '6px solid var(--border-strong)',
              background: 'color-mix(in srgb, var(--team-4) 14%, var(--surface))',
              cursor: isMyTurn ? 'crosshair' : 'default',
            }}
            aria-label="Bàn Bi-a 8 bi"
          >
            {/* Inner Rail & Break Line */}
            <rect x="10" y="10" width="340" height="200" fill="none" stroke="var(--border-strong)" strokeWidth="1.2" />
            <line x1="90" y1="10" x2="90" y2="210" stroke="var(--border)" strokeDasharray="4 4" />
            <circle cx="90" cy="110" r="2.2" fill="var(--border-strong)" />
            <circle cx="255" cy="110" r="2.2" fill="var(--border-strong)" />

            {/* 6 Pockets */}
            {[
              [10, 10], [180, 8], [350, 10],
              [10, 210], [180, 212], [350, 210],
            ].map(([px, py], i) => (
              <g key={i}>
                <circle cx={px} cy={py} r={13} fill="var(--noir)" stroke="var(--border-strong)" strokeWidth="1.4" />
                <circle cx={px} cy={py} r={9} fill="var(--noir)" />
              </g>
            ))}

            {/* Aim Line & Animated Cue Stick */}
            {isMyTurn && !state.ballInHand && (
              <g>
                <line
                  x1={cue.x}
                  y1={cue.y}
                  x2={cue.x + Math.cos(rad) * 190}
                  y2={cue.y + Math.sin(rad) * 190}
                  stroke="var(--rec)"
                  strokeDasharray="4 3"
                  strokeWidth="1.6"
                />
                {/* Cue stick behind cue ball */}
                <line
                  x1={stickStartX}
                  y1={stickStartY}
                  x2={stickEndX}
                  y2={stickEndY}
                  stroke="var(--text)"
                  strokeWidth="3.6"
                  strokeLinecap="square"
                />
                <line
                  x1={stickStartX}
                  y1={stickStartY}
                  x2={cue.x - Math.cos(rad) * (pullback + 10)}
                  y2={cue.y - Math.sin(rad) * (pullback + 10)}
                  stroke="var(--rec)"
                  strokeWidth="3.6"
                />
              </g>
            )}

            {/* Smoothly Animated Balls (Solid, 8-Ball, Striped) */}
            {state.balls
              .filter((b) => !b.pocketed)
              .map((b) => {
                const isStripe = b.number >= 9;
                const col = ballColor(b.number);
                return (
                  <g
                    key={b.id}
                    className="nor-piece-move"
                    style={{ transform: `translate(${b.x}px, ${b.y}px)` }}
                  >
                    {isStripe ? (
                      <>
                        <circle r={9} fill="var(--nga)" stroke="var(--noir)" strokeWidth="1.2" />
                        <rect x="-8.5" y="-4.6" width="17" height="9.2" fill={col} />
                        <circle r={9} fill="none" stroke="var(--noir)" strokeWidth="1.3" />
                      </>
                    ) : (
                      <circle r={9} fill={col} stroke="var(--noir)" strokeWidth="1.2" />
                    )}
                    {b.number > 0 && (
                      <>
                        <circle r={4.6} fill="var(--nga)" />
                        <text y="2.8" textAnchor="middle" fontSize="7.4" fill="var(--noir)" fontFamily="var(--font-osd)">
                          {b.number}
                        </text>
                      </>
                    )}
                    {b.number === 0 && (
                      <circle cx={spin * 3.5} cy={0} r={1.6} fill="var(--rec)" />
                    )}
                  </g>
                );
              })}
          </svg>
        </BoardViewport>
      }
      dock={
        <div className="stack" style={{ width: '100%', maxWidth: 520, gap: 4 }}>
          {state.ballInHand ? (
            <span className="osd rec nor-pulse" style={{ textAlign: 'center' }}>
              {isMyTurn ? 'Chạm lên mặt bàn để đặt lại bi cái!' : 'Đối thủ đang đặt bi cái...'}
            </span>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <label className="field" style={{ flex: 1 }}>
                  <span className="osd game-num" style={{ fontSize: '0.8rem' }}>Góc ({angleDeg}°) · Chạm bàn để ngắm</span>
                  <input className="nor-range" type="range" min={-180} max={180} step={1} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} />
                </label>
                <label className="field" style={{ flex: 0.7 }}>
                  <span className="osd" style={{ fontSize: '0.8rem' }}>Xoáy</span>
                  <input className="nor-range" type="range" min={-1} max={1} step={0.1} value={spin} onChange={(e) => setSpin(Number(e.target.value))} />
                </label>
                <label className="field" style={{ flex: 0.8 }}>
                  <span className="osd game-num" style={{ fontSize: '0.8rem' }}>Lực {Math.round(power * 100)}%</span>
                  <input className="nor-range" type="range" min={0.25} max={1} step={0.05} value={power} onChange={(e) => setPower(Number(e.target.value))} />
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
                Đánh bi
              </button>
            </>
          )}
        </div>
      }
    />
  );
}

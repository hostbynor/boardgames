import { useEffect, useState } from 'react';
import type { BowlingMove, BowlingState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

interface FrameBox {
  r1: string;
  r2: string;
  r3?: string;
}

function buildFrameBoxes(rolls: number[], maxFrames: number): FrameBox[] {
  const boxes: FrameBox[] = [];
  let idx = 0;
  for (let f = 1; f <= maxFrames; f++) {
    if (idx >= rolls.length) {
      boxes.push({ r1: '', r2: '' });
      continue;
    }
    const first = rolls[idx];
    if (f < maxFrames) {
      if (first === 10) {
        boxes.push({ r1: 'X', r2: '' });
        idx += 1;
      } else {
        const second = rolls[idx + 1];
        const r1 = first === 0 ? '-' : String(first);
        const r2 = second === undefined ? '' : first + second === 10 ? '/' : second === 0 ? '-' : String(second);
        boxes.push({ r1, r2 });
        idx += second === undefined ? 1 : 2;
      }
    } else {
      const second = rolls[idx + 1];
      const third = rolls[idx + 2];
      const fmt = (v?: number) => (v === undefined ? '' : v === 10 ? 'X' : v === 0 ? '-' : String(v));
      const r1 = fmt(first);
      const r2 = second !== undefined && first < 10 && first + second === 10 ? '/' : fmt(second);
      const r3 = fmt(third);
      boxes.push({ r1, r2, r3 });
      idx += 3;
    }
  }
  return boxes;
}

export function BowlingScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<BowlingState, BowlingMove>) {
  const [offsetX, setOffsetX] = useState(0);
  const [angle, setAngle] = useState(0);
  const [spin, setSpin] = useState(0);
  const [power, setPower] = useState(0.85);
  const [rollingAnim, setRollingAnim] = useState(false);

  const activePlayerId = state.playerIds[state.currentTurnIndex] ?? viewerId;
  const activeRolls = state.rolls[activePlayerId] ?? [];
  const frames = buildFrameBoxes(activeRolls, state.config.frames);

  useEffect(() => {
    if (!rollingAnim) return;
    const t = setTimeout(() => setRollingAnim(false), 420);
    return () => clearTimeout(t);
  }, [rollingAnim]);

  const ballX = 120 + offsetX * 70;
  const targetX = ballX + Math.sin(angle + spin * 0.14) * 240;
  const targetY = 396 - Math.cos(angle + spin * 0.14) * 280;
  const ctrlX = (ballX + targetX) / 2 - spin * 28;
  const ctrlY = (396 + targetY) / 2;

  return (
    <TabletopFrame
      dockHeight={112}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <span className="osd game-num">
            Frame {state.frame}/{state.config.frames} · Quả {state.throwInFrame}
          </span>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num`}>
              {p.name}: {state.scores[p.id] ?? 0}đ
            </span>
          ))}
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {/* Live Frame Scorecard */}
          <div style={{ display: 'flex', gap: 2, maxWidth: '100%', overflowX: 'auto' }} aria-label="Bảng điểm Bowling">
            {frames.map((fb, idx) => (
              <div
                key={idx}
                style={{
                  minWidth: 42,
                  border: 'var(--line) solid var(--border-strong)',
                  boxShadow: state.frame === idx + 1 ? 'inset 0 0 0 2px var(--rec)' : undefined,
                  background: 'var(--surface)',
                  textAlign: 'center',
                  fontFamily: 'var(--font-osd)',
                  flexShrink: 0,
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', borderBottom: 'var(--line) solid var(--border)' }}>
                  F{idx + 1}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 4, padding: '2px 3px', fontSize: '0.95rem' }}>
                  <span style={{ color: fb.r1 === 'X' ? 'var(--rec)' : 'var(--text)' }}>{fb.r1 || '·'}</span>
                  <span style={{ color: fb.r2 === '/' ? 'var(--ok)' : 'var(--text)' }}>{fb.r2 || '·'}</span>
                  {fb.r3 !== undefined && <span>{fb.r3 || '·'}</span>}
                </div>
              </div>
            ))}
          </div>

          <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'grid', placeItems: 'center', containerType: 'size' }}>
            <BoardViewport aspectWidth={240} aspectHeight={440} maxWidth={250}>
              <svg
                viewBox="0 0 240 440"
                width="100%"
                height="100%"
                style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--bg)' }}
                aria-label="Sân Bowling"
              >
                {/* Gutters */}
                <rect x="0" y="0" width="24" height="440" fill="var(--surface)" />
                <rect x="216" y="0" width="24" height="440" fill="var(--surface)" />
                <line x1="24" y1="0" x2="24" y2="440" stroke="var(--border-strong)" strokeWidth="1.5" />
                <line x1="216" y1="0" x2="216" y2="440" stroke="var(--border-strong)" strokeWidth="1.5" />

                {/* Wood Lane Planks */}
                {[56, 88, 120, 152, 184].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="440" stroke="var(--border)" strokeWidth="0.8" />
                ))}

                {/* Aiming Chevrons */}
                {[60, 90, 120, 150, 180].map((x, idx) => (
                  <path
                    key={x}
                    d={`M${x - 6} ${295 - Math.abs(idx - 2) * 8} L${x} ${283 - Math.abs(idx - 2) * 8} L${x + 6} ${295 - Math.abs(idx - 2) * 8}`}
                    fill="none"
                    stroke="var(--muted)"
                    strokeWidth="1.3"
                  />
                ))}

                {/* Foul line */}
                <line x1="24" y1="364" x2="216" y2="364" stroke="var(--rec)" strokeWidth="1.5" strokeDasharray="6 4" />

                {/* Pin Deck */}
                <rect x="24" y="16" width="192" height="122" fill="var(--surface)" opacity="0.55" />

                {/* 10 Bowling Pins */}
                {state.pins.map((pin) => (
                  <g
                    key={pin.id}
                    className={pin.standing ? undefined : 'nor-hit-pop'}
                    style={{ opacity: pin.standing ? 1 : 0.2 }}
                  >
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r={9.5}
                      fill={pin.standing ? 'var(--bg)' : 'transparent'}
                      stroke="var(--text)"
                      strokeWidth="1.8"
                    />
                    {pin.standing && (
                      <circle cx={pin.x} cy={pin.y} r={4.2} fill="none" stroke="var(--rec)" strokeWidth="1.6" />
                    )}
                  </g>
                ))}

                {/* Curved Trajectory Preview */}
                {isMyTurn && (
                  <path
                    d={`M ${ballX} 396 Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`}
                    fill="none"
                    stroke="var(--rec)"
                    strokeWidth="2.2"
                    strokeDasharray="5 4"
                  />
                )}

                {/* Bowling Ball with throw glide */}
                <g
                  className="nor-piece-move"
                  style={{
                    transform: rollingAnim
                      ? `translate(${targetX}px, ${Math.max(90, targetY)}px) scale(0.84)`
                      : `translate(${ballX}px, 396px)`,
                  }}
                >
                  <circle r={15} fill="var(--rec)" stroke="var(--text)" strokeWidth="1.5" />
                  <circle cx="-4" cy="-5" r="2" fill="var(--nga)" />
                  <circle cx="4" cy="-5" r="2" fill="var(--nga)" />
                  <circle cx="0" cy="1" r="2.2" fill="var(--nga)" />
                </g>
              </svg>
            </BoardViewport>
          </div>
        </div>
      }
      dock={
        <div className="stack" style={{ width: '100%', maxWidth: 520, gap: 4 }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Vị trí</span>
              <input className="nor-range" type="range" min={-0.9} max={0.9} step={0.05} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Góc</span>
              <input className="nor-range" type="range" min={-0.35} max={0.35} step={0.02} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Xoáy</span>
              <input className="nor-range" type="range" min={-1} max={1} step={0.1} value={spin} onChange={(e) => setSpin(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd game-num" style={{ fontSize: '0.8rem' }}>Lực {Math.round(power * 100)}%</span>
              <input className="nor-range" type="range" min={0.4} max={1} step={0.05} value={power} onChange={(e) => setPower(Number(e.target.value))} />
            </label>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!isMyTurn}
            onClick={() => {
              setRollingAnim(true);
              onFx?.('NÉM!');
              onMove({ offsetX, angle, spin, power });
            }}
          >
            Ném bóng · {state.lastActionText}
          </button>
        </div>
      }
    />
  );
}

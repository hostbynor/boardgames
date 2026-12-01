import { useState } from 'react';
import type { BowlingMove, BowlingState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function BowlingScreen({ state, players, isMyTurn, onMove, onFx }: GameScreenProps<BowlingState, BowlingMove>) {
  const [offsetX, setOffsetX] = useState(0);
  const [angle, setAngle] = useState(0);
  const [spin, setSpin] = useState(0);
  const [power, setPower] = useState(0.85);

  return (
    <TabletopFrame
      dockHeight={106}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <span className="osd">Frame {state.frame}/{state.config.frames} · Quả {state.throwInFrame}</span>
          {players.map((p) => (
            <span key={p.id} className="tag">{p.name}: {state.scores[p.id] ?? 0}đ</span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={240} aspectHeight={440} maxWidth={260}>
          <svg
            viewBox="0 0 240 440"
            width="100%"
            height="100%"
            style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--surface)' }}
            aria-label="Sân Bowling"
          >
            <line x1="120" y1="0" x2="120" y2="440" stroke="var(--border)" strokeDasharray="4 4" />
            {state.pins.map((pin) => (
              <circle
                key={pin.id}
                cx={pin.x}
                cy={pin.y}
                r={9}
                fill={pin.standing ? 'var(--text)' : 'transparent'}
                stroke="var(--border-strong)"
              />
            ))}
            <line
              x1={120 + offsetX * 70}
              y1={396}
              x2={120 + offsetX * 70 + Math.sin(angle + spin * 0.14) * 140}
              y2={396 - Math.cos(angle + spin * 0.14) * 140}
              stroke="var(--rec)"
              strokeWidth="2.5"
            />
            <circle cx={120 + offsetX * 70} cy={396} r={14} fill="var(--rec)" />
          </svg>
        </BoardViewport>
      }
      dock={
        <div className="stack" style={{ width: '100%', maxWidth: 500, gap: 4 }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Vị trí</span>
              <input type="range" min={-0.9} max={0.9} step={0.05} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Góc</span>
              <input type="range" min={-0.35} max={0.35} step={0.02} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Xoáy</span>
              <input type="range" min={-1} max={1} step={0.1} value={spin} onChange={(e) => setSpin(Number(e.target.value))} />
            </label>
            <label className="field" style={{ flex: 1 }}>
              <span className="osd" style={{ fontSize: '0.8rem' }}>Lực {Math.round(power * 100)}%</span>
              <input type="range" min={0.4} max={1} step={0.05} value={power} onChange={(e) => setPower(Number(e.target.value))} />
            </label>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!isMyTurn}
            onClick={() => {
              onFx?.('NÉM!');
              onMove({ offsetX, angle, spin, power });
            }}
          >
            Ném bóng ({state.lastActionText})
          </button>
        </div>
      }
    />
  );
}

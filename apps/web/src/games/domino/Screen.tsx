import { useState } from 'react';
import type { DominoMove, DominoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function DominoScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<DominoState, DominoMove>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const myHand = state.hands[viewerId] ?? [];

  return (
    <TabletopFrame
      dockHeight={148}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players.map((p) => (
            <span key={p.id} className="tag">
              {p.name}: {(state.hands[p.id] ?? []).length} quân · {state.scores[p.id] ?? 0}đ
            </span>
          ))}
          <span className="tag">Nọc: {state.boneyardCount}</span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', alignItems: 'center' }}>
          <span className="osd">
            Ván {state.roundNumber} · Đầu trái: {state.leftEnd ?? '—'} · Đầu phải: {state.rightEnd ?? '—'}
          </span>
          <div
            className="card-hand-scroll"
            style={{
              border: 'var(--line) solid var(--border-strong)',
              padding: 'var(--s3)',
              minHeight: 72,
              width: '100%',
              background: 'var(--surface)',
            }}
          >
            {state.chain.length === 0 ? (
              <span className="osd">Bàn trống — đánh quân mở đầu</span>
            ) : (
              state.chain.map((t, idx) => (
                <div
                  key={`${t.id}-${idx}`}
                  style={{
                    display: 'inline-flex',
                    border: 'var(--line) solid var(--border-strong)',
                    background: 'var(--bg)',
                    fontFamily: 'var(--font-osd)',
                    fontSize: '1.2rem',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ padding: '6px 9px', borderRight: 'var(--line) solid var(--border)' }}>{t.a}</span>
                  <span style={{ padding: '6px 9px' }}>{t.b}</span>
                </div>
              ))
            )}
          </div>
          <p className="osd" style={{ margin: 0 }}>{state.lastActionText}</p>
        </div>
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            {selectedId && isMyTurn ? (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    onMove({ type: 'play', tileId: selectedId, side: 'left' });
                    setSelectedId(null);
                  }}
                >
                  ← Trái ({state.leftEnd ?? '*'})
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    onMove({ type: 'play', tileId: selectedId, side: 'right' });
                    setSelectedId(null);
                  }}
                >
                  Phải ({state.rightEnd ?? '*'}) →
                </button>
                <button type="button" className="btn" onClick={() => setSelectedId(null)}>Hủy</button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn || state.boneyardCount === 0}
                  onClick={() => onMove({ type: 'draw' })}
                >
                  Rút ({state.boneyardCount})
                </button>
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pass' })}>
                  Bỏ lượt
                </button>
              </>
            )}
          </div>
          <div className="card-hand-scroll">
            {myHand.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={!isMyTurn}
                onClick={() => setSelectedId(t.id)}
                className={`skin-card ${selectedId === t.id ? 'skin-card--selected' : ''}`}
                style={{ minWidth: 52, height: 76 }}
              >
                <span>{t.a}</span>
                <span style={{ width: '100%', borderTop: 'var(--line) solid var(--border)' }} />
                <span>{t.b}</span>
              </button>
            ))}
          </div>
        </div>
      }
    />
  );
}

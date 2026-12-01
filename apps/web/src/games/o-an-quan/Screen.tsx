import { useState } from 'react';
import type { OAnQuanMove, OAnQuanState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function OAnQuanScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<OAnQuanState, OAnQuanMove>) {
  const [selectedPit, setSelectedPit] = useState<number | null>(null);
  const mySeat = state.playerIds.indexOf(viewerId);
  const myPits = mySeat === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
  const topRow = mySeat === 0 ? [11, 10, 9, 8, 7] : [5, 4, 3, 2, 1];
  const bottomRow = mySeat === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
  const leftQuan = mySeat === 0 ? 0 : 6;
  const rightQuan = mySeat === 0 ? 6 : 0;

  const renderQuan = (qIdx: number, col: number) => {
    const hasQ = Boolean(state.hasQuan?.[qIdx]);
    const stones = state.pits[qIdx] ?? 0;
    return (
      <div
        style={{
          gridRow: '1 / span 2',
          gridColumn: col,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'var(--line) solid var(--border-strong)',
          background: 'var(--surface)',
          gap: 2,
        }}
      >
        <span className="osd">QUAN</span>
        <strong style={{ fontSize: '1.25rem' }}>{hasQ ? `★ + ${stones}` : stones}</strong>
      </div>
    );
  };

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p) => (
            <span key={p.id} className="tag">
              {p.name}: {state.scores[p.id] ?? 0}đ{(state.debts?.[p.id] ?? 0) > 0 ? ` (Nợ ${state.debts[p.id]})` : ''}
            </span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={7} aspectHeight={3} maxWidth={620}>
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              gridTemplateColumns: 'minmax(56px, 1fr) repeat(5, minmax(0, 1fr)) minmax(56px, 1fr)',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 4,
              border: 'var(--line) solid var(--border-strong)',
              padding: 6,
              background: 'var(--bg)',
            }}
          >
            {renderQuan(leftQuan, 1)}

            {topRow.map((pitIdx) => (
              <div
                key={pitIdx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 'var(--line) solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                <span className="osd" style={{ fontSize: '0.75rem' }}>#{pitIdx}</span>
                <strong style={{ fontSize: '1.2rem' }}>{state.pits[pitIdx]}</strong>
              </div>
            ))}

            {renderQuan(rightQuan, 7)}

            {bottomRow.map((pitIdx) => {
              const canSelect = isMyTurn && myPits.includes(pitIdx) && state.pits[pitIdx] > 0;
              const active = selectedPit === pitIdx;
              return (
                <button
                  key={pitIdx}
                  type="button"
                  disabled={!canSelect}
                  onClick={() => setSelectedPit(pitIdx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'var(--line) solid var(--border)',
                    boxShadow: active ? 'inset 0 0 0 2px var(--rec)' : undefined,
                    background: active ? 'color-mix(in srgb, var(--rec) 14%, var(--surface))' : 'var(--surface)',
                    color: 'var(--text)',
                    cursor: canSelect ? 'pointer' : 'default',
                  }}
                >
                  <span className="osd" style={{ fontSize: '0.75rem' }}>#{pitIdx}</span>
                  <strong style={{ fontSize: '1.2rem' }}>{state.pits[pitIdx]}</strong>
                </button>
              );
            })}
          </div>
        </BoardViewport>
      }
      dock={
        <span className="osd">{state.lastActionText}</span>
      }
      popover={
        isMyTurn && selectedPit !== null ? (
          <div className="board-action-bar" style={{ background: 'var(--bg)', padding: 'var(--s2) var(--s3)', border: 'var(--line) solid var(--border-strong)' }}>
            <span className="osd">Ô #{selectedPit}:</span>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onMove({ pitIndex: selectedPit, direction: mySeat === 0 ? -1 : 1 });
                setSelectedPit(null);
              }}
            >
              ← Rải Trái
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onMove({ pitIndex: selectedPit, direction: mySeat === 0 ? 1 : -1 });
                setSelectedPit(null);
              }}
            >
              Rải Phải →
            </button>
            <button type="button" className="btn" onClick={() => setSelectedPit(null)}>
              Hủy
            </button>
          </div>
        ) : undefined
      }
    />
  );
}

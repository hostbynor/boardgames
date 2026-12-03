import { useState } from 'react';
import type { OAnQuanMove, OAnQuanState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

function StoneCluster({ count, hasQuan }: { count: number; hasQuan?: boolean }) {
  const shown = Math.min(count, 12);
  return (
    <svg key={`${count}-${hasQuan ? 1 : 0}`} className="nor-piece-enter" viewBox="0 0 60 32" width="100%" height="26" aria-hidden="true">
      {hasQuan && (
        <circle cx="30" cy="14" r="7.5" fill="var(--rec)" stroke="var(--text)" strokeWidth="1" />
      )}
      {Array.from({ length: shown }, (_, i) => {
        const col = i % 6;
        const row = Math.floor(i / 6);
        const cx = 10 + col * 8;
        const cy = hasQuan ? 26 - row * 5 : 11 + row * 10;
        return <circle key={i} cx={cx} cy={cy} r="2.7" fill="currentColor" opacity="0.82" />;
      })}
    </svg>
  );
}

export function OAnQuanScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<OAnQuanState, OAnQuanMove>) {
  const [selectedPit, setSelectedPit] = useState<number | null>(null);
  const mySeat = state.playerIds.indexOf(viewerId);
  const myPits = mySeat === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
  const topRow = mySeat === 0 ? [11, 10, 9, 8, 7] : [5, 4, 3, 2, 1];
  const bottomRow = mySeat === 0 ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
  const leftQuan = mySeat === 0 ? 0 : 6;
  const rightQuan = mySeat === 0 ? 6 : 0;

  const renderQuan = (qIdx: number, col: number, side: 'left' | 'right') => {
    const hasQ = Boolean(state.hasQuan?.[qIdx]);
    const stones = state.pits[qIdx] ?? 0;
    return (
      <div
        style={{
          gridRow: '1 / span 2',
          gridColumn: col,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          border: 'var(--line) solid var(--border-strong)',
          background: hasQ
            ? 'color-mix(in srgb, var(--rec) 10%, var(--surface))'
            : 'var(--surface)',
          padding: 4,
          gap: 4,
        }}
      >
        <svg
          viewBox="0 0 60 120"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {side === 'left' ? (
            <path d="M58 4 A54 56 0 0 0 58 116" fill="none" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
          ) : (
            <path d="M2 4 A54 56 0 0 1 2 116" fill="none" stroke="var(--border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
          )}
        </svg>
        <span className="osd" style={{ fontSize: '0.82rem', zIndex: 1 }}>
          {hasQ ? '★ QUAN' : 'Ô QUAN'}
        </span>
        <StoneCluster count={stones} hasQuan={hasQ} />
        <strong className="game-num" style={{ fontSize: '1.15rem', zIndex: 1 }}>
          {hasQ ? `★+${stones}` : stones}
        </strong>
      </div>
    );
  };

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%', gap: 'var(--s2)' }}>
          {players.map((p, idx) => {
            const debt = state.debts?.[p.id] ?? 0;
            return (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num`}>
                {p.name}: {state.scores[p.id] ?? 0}đ{debt > 0 ? ` · Nợ ${debt}` : ''}
              </span>
            );
          })}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={7} aspectHeight={3} maxWidth={640}>
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              gridTemplateColumns: 'minmax(64px, 1.15fr) repeat(5, minmax(0, 1fr)) minmax(64px, 1.15fr)',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 4,
              border: 'var(--line) solid var(--border-strong)',
              padding: 6,
              background: 'var(--bg)',
            }}
          >
            {renderQuan(leftQuan, 1, 'left')}

            {topRow.map((pitIdx) => (
              <div
                key={pitIdx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 2px',
                  border: 'var(--line) solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                <span className="osd" style={{ fontSize: '0.72rem' }}>ĐỐI THỦ #{pitIdx}</span>
                <StoneCluster count={state.pits[pitIdx] ?? 0} />
                <strong className="game-num" style={{ fontSize: '1.05rem', lineHeight: 1 }}>
                  {state.pits[pitIdx]}
                </strong>
              </div>
            ))}

            {renderQuan(rightQuan, 7, 'right')}

            {bottomRow.map((pitIdx) => {
              const canSelect = isMyTurn && myPits.includes(pitIdx) && state.pits[pitIdx] > 0;
              const active = selectedPit === pitIdx;
              return (
                <button
                  key={pitIdx}
                  type="button"
                  disabled={!canSelect}
                  aria-label={`Ô dân số ${pitIdx}, ${state.pits[pitIdx]} sỏi`}
                  onClick={() => setSelectedPit(pitIdx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '4px 2px',
                    border: 'var(--line) solid var(--border-strong)',
                    borderRadius: 0,
                    boxShadow: active ? 'inset 0 0 0 2px var(--rec)' : undefined,
                    background: active ? 'color-mix(in srgb, var(--rec) 14%, var(--surface))' : 'var(--bg)',
                    color: 'var(--text)',
                    cursor: canSelect ? 'pointer' : 'default',
                  }}
                >
                  <span className="osd" style={{ fontSize: '0.72rem' }}>Ô #{pitIdx}</span>
                  <StoneCluster count={state.pits[pitIdx] ?? 0} />
                  <strong className="game-num" style={{ fontSize: '1.05rem', lineHeight: 1 }}>
                    {state.pits[pitIdx]}
                  </strong>
                </button>
              );
            })}
          </div>
        </BoardViewport>
      }
      dock={<span className="osd">{state.lastActionText}</span>}
      popover={
        isMyTurn && selectedPit !== null ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Chọn hướng rải từ ô #{selectedPit}</span>
            <div className="board-action-bar">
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
          </div>
        ) : undefined
      }
    />
  );
}

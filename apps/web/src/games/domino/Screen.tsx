import { useState } from 'react';
import type { DominoMove, DominoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const PIP_POS: Record<number, [number, number][]> = {
  0: [],
  1: [[15, 15]],
  2: [[8, 8], [22, 22]],
  3: [[8, 8], [15, 15], [22, 22]],
  4: [[8, 8], [22, 8], [8, 22], [22, 22]],
  5: [[8, 8], [22, 8], [15, 15], [8, 22], [22, 22]],
  6: [[8, 7], [22, 7], [8, 15], [22, 15], [8, 23], [22, 23]],
};

function DominoPipFace({ value, x = 0, y = 0 }: { value: number; x?: number; y?: number }) {
  const pips = PIP_POS[value] ?? [];
  return (
    <g transform={`translate(${x}, ${y})`}>
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={2.5}
          fill={value === 6 ? 'var(--rec)' : 'currentColor'}
        />
      ))}
    </g>
  );
}

function DominoTileSvg({
  a,
  b,
  vertical,
  highlightLeft,
  highlightRight,
}: {
  a: number;
  b: number;
  vertical?: boolean;
  highlightLeft?: boolean;
  highlightRight?: boolean;
}) {
  if (vertical) {
    return (
      <svg viewBox="0 0 30 60" width="32" height="64" style={{ display: 'block' }} aria-hidden="true">
        <rect x="0.7" y="0.7" width="28.6" height="58.6" fill="var(--bg)" stroke="var(--border-strong)" strokeWidth="1.4" />
        <line x1="2" y1="30" x2="28" y2="30" stroke="var(--border-strong)" strokeWidth="1.2" />
        <DominoPipFace value={a} x={0} y={0} />
        <DominoPipFace value={b} x={0} y={30} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 30" width="64" height="32" style={{ display: 'block' }} aria-hidden="true">
      <rect x="0.7" y="0.7" width="58.6" height="28.6" fill="var(--bg)" stroke="var(--border-strong)" strokeWidth="1.4" />
      {highlightLeft && <rect x="1.5" y="1.5" width="4" height="27" fill="var(--rec)" />}
      {highlightRight && <rect x="54.5" y="1.5" width="4" height="27" fill="var(--rec)" />}
      <line x1="30" y1="2" x2="30" y2="28" stroke="var(--border-strong)" strokeWidth="1.2" />
      <DominoPipFace value={a} x={0} y={0} />
      <DominoPipFace value={b} x={30} y={0} />
    </svg>
  );
}

export function DominoScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<DominoState, DominoMove>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const myHand = state.hands[viewerId] ?? [];

  const isTilePlayable = (a: number, b: number) => {
    if (state.chain.length === 0) return true;
    return a === state.leftEnd || b === state.leftEnd || a === state.rightEnd || b === state.rightEnd;
  };

  const selectedTile = myHand.find((t) => t.id === selectedId) ?? null;
  const canLeft =
    selectedTile !== null &&
    (state.chain.length === 0 || selectedTile.a === state.leftEnd || selectedTile.b === state.leftEnd);
  const canRight =
    selectedTile !== null &&
    (state.chain.length === 0 || selectedTile.a === state.rightEnd || selectedTile.b === state.rightEnd);

  return (
    <TabletopFrame
      dockHeight={156}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num`}>
              {p.name}: {(state.hands[p.id] ?? []).length} quân · {state.scores[p.id] ?? 0}đ
            </span>
          ))}
          <span className="tag game-num">Nọc: {state.boneyardCount}</span>
        </div>
      }
      stage={
        <div className="nor-table-mat" style={{ maxWidth: 640 }}>
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="tag tag--danger game-num">← Trái: {state.leftEnd ?? 'Mở'}</span>
            <span className="osd game-num">Ván {state.roundNumber} · {state.chain.length} quân</span>
            <span className="tag tag--danger game-num">Phải: {state.rightEnd ?? 'Mở'} →</span>
          </div>

          <div
            className="card-hand-scroll"
            style={{
              border: 'var(--line) solid var(--border-strong)',
              padding: 'var(--s3)',
              minHeight: 88,
              width: '100%',
              background: 'var(--bg)',
              alignItems: 'center',
              justifyContent: state.chain.length <= 5 ? 'center' : 'flex-start',
            }}
          >
            {state.chain.length === 0 ? (
              <span className="osd">Bàn trống — chạm quân bài bên dưới để mở màn</span>
            ) : (
              state.chain.map((t, idx) => {
                const isDouble = t.a === t.b;
                return (
                  <div
                    key={`${t.id}-${idx}`}
                    className="nor-card-play"
                    style={{ flexShrink: 0 }}
                  >
                    <DominoTileSvg
                      a={t.a}
                      b={t.b}
                      vertical={isDouble}
                      highlightLeft={!isDouble && idx === 0}
                      highlightRight={!isDouble && idx === state.chain.length - 1}
                    />
                  </div>
                );
              })
            )}
          </div>
          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0 }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="board-action-bar">
            {selectedId && isMyTurn ? (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!canLeft}
                  onClick={() => {
                    onFx?.('GHÉP TRÁI!');
                    onMove({ type: 'play', tileId: selectedId, side: 'left' });
                    setSelectedId(null);
                  }}
                >
                  ← Ghép Trái ({state.leftEnd ?? '*'})
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!canRight}
                  onClick={() => {
                    onFx?.('GHÉP PHẢI!');
                    onMove({ type: 'play', tileId: selectedId, side: 'right' });
                    setSelectedId(null);
                  }}
                >
                  Ghép Phải ({state.rightEnd ?? '*'}) →
                </button>
                <button type="button" className="btn" onClick={() => setSelectedId(null)}>Hủy</button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!isMyTurn || state.boneyardCount === 0}
                  onClick={() => onMove({ type: 'draw' })}
                >
                  Rút nọc ({state.boneyardCount})
                </button>
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pass' })}>
                  Bỏ lượt
                </button>
              </>
            )}
          </div>

          <div className="card-hand-scroll" style={{ justifyContent: myHand.length <= 7 ? 'center' : 'flex-start' }}>
            {myHand.map((t) => {
              const playable = isMyTurn && isTilePlayable(t.a, t.b);
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!playable}
                  aria-label={`Quân domino ${t.a}-${t.b}`}
                  onClick={() => setSelectedId(selectedId === t.id ? null : t.id)}
                  className={`skin-card nor-card-enter ${selectedId === t.id ? 'skin-card--selected' : ''}`}
                  style={{ minWidth: 46, maxWidth: 50, height: 84, padding: 4, alignItems: 'center', justifyContent: 'center' }}
                >
                  <DominoTileSvg a={t.a} b={t.b} vertical />
                </button>
              );
            })}
          </div>
        </div>
      }
    />
  );
}

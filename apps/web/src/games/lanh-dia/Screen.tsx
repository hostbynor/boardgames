import { useMemo, useState } from 'react';
import { getValidTilePlacements, rotateEdges, type EdgeType, type LanhDiaMove, type LanhDiaState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const EDGE_COLOR: Record<EdgeType, string> = {
  city: 'var(--team-1)',
  road: 'var(--text)',
  field: 'var(--team-4)',
};

function TilePreviewSvg({ edges, monastery, shield, size = 56 }: { edges: [EdgeType, EdgeType, EdgeType, EdgeType]; monastery: boolean; shield?: boolean; size?: number }) {
  const half = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ border: 'var(--line) solid var(--border-strong)', background: 'var(--bg)', flexShrink: 0 }}>
      <polygon points={`0,0 ${size},0 ${half},${half}`} fill={EDGE_COLOR[edges[0]]} opacity="0.28" />
      <polygon points={`${size},0 ${size},${size} ${half},${half}`} fill={EDGE_COLOR[edges[1]]} opacity="0.28" />
      <polygon points={`0,${size} ${size},${size} ${half},${half}`} fill={EDGE_COLOR[edges[2]]} opacity="0.28" />
      <polygon points={`0,0 0,${size} ${half},${half}`} fill={EDGE_COLOR[edges[3]]} opacity="0.28" />
      {monastery && <circle cx={half} cy={half} r={size * 0.16} fill="var(--rec)" />}
      {shield && <rect x={half - 4} y={half - 4} width={8} height={8} fill="var(--team-2)" />}
      <text x={half} y={11} textAnchor="middle" fontSize="9" fill="currentColor">{edges[0][0].toUpperCase()}</text>
      <text x={size - 7} y={half + 3} textAnchor="middle" fontSize="9" fill="currentColor">{edges[1][0].toUpperCase()}</text>
      <text x={half} y={size - 4} textAnchor="middle" fontSize="9" fill="currentColor">{edges[2][0].toUpperCase()}</text>
      <text x={7} y={half + 3} textAnchor="middle" fontSize="9" fill="currentColor">{edges[3][0].toUpperCase()}</text>
    </svg>
  );
}

export function LanhDiaScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<LanhDiaState, LanhDiaMove>) {
  const [rotation, setRotation] = useState(0);
  const [meeple, setMeeple] = useState<LanhDiaMove['placeMeeple']>('none');

  const validSlots = useMemo(() => {
    if (!state.currentTile) return [];
    return getValidTilePlacements(state.tiles, state.currentTile).filter((v) => v.rotation === rotation);
  }, [state.tiles, state.currentTile, rotation]);

  // Camera bounds strictly from state.tiles (+1 margin) so rotating preview tile never jumps layout!
  const xs = state.tiles.map((t) => t.x);
  const ys = state.tiles.map((t) => t.y);
  const minX = Math.min(...xs) - 1;
  const maxX = Math.max(...xs) + 1;
  const minY = Math.min(...ys) - 1;
  const maxY = Math.max(...ys) + 1;
  const cols = maxX - minX + 1;
  const tileMap = new Map(state.tiles.map((t) => [`${t.x},${t.y}`, t]));
  const slotSet = new Set(validSlots.map((v) => `${v.x},${v.y}`));

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p) => (
            <span key={p.id} className="tag">
              {p.name}: {state.scores[p.id] ?? 0}đ ({state.meeplesLeft[p.id] ?? 0} dân)
            </span>
          ))}
          <span className="tag">Còn {state.deck.length} thẻ</span>
        </div>
      }
      stage={
        <div style={{ overflow: 'auto', width: '100%', height: '100%', display: 'grid', placeItems: 'center', padding: 4 }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 56px)`, gridAutoRows: '56px', gap: 2 }}>
            {Array.from({ length: maxY - minY + 1 }, (_, iy) =>
              Array.from({ length: cols }, (__, ix) => {
                const x = minX + ix;
                const y = minY + iy;
                const placed = tileMap.get(`${x},${y}`);
                const isValid = isMyTurn && slotSet.has(`${x},${y}`);

                if (placed) {
                  return (
                    <div key={`${x},${y}`} style={{ position: 'relative', width: 56, height: 56 }}>
                      <TilePreviewSvg edges={placed.edges} monastery={placed.monastery} shield={placed.shield} size={56} />
                      {placed.ownerId && (
                        <span
                          className="tag tag--ok"
                          style={{ position: 'absolute', bottom: 2, right: 2, padding: '0 3px', fontSize: '0.65rem', background: 'var(--bg)' }}
                        >
                          M
                        </span>
                      )}
                    </div>
                  );
                }

                if (isValid) {
                  return (
                    <button
                      key={`${x},${y}`}
                      type="button"
                      aria-label={`Đặt thẻ tại ${x},${y}`}
                      onClick={() => onMove({ x, y, rotation, placeMeeple: meeple })}
                      style={{
                        width: 56,
                        height: 56,
                        border: 'none',
                        boxShadow: 'inset 0 0 0 2px var(--rec)',
                        background: 'var(--surface)',
                        color: 'var(--rec)',
                        fontFamily: 'var(--font-osd)',
                        cursor: 'pointer',
                      }}
                    >
                      ĐẶT
                    </button>
                  );
                }

                return <div key={`${x},${y}`} style={{ width: 56, height: 56 }} />;
              }),
            )}
          </div>
        </div>
      }
      dockHeight={96}
      dock={
        <div className="stack" style={{ gap: 'var(--s1)', alignItems: 'center', width: '100%' }}>
          <span className="osd">{state.lastActionText}</span>
          {state.currentTile && (
            <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              <TilePreviewSvg
                edges={rotateEdges(state.currentTile.edges, rotation)}
                monastery={state.currentTile.monastery}
                shield={state.currentTile.shield}
                size={46}
              />
              <button type="button" className="btn" onClick={() => setRotation((r) => (r + 1) % 4)}>
                Xoay 90°
              </button>
              <select
                aria-label="Đặt dân làng"
                className="input"
                style={{ width: 'auto' }}
                value={meeple}
                disabled={(state.meeplesLeft[viewerId] ?? 0) <= 0}
                onChange={(e) => setMeeple(e.target.value as LanhDiaMove['placeMeeple'])}
              >
                <option value="none">Không đặt dân</option>
                <option value="city">Đặt ở Thành</option>
                <option value="road">Đặt ở Đường</option>
                <option value="monastery">Đặt ở Tu viện</option>
                <option value="field">Đặt Nông dân</option>
              </select>
            </div>
          )}
        </div>
      }
    />
  );
}

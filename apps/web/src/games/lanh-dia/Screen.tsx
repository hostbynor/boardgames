import { useMemo, useState } from 'react';
import { getValidTilePlacements, rotateEdges, type EdgeType, type LanhDiaMove, type LanhDiaState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

function CarcassonneTileSvg({
  edges,
  monastery,
  shield,
  size = 60,
  ownerTeam,
}: {
  edges: [EdgeType, EdgeType, EdgeType, EdgeType];
  monastery: boolean;
  shield?: boolean;
  size?: number;
  ownerTeam?: number;
}) {
  const s = 60;
  const h = 30;
  const roadDirs = [
    edges[0] === 'road' ? [h, 0] : null,
    edges[1] === 'road' ? [s, h] : null,
    edges[2] === 'road' ? [h, s] : null,
    edges[3] === 'road' ? [0, h] : null,
  ].filter(Boolean) as [number, number][];

  const cityWedges: string[] = [];
  if (edges[0] === 'city') cityWedges.push(`M0,0 L${s},0 Q${h},22 0,0 Z`);
  if (edges[1] === 'city') cityWedges.push(`M${s},0 L${s},${s} Q38,${h} ${s},0 Z`);
  if (edges[2] === 'city') cityWedges.push(`M0,${s} L${s},${s} Q${h},38 0,${s} Z`);
  if (edges[3] === 'city') cityWedges.push(`M0,0 L0,${s} Q22,${h} 0,0 Z`);

  const teamColor = ownerTeam ? `var(--team-${((ownerTeam - 1) % 4) + 1})` : 'var(--rec)';

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${s} ${s}`}
      style={{ border: 'var(--line) solid var(--border-strong)', background: 'var(--surface)', flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      {/* Subtle field base */}
      <rect x="0" y="0" width={s} height={s} fill="var(--team-4)" opacity="0.1" />

      {/* City wedges */}
      {cityWedges.map((d, i) => (
        <path key={i} d={d} fill="var(--team-3)" opacity="0.45" stroke="var(--team-3)" strokeWidth="1.4" />
      ))}

      {/* Roads connecting to center */}
      {roadDirs.map(([rx, ry], i) => (
        <g key={i}>
          <line x1={h} y1={h} x2={rx} y2={ry} stroke="var(--bg)" strokeWidth="6" />
          <line x1={h} y1={h} x2={rx} y2={ry} stroke="var(--text)" strokeWidth="1.5" strokeDasharray="3 2" />
        </g>
      ))}

      {/* Monastery */}
      {monastery && (
        <g>
          <rect x={h - 9} y={h - 9} width="18" height="18" fill="var(--bg)" stroke="var(--rec)" strokeWidth="1.4" />
          <path d={`M${h} ${h - 6} V${h + 6} M${h - 6} ${h} H${h + 6}`} stroke="var(--rec)" strokeWidth="1.6" />
        </g>
      )}

      {/* Shield crest */}
      {shield && (
        <polygon points="10,6 18,6 18,13 14,17 10,13" fill="var(--team-2)" stroke="var(--bg)" strokeWidth="1" />
      )}

      {/* Meeple owner marker */}
      {ownerTeam && (
        <g transform="translate(42, 41)">
          <rect x="-1" y="-1" width="16" height="16" fill="var(--bg)" stroke={teamColor} strokeWidth="1.2" />
          <circle cx="7" cy="4" r="2.2" fill={teamColor} />
          <path d="M3 13 L5 7 H9 L11 13 Z" fill={teamColor} />
        </g>
      )}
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
  const playerTeamIndex = (pid?: string | null) => (pid ? players.findIndex((p) => p.id === pid) + 1 : 0);

  return (
    <TabletopFrame
      top={
        <>
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
            {players.map((p, idx) => (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num`}>
                {p.name}: {state.scores[p.id] ?? 0}đ ({state.meeplesLeft[p.id] ?? 0} dân)
              </span>
            ))}
          </div>
          <span className="tag game-num">Còn {state.deck.length} thẻ</span>
        </>
      }
      stage={
        <div style={{ overflow: 'auto', width: '100%', height: '100%', display: 'grid', placeItems: 'center', padding: 4 }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 60px)`, gridAutoRows: '60px', gap: 2 }}>
            {Array.from({ length: maxY - minY + 1 }, (_, iy) =>
              Array.from({ length: cols }, (__, ix) => {
                const x = minX + ix;
                const y = minY + iy;
                const placed = tileMap.get(`${x},${y}`);
                const isValid = isMyTurn && slotSet.has(`${x},${y}`);

                if (placed) {
                  return (
                    <div key={`${x},${y}`} className="nor-piece-enter" style={{ position: 'relative', width: 60, height: 60 }}>
                      <CarcassonneTileSvg
                        edges={placed.edges}
                        monastery={placed.monastery}
                        shield={placed.shield}
                        ownerTeam={playerTeamIndex(placed.ownerId)}
                        size={60}
                      />
                    </div>
                  );
                }

                if (isValid) {
                  return (
                    <button
                      key={`${x},${y}`}
                      type="button"
                      className="nor-pulse"
                      aria-label={`Đặt thẻ tại ${x},${y}`}
                      onClick={() => onMove({ x, y, rotation, placeMeeple: meeple })}
                      style={{
                        width: 60,
                        height: 60,
                        border: 'none',
                        borderRadius: 0,
                        boxShadow: 'inset 0 0 0 2px var(--rec)',
                        background: 'color-mix(in srgb, var(--rec) 10%, var(--surface))',
                        color: 'var(--rec)',
                        fontFamily: 'var(--font-osd)',
                        fontSize: '1.05rem',
                        cursor: 'pointer',
                      }}
                    >
                      + ĐẶT
                    </button>
                  );
                }

                return <div key={`${x},${y}`} style={{ width: 60, height: 60 }} />;
              }),
            )}
          </div>
        </div>
      }
      dockHeight={96}
      dock={
        <div className="stack" style={{ gap: 'var(--s1)', alignItems: 'center', width: '100%' }}>
          <span className="osd" style={{ fontSize: '0.95rem' }}>{state.lastActionText}</span>
          {state.currentTile && (
            <div className="board-action-bar">
              <CarcassonneTileSvg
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

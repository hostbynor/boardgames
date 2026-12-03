import { useState } from 'react';
import { getPlayerPoints, type KhaiHoangMove, type KhaiHoangState, type ResourceType } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const RES_LABEL: Record<ResourceType | 'desert', { name: string; short: string; color: string }> = {
  wood: { name: 'Gỗ', short: 'GỖ', color: 'var(--team-4)' },
  brick: { name: 'Gạch', short: 'GẠCH', color: 'var(--team-1)' },
  sheep: { name: 'Len', short: 'LEN', color: 'var(--ok)' },
  wheat: { name: 'Lúa', short: 'LÚA', color: 'var(--team-3)' },
  ore: { name: 'Quặng', short: 'QUẶNG', color: 'var(--team-2)' },
  desert: { name: 'Sa mạc', short: 'SA MẠC', color: 'var(--muted)' },
};

const TEAM_GLYPHS = ['▲', '●', '■', '◆'];

export function KhaiHoangScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<KhaiHoangState, KhaiHoangMove>) {
  const [selectedHexId, setSelectedHexId] = useState<number>(0);
  const [selectedVertexId, setSelectedVertexId] = useState<string | null>(null);
  const [tradeGive, setTradeGive] = useState<ResourceType>('wood');
  const [tradeGet, setTradeGet] = useState<ResourceType>('wheat');
  const Dice = getGameSkin('khai-hoang').Dice;
  const myRes = state.resources[viewerId] ?? { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  const myDevs = state.devCards?.[viewerId] ?? [];
  const vById = new Map(state.vertices.map((v) => [v.id, v]));

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num`}>
              {TEAM_GLYPHS[idx % 4]} {p.name}: {getPlayerPoints(state, p.id)}đ (Đường {state.roads[p.id] ?? 0})
            </span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={16} aspectHeight={15} maxWidth={460}>
          <svg
            viewBox="-170 -160 340 320"
            width="100%"
            height="100%"
            style={{ display: 'block', border: 'var(--line) solid var(--border-strong)', background: 'var(--bg)' }}
            aria-label="Bản đồ Khai Hoang"
          >
            {/* Subtle sea contour */}
            <circle cx="0" cy="0" r="152" fill="var(--surface)" stroke="var(--border)" strokeDasharray="4 4" />

            {state.hexes.map((hex) => {
              const cx = 30 * (Math.sqrt(3) * hex.q + (Math.sqrt(3) / 2) * hex.r);
              const cy = 30 * (1.5 * hex.r);
              const pts = Array.from({ length: 6 }, (_, i) => {
                const ang = ((60 * i - 30) * Math.PI) / 180;
                return `${cx + 28 * Math.cos(ang)},${cy + 28 * Math.sin(ang)}`;
              }).join(' ');
              const isRobber = state.robberHexId === hex.id;
              const isSel = selectedHexId === hex.id;
              const isHot = hex.numberToken === 6 || hex.numberToken === 8;
              const meta = RES_LABEL[hex.resource];

              return (
                <g
                  key={hex.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    if (state.phase === 'robber' && isMyTurn && !isRobber) {
                      onFx?.('CHUYỂN CƯỚP!');
                      onMove({ type: 'move_robber', hexId: hex.id });
                    } else {
                      setSelectedHexId(hex.id);
                    }
                  }}
                >
                  <polygon
                    points={pts}
                    fill={meta.color}
                    fillOpacity="0.16"
                    stroke={isSel ? 'var(--rec)' : state.phase === 'robber' && isMyTurn && !isRobber ? 'var(--warn)' : meta.color}
                    strokeWidth={isSel ? 2.8 : 1.5}
                  />
                  <text x={cx} y={cy - 9} textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill={meta.color}>
                    {meta.short}
                  </text>
                  {isRobber ? (
                    <g className="nor-piece-enter">
                      <circle cx={cx} cy={cy + 6} r="10" fill="var(--rec)" />
                      <text x={cx} y={cy + 9} textAnchor="middle" fontSize="8" fontFamily="var(--font-osd)" fill="var(--nga)">
                        CƯỚP
                      </text>
                    </g>
                  ) : hex.numberToken ? (
                    <g>
                      <circle cx={cx} cy={cy + 6} r="9.5" fill="var(--bg)" stroke={isHot ? 'var(--rec)' : 'var(--border-strong)'} strokeWidth="1.2" />
                      <text x={cx} y={cy + 9.5} textAnchor="middle" fontSize="11" fontFamily="var(--font-osd)" fill={isHot ? 'var(--rec)' : 'var(--text)'}>
                        {hex.numberToken}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}

            {/* Built Roads */}
            {Object.entries(state.builtEdges ?? {}).map(([edgeId, ownerId]) => {
              const edge = state.edges.find((e) => e.id === edgeId);
              if (!edge) return null;
              const v1 = vById.get(edge.v1);
              const v2 = vById.get(edge.v2);
              if (!v1 || !v2) return null;
              const pIdx = state.playerIds.indexOf(ownerId);
              return (
                <line
                  key={edgeId}
                  className="nor-piece-enter"
                  x1={v1.x}
                  y1={v1.y}
                  x2={v2.x}
                  y2={v2.y}
                  stroke={`var(--team-${(pIdx % 4) + 1})`}
                  strokeWidth="4.5"
                  strokeLinecap="square"
                />
              );
            })}

            {/* Vertices: Ports, Settlements, Cities */}
            {state.vertices.map((v) => {
              const spot = state.settlements.find((s) => s.vertexId === v.id);
              const isSel = selectedVertexId === v.id;
              const pIdx = spot ? state.playerIds.indexOf(spot.ownerId) : -1;
              return (
                <g key={v.id} onClick={() => setSelectedVertexId(v.id)} style={{ cursor: 'pointer' }}>
                  {v.port && (
                    <text
                      x={v.x * 1.12}
                      y={v.y * 1.12}
                      textAnchor="middle"
                      fontSize="7"
                      fontFamily="var(--font-osd)"
                      fill="var(--ok)"
                    >
                      {v.port === 'any' ? '3:1' : `2:1`}
                    </text>
                  )}
                  {spot?.isCity ? (
                    <rect
                      className="nor-piece-enter"
                      x={v.x - 6.5}
                      y={v.y - 6.5}
                      width="13"
                      height="13"
                      fill={`var(--team-${(pIdx % 4) + 1})`}
                      stroke={isSel ? 'var(--rec)' : 'var(--bg)'}
                      strokeWidth="1.8"
                    />
                  ) : (
                    <circle
                      className={spot ? 'nor-piece-enter' : isSel ? 'nor-pulse' : undefined}
                      cx={v.x}
                      cy={v.y}
                      r={spot ? 6 : isSel ? 5 : 3.2}
                      fill={spot ? `var(--team-${(pIdx % 4) + 1})` : isSel ? 'var(--rec)' : 'var(--bg)'}
                      stroke={isSel ? 'var(--rec)' : v.port ? 'var(--ok)' : 'var(--border-strong)'}
                      strokeWidth={spot ? 1.6 : 1.1}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </BoardViewport>
      }
      dockHeight={128}
      dock={
        <div className="stack" style={{ gap: 'var(--s1)', alignItems: 'center', width: '100%' }}>
          <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
            {(['wood', 'brick', 'sheep', 'wheat', 'ore'] as const).map((r) => (
              <span key={r} className="tag game-num" style={{ color: RES_LABEL[r].color }}>
                {RES_LABEL[r].name}: {myRes[r]}
              </span>
            ))}
            {myDevs.filter((d) => d === 'knight').length > 0 && (
              <button
                type="button"
                className="btn"
                disabled={!isMyTurn || state.phase !== 'build'}
                onClick={() => onMove({ type: 'play_dev_card', cardType: 'knight' })}
              >
                Kỵ Sĩ ({myDevs.filter((d) => d === 'knight').length})
              </button>
            )}
          </div>

          <span className="osd nor-action-feed" key={state.lastActionText}>
            {state.phase === 'robber' && isMyTurn ? 'Chạm 1 ô lục giác để dời Tên Cướp!' : state.lastActionText}
          </span>

          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {state.lastDice && (
              <>
                <Dice value={state.lastDice[0]} size={32} />
                <Dice value={state.lastDice[1]} size={32} />
              </>
            )}
            {state.phase === 'roll' && (
              <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'roll' })}>
                Đổ xúc xắc
              </button>
            )}
            {state.phase === 'build' && (
              <>
                <button type="button" className="btn" disabled={!isMyTurn} title="1 Gỗ + 1 Gạch" onClick={() => onMove({ type: 'build_road' })}>
                  Đường
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn}
                  title="1 Gỗ + 1 Gạch + 1 Len + 1 Lúa"
                  onClick={() => onMove({ type: 'build_settlement', vertexId: selectedVertexId ?? undefined, hexId: selectedHexId })}
                >
                  Làng
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn}
                  title="2 Lúa + 3 Quặng"
                  onClick={() => onMove({ type: 'upgrade_city', vertexId: selectedVertexId ?? undefined, hexId: selectedHexId })}
                >
                  Thành phố
                </button>
                <button type="button" className="btn" disabled={!isMyTurn} title="1 Len + 1 Lúa + 1 Quặng" onClick={() => onMove({ type: 'buy_dev_card' })}>
                  Thẻ PT
                </button>
                <select aria-label="Đưa" className="input" style={{ width: 'auto' }} value={tradeGive} onChange={(e) => setTradeGive(e.target.value as ResourceType)}>
                  {(['wood', 'brick', 'sheep', 'wheat', 'ore'] as const).map((r) => (
                    <option key={r} value={r}>Đổi {RES_LABEL[r].name}</option>
                  ))}
                </select>
                <select aria-label="Nhận" className="input" style={{ width: 'auto' }} value={tradeGet} onChange={(e) => setTradeGet(e.target.value as ResourceType)}>
                  {(['wood', 'brick', 'sheep', 'wheat', 'ore'] as const).map((r) => (
                    <option key={r} value={r}>Lấy {RES_LABEL[r].name}</option>
                  ))}
                </select>
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'bank_trade', give: tradeGive, get: tradeGet })}>
                  Đổi Cảng
                </button>
                <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'end_turn' })}>
                  Hết lượt
                </button>
              </>
            )}
          </div>
        </div>
      }
      popover={
        state.phase === 'trade' && state.tradeOffer?.toId === viewerId ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Đề nghị trao đổi</span>
            <span>Nhận {state.tradeOffer.giveAmt} {RES_LABEL[state.tradeOffer.give].name} · Trả {state.tradeOffer.getAmt} {RES_LABEL[state.tradeOffer.get].name}</span>
            <div className="board-action-bar">
              <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'respond_trade', accept: true })}>Đồng ý</button>
              <button type="button" className="btn btn--danger" onClick={() => onMove({ type: 'respond_trade', accept: false })}>Từ chối</button>
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

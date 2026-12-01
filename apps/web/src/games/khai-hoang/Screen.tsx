import { useState } from 'react';
import { getPlayerPoints, type KhaiHoangMove, type KhaiHoangState, type ResourceType } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const RES_LABEL: Record<ResourceType | 'desert', { name: string; color: string }> = {
  wood: { name: 'Gỗ', color: 'var(--team-4)' },
  brick: { name: 'Gạch', color: 'var(--team-1)' },
  sheep: { name: 'Len', color: 'var(--ok)' },
  wheat: { name: 'Lúa', color: 'var(--team-3)' },
  ore: { name: 'Quặng', color: 'var(--team-2)' },
  desert: { name: 'Sa mạc', color: 'var(--muted)' },
};

export function KhaiHoangScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<KhaiHoangState, KhaiHoangMove>) {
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
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1}`}>
              {p.name}: {getPlayerPoints(state, p.id)}đ (Đường {state.roads[p.id] ?? 0})
            </span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={16} aspectHeight={15} maxWidth={440}>
          <svg viewBox="-165 -155 330 310" width="100%" height="100%" aria-label="Bản đồ Khai Hoang">
            {state.hexes.map((hex) => {
              const cx = 30 * (Math.sqrt(3) * hex.q + (Math.sqrt(3) / 2) * hex.r);
              const cy = 30 * (1.5 * hex.r);
              const pts = Array.from({ length: 6 }, (_, i) => {
                const ang = ((60 * i - 30) * Math.PI) / 180;
                return `${cx + 28 * Math.cos(ang)},${cy + 28 * Math.sin(ang)}`;
              }).join(' ');
              const isRobber = state.robberHexId === hex.id;
              const isSel = selectedHexId === hex.id;

              return (
                <g
                  key={hex.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    if (state.phase === 'robber' && isMyTurn && !isRobber) {
                      onMove({ type: 'move_robber', hexId: hex.id });
                    } else {
                      setSelectedHexId(hex.id);
                    }
                  }}
                >
                  <polygon
                    points={pts}
                    fill="var(--surface)"
                    stroke={isSel ? 'var(--rec)' : RES_LABEL[hex.resource].color}
                    strokeWidth={isSel ? 3 : 1.6}
                  />
                  <text x={cx} y={cy - 4} textAnchor="middle" fontSize="9" fill={RES_LABEL[hex.resource].color}>
                    {RES_LABEL[hex.resource].name}
                  </text>
                  <text x={cx} y={cy + 9} textAnchor="middle" fontSize="12" fontWeight="600" fill={isRobber ? 'var(--rec)' : 'var(--text)'}>
                    {isRobber ? 'CƯỚP' : hex.numberToken}
                  </text>
                </g>
              );
            })}

            {/* Đường đã xây */}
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
                  x1={v1.x}
                  y1={v1.y}
                  x2={v2.x}
                  y2={v2.y}
                  stroke={`var(--team-${(pIdx % 4) + 1})`}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Đỉnh giao điểm & Làng/Thành phố */}
            {state.vertices.map((v) => {
              const spot = state.settlements.find((s) => s.vertexId === v.id);
              const isSel = selectedVertexId === v.id;
              const pIdx = spot ? state.playerIds.indexOf(spot.ownerId) : -1;
              return (
                <g key={v.id} onClick={() => setSelectedVertexId(v.id)} style={{ cursor: 'pointer' }}>
                  <circle
                    cx={v.x}
                    cy={v.y}
                    r={spot ? (spot.isCity ? 7 : 5.5) : isSel ? 4.5 : 3}
                    fill={spot ? `var(--team-${(pIdx % 4) + 1})` : isSel ? 'var(--rec)' : 'var(--bg)'}
                    stroke={isSel ? 'var(--rec)' : v.port ? 'var(--ok)' : 'var(--border-strong)'}
                    strokeWidth={spot?.isCity ? 2 : 1.2}
                  />
                </g>
              );
            })}
          </svg>
        </BoardViewport>
      }
      dockHeight={124}
      dock={
        <div className="stack" style={{ gap: 'var(--s1)', alignItems: 'center', width: '100%' }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            {(['wood', 'brick', 'sheep', 'wheat', 'ore'] as const).map((r) => (
              <span key={r} className="tag">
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
                Dùng Kỵ Sĩ ({myDevs.filter((d) => d === 'knight').length})
              </button>
            )}
          </div>

          <span className="osd">{state.lastActionText}</span>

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
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'build_road' })}>
                  Đường
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn}
                  onClick={() => onMove({ type: 'build_settlement', vertexId: selectedVertexId ?? undefined, hexId: selectedHexId })}
                >
                  Làng
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn}
                  onClick={() => onMove({ type: 'upgrade_city', vertexId: selectedVertexId ?? undefined, hexId: selectedHexId })}
                >
                  Thành phố
                </button>
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'buy_dev_card' })}>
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
                  Đổi Cảng/NH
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
          <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)' }}>
            <span className="osd rec">Đề nghị trao đổi</span>
            <span>Nhận {state.tradeOffer.giveAmt} {RES_LABEL[state.tradeOffer.give].name} · Trả {state.tradeOffer.getAmt} {RES_LABEL[state.tradeOffer.get].name}</span>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'respond_trade', accept: true })}>Đồng ý</button>
              <button type="button" className="btn btn--danger" onClick={() => onMove({ type: 'respond_trade', accept: false })}>Từ chối</button>
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

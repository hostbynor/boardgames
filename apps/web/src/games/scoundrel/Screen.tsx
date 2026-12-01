import { formatRank, type ScoundrelMove, type ScoundrelState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function ScoundrelScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<ScoundrelState, ScoundrelMove>) {
  const Card = getGameSkin('scoundrel').Card;
  const board = state.boards[viewerId] ?? state.boards[state.playerIds[0]];

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players.map((p) => {
            const b = state.boards[p.id];
            return (
              <span key={p.id} className={`tag ${b?.finished ? (b.alive ? 'tag--ok' : 'tag--danger') : ''}`}>
                {p.name}: HP {b?.hp ?? 0} · {b?.score ?? 0}đ
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="stack" style={{ alignItems: 'center', gap: 'var(--s3)' }}>
          <div className="row">
            <span className="tag tag--ok">HP: {board.hp}/{state.config.maxHp}</span>
            <span className="tag">
              Vũ khí: {board.weapon ? `♦ ${board.weapon.rank} (< ${board.lastSlainRank})` : 'Tay không'}
            </span>
            <span className="tag">Hầm còn: {board.deck.length}</span>
          </div>

          <div className="row" style={{ justifyContent: 'center' }}>
            {board.room.map((c) => {
              const roleLabel = c.suit === 'hearts' ? '+HP' : c.suit === 'diamonds' ? 'VŨ KHÍ' : 'QUÁI';
              return (
                <Card
                  key={c.id}
                  rank={formatRank(c.rank)}
                  suit={c.suit}
                  label={roleLabel}
                  disabled={!isMyTurn || board.finished}
                  onClick={() => onMove({ type: 'take', cardId: c.id, useWeapon: true })}
                />
              );
            })}
          </div>
          <p className="osd" style={{ margin: 0 }}>{state.lastActionText}</p>
        </div>
      }
      dock={
        <button
          type="button"
          className="btn"
          disabled={!isMyTurn || board.finished || board.justFled || board.room.length < 4}
          onClick={() => onMove({ type: 'flee' })}
        >
          Chạy trốn phòng này
        </button>
      }
    />
  );
}

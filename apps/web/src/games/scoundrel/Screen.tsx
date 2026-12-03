import { formatRank, type ScoundrelMove, type ScoundrelState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function ScoundrelScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<ScoundrelState, ScoundrelMove>) {
  const Card = getGameSkin('scoundrel').Card;
  const board = state.boards[viewerId] ?? state.boards[state.playerIds[0]];
  const hpPct = Math.max(0, Math.min(100, Math.round((board.hp / state.config.maxHp) * 100)));

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => {
            const b = state.boards[p.id];
            return (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${b?.finished ? (b.alive ? 'tag--ok' : 'tag--danger') : ''}`}>
                {p.name}: HP {b?.hp ?? 0} · {b?.score ?? 0}đ
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          {/* HP Meter + Weapon Slot */}
          <div className="stack" style={{ width: '100%', gap: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
              <span className={`tag game-num ${hpPct <= 30 ? 'tag--danger' : 'tag--ok'}`}>
                HP: {board.hp}/{state.config.maxHp}
              </span>
              <span className="tag game-num">
                Vũ khí: {board.weapon ? `♦ ${board.weapon.rank} (chém < ${board.lastSlainRank})` : 'Tay không'}
              </span>
              <span className="tag game-num">Hầm còn: {board.deck.length}</span>
            </div>
            <div className="game-meter" aria-label={`Máu ${board.hp}/${state.config.maxHp}`}>
              <div
                className={`game-meter__fill ${hpPct > 40 ? 'game-meter__fill--ok' : ''}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>

          {/* 4-Card Dungeon Room */}
          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s3)' }}>
            {board.room.map((c) => {
              const isPotion = c.suit === 'hearts';
              const isWeapon = c.suit === 'diamonds';
              const canUseWep = !isPotion && !isWeapon && board.weapon && c.rank < board.lastSlainRank;
              const expectedDmg = !isPotion && !isWeapon ? Math.max(0, c.rank - (canUseWep ? board.weapon!.rank : 0)) : 0;
              const roleLabel = isPotion
                ? `MÁU +${c.rank}`
                : isWeapon
                  ? `VŨ KHÍ ${c.rank}`
                  : expectedDmg === 0
                    ? 'QUÁI · 0 ST'
                    : `QUÁI -${expectedDmg}HP`;

              return (
                <div key={c.id} className="nor-card-enter">
                  <Card
                    rank={formatRank(c.rank)}
                    suit={c.suit}
                    label={roleLabel}
                    disabled={!isMyTurn || board.finished}
                    onClick={() => {
                      if (isPotion) onFx?.(`+${c.rank} HP`);
                      else if (isWeapon) onFx?.(`VŨ KHÍ ♦${c.rank}`);
                      else if (expectedDmg > 0) onFx?.(`-${expectedDmg} HP`, true);
                      else onFx?.('HẠ QUÁI!');
                      onMove({ type: 'take', cardId: c.id, useWeapon: true });
                    }}
                  />
                </div>
              );
            })}
          </div>

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dock={
        <div className="board-action-bar">
          <button
            type="button"
            className="btn"
            disabled={!isMyTurn || board.finished || board.justFled || board.room.length < 4}
            onClick={() => {
              onFx?.('CHẠY TRỐN!');
              onMove({ type: 'flee' });
            }}
          >
            Chạy trốn phòng này {board.justFled ? '(Vừa trốn)' : ''}
          </button>
        </div>
      }
    />
  );
}

import { useState } from 'react';
import type { BaiBipMove, BaiBipState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function BaiBipScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<BaiBipState, BaiBipMove>) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const Card = getGameSkin('bai-bip').Card;
  const myHand = state.hands[viewerId] ?? [];

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    );
  };

  return (
    <TabletopFrame
      dockHeight={148}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players.map((p) => (
            <span key={p.id} className={`tag ${state.eliminated.includes(p.id) ? 'tag--danger' : ''}`}>
              {p.name}: {state.eliminated.includes(p.id) ? 'NỔ!' : `${state.wiresLeft[p.id] ?? 0} dây · ${(state.hands[p.id] ?? []).length} lá`}
            </span>
          ))}
        </div>
      }
      stage={
        <div className="card" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 420, width: '100%' }}>
          <span className="osd">Vòng #{state.roundNumber} · Bài thật của bàn</span>
          <h1 style={{ margin: 0 }}>{state.targetRank}</h1>
          {state.lastPlay && (
            <span className="tag tag--warn">
              Vừa đánh úp {state.lastPlay.cards.length} lá
            </span>
          )}
          <p className="osd" style={{ margin: 0 }}>{state.lastActionText}</p>
        </div>
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || selectedIds.length === 0}
              onClick={() => {
                onMove({ type: 'play', cardIds: selectedIds });
                setSelectedIds([]);
              }}
            >
              Đánh úp ({selectedIds.length})
            </button>
            <button
              type="button"
              className="btn btn--danger"
              disabled={!isMyTurn || !state.lastPlay || state.lastPlay.playerId === viewerId}
              onClick={() => {
                onFx?.('TỐ NÓI DỐI!', true);
                onMove({ type: 'call_bluff' });
              }}
            >
              Tố!
            </button>
          </div>
          <div className="card-hand-scroll">
            {myHand.map((c) => (
              <Card
                key={c.id}
                rank={c.rank}
                suit={c.rank === 'JOKER' ? 'wild' : c.rank === state.targetRank ? 'green' : 'spades'}
                selected={selectedIds.includes(c.id)}
                disabled={!isMyTurn}
                onClick={() => toggle(c.id)}
              />
            ))}
          </div>
        </div>
      }
    />
  );
}

import { useState } from 'react';
import { formatRank, type TienLenMove, type TienLenState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function TienLenScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<TienLenState, TienLenMove>) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const Card = getGameSkin('tien-len').Card;
  const myHand = state.hands[viewerId] ?? [];

  const toggleCard = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players
            .filter((p) => p.id !== viewerId)
            .map((p) => (
              <span key={p.id} className="tag">
                {p.name}: {(state.hands[p.id] ?? []).length} lá
                {state.passedPlayers.includes(p.id) ? ' (Bỏ)' : ''}
              </span>
            ))}
        </div>
      }
      stage={
        <div className="stack" style={{ alignItems: 'center', justifyContent: 'center', gap: 'var(--s2)', width: '100%' }}>
          <span className="osd">Bài trên bàn</span>
          <div className="row" style={{ justifyContent: 'center', minHeight: 92 }}>
            {state.tableCards.length === 0 ? (
              <span className="tag">
                {state.isFirstPlay && state.mustIncludeThreeSpades ? 'Mở màn bắt buộc kèm 3♠' : 'Bàn trống — được đánh tự do'}
              </span>
            ) : (
              state.tableCards.map((c) => (
                <Card key={c.id} rank={formatRank(c.rank)} suit={c.suit} disabled />
              ))
            )}
          </div>
          <p className="osd" style={{ margin: 0, textAlign: 'center' }}>{state.lastActionText}</p>
        </div>
      }
      dockHeight={148}
      dock={
        <div className="stack" style={{ gap: 'var(--s2)', width: '100%' }}>
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || selectedIds.length === 0}
              onClick={() => {
                if (selectedIds.length >= 4) onFx?.('CHẶT!', true);
                onMove({ type: 'play', cardIds: selectedIds });
                setSelectedIds([]);
              }}
            >
              Đánh ({selectedIds.length})
            </button>
            <button
              type="button"
              className="btn"
              disabled={!isMyTurn || !state.tableCombo}
              onClick={() => {
                setSelectedIds([]);
                onMove({ type: 'pass' });
              }}
            >
              Bỏ lượt
            </button>
            {selectedIds.length > 0 && (
              <button type="button" className="btn" onClick={() => setSelectedIds([])}>
                Bỏ chọn
              </button>
            )}
          </div>

          <div className="card-hand-scroll">
            {myHand.map((c) => (
              <Card
                key={c.id}
                rank={formatRank(c.rank)}
                suit={c.suit}
                selected={selectedIds.includes(c.id)}
                disabled={!isMyTurn}
                onClick={() => toggleCard(c.id)}
              />
            ))}
          </div>
        </div>
      }
    />
  );
}

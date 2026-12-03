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

  const tableKey = state.tableCards.map((c) => c.id).join('-');

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players
            .filter((p) => p.id !== viewerId)
            .map((p, idx) => {
              const count = (state.hands[p.id] ?? []).length;
              const passed = state.passedPlayers.includes(p.id);
              return (
                <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${passed ? '' : ''}`}>
                  {p.name}: {count} lá{passed ? ' · Bỏ' : ''}
                </span>
              );
            })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="osd">Bài trên bàn</span>
            {state.isFirstPlay && state.mustIncludeThreeSpades ? (
              <span className="tag tag--danger">Bắt buộc đánh kèm 3♠</span>
            ) : !state.tableCombo ? (
              <span className="tag tag--ok">Vòng mới · Đánh tự do</span>
            ) : (
              <span className="tag">Đang chặn: {state.tableCards.length} lá</span>
            )}
          </div>

          <div
            key={tableKey || 'empty'}
            className="row nor-card-play"
            style={{ justifyContent: 'center', minHeight: 102, alignItems: 'center' }}
          >
            {state.tableCards.length === 0 ? (
              <span className="osd" style={{ padding: 'var(--s4)' }}>
                {state.isFirstPlay && state.mustIncludeThreeSpades
                  ? 'Chọn bộ bài có lá 3♠ để mở màn'
                  : 'Bàn trống — chọn bài bên dưới để ra'}
              </span>
            ) : (
              state.tableCards.map((c) => (
                <Card key={c.id} rank={formatRank(c.rank)} suit={c.suit} disabled />
              ))
            )}
          </div>

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dockHeight={164}
      dock={
        <div className="stack" style={{ gap: 6, width: '100%' }}>
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || selectedIds.length === 0}
              onClick={() => {
                if (selectedIds.length >= 4) onFx?.('CHẶT!', true);
                else onFx?.('ĐÁNH!');
                onMove({ type: 'play', cardIds: selectedIds });
                setSelectedIds([]);
              }}
            >
              Đánh ({selectedIds.length} lá)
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

          <div className="card-hand-scroll" style={{ justifyContent: myHand.length <= 7 ? 'center' : 'flex-start' }}>
            {myHand.map((c) => (
              <div key={c.id} className="nor-card-enter">
                <Card
                  rank={formatRank(c.rank)}
                  suit={c.suit}
                  selected={selectedIds.includes(c.id)}
                  disabled={!isMyTurn}
                  onClick={() => toggleCard(c.id)}
                />
              </div>
            ))}
          </div>
        </div>
      }
    />
  );
}

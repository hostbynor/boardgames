import { useState } from 'react';
import type { MeoNoMove, MeoNoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function MeoNoScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<MeoNoState, MeoNoMove>) {
  const [bombPos, setBombPos] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const Card = getGameSkin('meo-no').Card;
  const myHand = state.hands[viewerId] ?? [];
  const peek = state.peekCards[viewerId] ?? [];
  const aliveOthers = players.filter((p) => p.id !== viewerId && !state.eliminated.includes(p.id));
  const [targetId, setTargetId] = useState<string>(aliveOthers[0]?.id ?? '');

  const myNopeCard = myHand.find((c) => c.type === 'nope');
  const inReaction = Boolean(state.pendingReaction);
  const isFavorTarget = state.pendingFavor?.targetId === viewerId;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  let popoverNode = undefined;
  if (inReaction && state.pendingReaction) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}>
        <span className="osd rec">Phản ứng Nope (5s)</span>
        <p style={{ margin: 0 }}>{state.pendingReaction.actionLabel}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          {myNopeCard && (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                onFx?.('NOPE!', true);
                onMove({ type: 'nope', cardId: myNopeCard.id });
              }}
            >
              Chặn bằng NOPE!
            </button>
          )}
          <button type="button" className="btn" onClick={() => onMove({ type: 'pass_reaction' })}>
            Cho qua
          </button>
        </div>
      </div>
    );
  } else if (isFavorTarget) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--border-strong)', minWidth: 260 }}>
        <span className="osd">Bị Xin bài — chọn 1 lá trên tay để đưa</span>
      </div>
    );
  } else if (state.pendingBombFor === viewerId) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)' }}>
        <span className="osd rec">Đã Gỡ Bom! Chọn vị trí giấu lại từ đỉnh chồng bài</span>
        <div className="row">
          <input
            type="number"
            className="input"
            style={{ width: 90 }}
            min={0}
            max={state.deck.length}
            value={bombPos}
            onChange={(e) => setBombPos(Number(e.target.value))}
          />
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onMove({ type: 'reinsert_bomb', positionFromTop: bombPos })}
          >
            Giấu vào vị trí #{bombPos}
          </button>
        </div>
      </div>
    );
  }

  const effectiveTarget = aliveOthers.some((p) => p.id === targetId) ? targetId : aliveOthers[0]?.id;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p) => {
            const dead = state.eliminated.includes(p.id);
            return (
              <span key={p.id} className={`tag ${dead ? 'tag--danger' : ''}`}>
                {p.name}: {dead ? 'NỔ!' : `${(state.hands[p.id] ?? []).length} lá`}
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="card" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 480, width: '100%' }}>
          <span className="osd">Chồng bài: {state.deck.length} lá · Bỏ: {state.discardPile.length} · Rút {state.attacksRemaining} lượt</span>
          <p style={{ margin: 0 }}>{state.lastActionText}</p>
          {peek.length > 0 && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="osd">3 lá trên cùng:</span>
              {peek.map((c) => (
                <span key={c.id} className={`tag ${c.type === 'bomb' ? 'tag--danger' : 'tag--ok'}`}>
                  {c.label}
                </span>
              ))}
            </div>
          )}
          {aliveOthers.length > 1 && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span className="osd">Mục tiêu:</span>
              <select className="input" style={{ width: 'auto' }} value={effectiveTarget} onChange={(e) => setTargetId(e.target.value)}>
                {aliveOthers.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      }
      dockHeight={152}
      dock={
        <div className="stack" style={{ gap: 'var(--s2)', width: '100%', alignItems: 'center' }}>
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || inReaction || isFavorTarget || Boolean(state.pendingBombFor)}
              onClick={() => {
                onFx?.('RÚT BÀI...');
                onMove({ type: 'draw' });
              }}
            >
              Rút 1 lá
            </button>
            {selectedIds.length === 2 && (
              <button
                type="button"
                className="btn"
                disabled={!isMyTurn || !effectiveTarget}
                onClick={() => {
                  onMove({ type: 'play_combo', cardIds: selectedIds, targetId: effectiveTarget });
                  setSelectedIds([]);
                }}
              >
                Ghép bộ 2 (Cướp ngẫu nhiên)
              </button>
            )}
            {selectedIds.length > 0 && (
              <button type="button" className="btn" onClick={() => setSelectedIds([])}>
                Bỏ chọn ({selectedIds.length})
              </button>
            )}
          </div>

          <div className="card-hand-scroll">
            {myHand.map((c) => {
              if (isFavorTarget) {
                return (
                  <Card
                    key={c.id}
                    rank={c.label}
                    suit={c.type === 'defuse' ? 'green' : c.type === 'attack' ? 'red' : 'special'}
                    onClick={() => onMove({ type: 'give_favor_card', cardId: c.id })}
                  />
                );
              }
              const playableSingle = isMyTurn && !inReaction && c.type !== 'defuse' && c.type !== 'cat' && c.type !== 'nope';
              const canSelectCombo = isMyTurn && !inReaction;
              return (
                <Card
                  key={c.id}
                  rank={c.label}
                  suit={c.type === 'defuse' ? 'green' : c.type === 'attack' ? 'red' : 'special'}
                  selected={selectedIds.includes(c.id)}
                  disabled={!playableSingle && !canSelectCombo}
                  onClick={() => {
                    if (selectedIds.length > 0 || c.type === 'cat') {
                      toggleSelect(c.id);
                    } else if (playableSingle) {
                      onMove({ type: 'play', cardId: c.id, targetId: effectiveTarget });
                    }
                  }}
                />
              );
            })}
          </div>
        </div>
      }
      popover={popoverNode}
    />
  );
}

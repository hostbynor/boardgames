import { useState } from 'react';
import type { MeoNoMove, MeoNoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';
import type { CardArtProps } from '../../skins/types';

function meoSuit(type: string): NonNullable<CardArtProps['suit']> {
  switch (type) {
    case 'defuse': return 'green';
    case 'bomb':
    case 'attack': return 'red';
    case 'nope': return 'yellow';
    case 'skip':
    case 'see_future':
    case 'shuffle':
    case 'favor': return 'blue';
    default: return 'special';
  }
}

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
  const topDiscard = state.discardPile[state.discardPile.length - 1];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  let popoverNode = undefined;
  if (inReaction && state.pendingReaction) {
    popoverNode = (
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Phản ứng Nope (5s)</span>
        <p style={{ margin: 0, textAlign: 'center' }}>{state.pendingReaction.actionLabel}</p>
        <div className="board-action-bar">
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
      <div className="stack" style={{ gap: 4, alignItems: 'center' }}>
        <span className="osd rec">Bị Xin bài</span>
        <span style={{ fontSize: 'var(--text-sm)' }}>Chạm 1 lá trên tay bên dưới để đưa cho đối thủ.</span>
      </div>
    );
  } else if (state.pendingBombFor === viewerId) {
    popoverNode = (
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Đã Gỡ Bom! Giấu lại vào chồng bài</span>
        <div className="row" style={{ justifyContent: 'center' }}>
          <input
            type="number"
            aria-label="Vị trí giấu bom tính từ đỉnh"
            className="input game-num"
            style={{ width: 90 }}
            min={0}
            max={state.deck.length}
            value={bombPos}
            onChange={(e) => setBombPos(Math.max(0, Math.min(state.deck.length, Number(e.target.value) || 0)))}
          />
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              onFx?.('ĐÃ GIẤU BOM!');
              onMove({ type: 'reinsert_bomb', positionFromTop: bombPos });
            }}
          >
            Giấu vị trí #{bombPos} (0 = đỉnh)
          </button>
        </div>
      </div>
    );
  }

  const effectiveTarget = aliveOthers.some((p) => p.id === targetId) ? targetId : aliveOthers[0]?.id;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => {
            const dead = state.eliminated.includes(p.id);
            return (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${dead ? 'tag--danger' : ''}`}>
                {p.name}: {dead ? 'NỔ BOM!' : `${(state.hands[p.id] ?? []).length} lá`}
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s5)' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 4 }}>
              <Card rank="RÚT" faceDown disabled />
              <span className="osd game-num">Chồng bài: {state.deck.length}</span>
            </div>
            <div className="stack" style={{ alignItems: 'center', gap: 4 }}>
              {topDiscard ? (
                <div key={`${topDiscard.id}-${state.discardPile.length}`} className="nor-card-play">
                  <Card rank={topDiscard.label} suit={meoSuit(topDiscard.type)} label={topDiscard.label} disabled />
                </div>
              ) : (
                <div className="skin-card" style={{ justifyContent: 'center', opacity: 0.45 }}>
                  <span className="osd" style={{ fontSize: '0.8rem' }}>CHỒNG BỎ</span>
                </div>
              )}
              <span className="osd game-num">Đã bỏ: {state.discardPile.length}</span>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s2)' }}>
            <span className={`tag ${state.attacksRemaining > 1 ? 'tag--danger nor-pulse' : ''}`}>
              Cần rút: {state.attacksRemaining} lượt
            </span>
            {aliveOthers.length > 1 && (
              <select
                aria-label="Chọn mục tiêu"
                className="input"
                style={{ width: 'auto', minHeight: 38 }}
                value={effectiveTarget}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {aliveOthers.map((p) => (
                  <option key={p.id} value={p.id}>Mục tiêu: {p.name}</option>
                ))}
              </select>
            )}
          </div>

          {peek.length > 0 && (
            <div className="stack nor-card-enter" style={{ alignItems: 'center', gap: 4 }}>
              <span className="osd rec">Nhìn trước 3 lá trên cùng (trái → đỉnh):</span>
              <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                {peek.map((c, i) => (
                  <span key={`${c.id}-${i}`} className={`tag ${c.type === 'bomb' ? 'tag--danger' : 'tag--ok'}`}>
                    #{i + 1} {c.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dockHeight={164}
      dock={
        <div className="stack" style={{ gap: 6, width: '100%', alignItems: 'center' }}>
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
              Rút 1 lá ({state.deck.length})
            </button>
            {(selectedIds.length === 2 || selectedIds.length === 3 || selectedIds.length === 5) && (
              <button
                type="button"
                className="btn"
                disabled={!isMyTurn || !effectiveTarget}
                onClick={() => {
                  onFx?.(`GHÉP BỘ ${selectedIds.length}!`);
                  onMove({ type: 'play_combo', cardIds: selectedIds, targetId: effectiveTarget });
                  setSelectedIds([]);
                }}
              >
                Ghép bộ {selectedIds.length}
              </button>
            )}
            {selectedIds.length > 0 && (
              <button type="button" className="btn" onClick={() => setSelectedIds([])}>
                Bỏ chọn ({selectedIds.length})
              </button>
            )}
          </div>

          <div className="card-hand-scroll" style={{ justifyContent: myHand.length <= 6 ? 'center' : 'flex-start' }}>
            {myHand.map((c) => {
              if (isFavorTarget) {
                return (
                  <div key={c.id} className="nor-card-enter">
                    <Card
                      rank={c.label}
                      suit={meoSuit(c.type)}
                      label="Đưa lá này"
                      onClick={() => onMove({ type: 'give_favor_card', cardId: c.id })}
                    />
                  </div>
                );
              }
              const playableSingle = isMyTurn && !inReaction && c.type !== 'defuse' && c.type !== 'cat' && c.type !== 'nope';
              const canSelectCombo = isMyTurn && !inReaction;
              return (
                <div key={c.id} className="nor-card-enter">
                  <Card
                    rank={c.label}
                    suit={meoSuit(c.type)}
                    label={c.type === 'cat' ? 'Ghép bộ' : c.type === 'defuse' ? 'Tự động gỡ' : c.label}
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
                </div>
              );
            })}
          </div>
        </div>
      }
      popover={popoverNode}
    />
  );
}

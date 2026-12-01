import { useState } from 'react';
import type { BangRole, LoanTrieuMove, LoanTrieuState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_VI: Record<BangRole, string> = {
  sheriff: 'Chủ soái',
  deputy: 'Phó soái',
  outlaw: 'Phản tặc',
  renegade: 'Kẻ hai mặt',
};

export function LoanTrieuScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<LoanTrieuState, LoanTrieuMove>) {
  const [targetId, setTargetId] = useState<string>(players.find((p) => p.id !== viewerId)?.id ?? '');
  const Card = getGameSkin('loan-trieu').Card;
  const myHand = state.hands[viewerId] ?? [];
  const aliveOthers = players.filter((p) => p.id !== viewerId && (state.hp[p.id] ?? 0) > 0);
  const myRole = state.roles[viewerId];
  const effectiveTarget = aliveOthers.some((o) => o.id === targetId) ? targetId : aliveOthers[0]?.id;

  let popoverNode = undefined;
  if (state.pendingDefense?.targetId === viewerId) {
    const missCards = myHand.filter((c) => c.type === 'missed');
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}>
        <span className="osd rec">Bị bắn! Biện minh (12s)</span>
        <div className="row" style={{ justifyContent: 'center' }}>
          {missCards.length > 0 && (
            <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'defend', cardId: missCards[0].id })}>
              Dùng Né đòn
            </button>
          )}
          <button type="button" className="btn btn--danger" onClick={() => onMove({ type: 'take_hit' })}>
            Chịu đòn (-1 HP)
          </button>
        </div>
      </div>
    );
  } else if (state.pendingDiscardFor === viewerId) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--border-strong)', minWidth: 260 }}>
        <span className="osd rec">Chọn lá bài để bỏ xuống bằng số HP ({state.hp[viewerId]})</span>
      </div>
    );
  }

  const isDiscardMode = state.pendingDiscardFor === viewerId;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p) => {
            const hp = state.hp[p.id] ?? 0;
            const isSheriff = state.roles[p.id] === 'sheriff';
            return (
              <span key={p.id} className={`tag ${hp <= 0 ? 'tag--danger' : isSheriff ? 'tag--warn' : ''}`}>
                {p.name} {isSheriff ? '★' : ''}: {hp} HP · {(state.hands[p.id] ?? []).length} lá
                {state.inJail?.[p.id] ? ' [Ngục]' : ''}
                {state.dynamiteHolder === p.id ? ' [Nổ]' : ''}
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="card" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 480, width: '100%' }}>
          <span className="tag tag--ok">Vai trò của bạn: {ROLE_VI[myRole]} · Tầm bắn {state.weaponRange?.[viewerId] ?? 1}</span>
          <p style={{ margin: 0 }}>{state.lastActionText}</p>
        </div>
      }
      dockHeight={148}
      dock={
        <div className="stack" style={{ gap: 'var(--s2)', width: '100%' }}>
          <div className="board-action-bar">
            {aliveOthers.length > 0 && (
              <select
                aria-label="Chọn mục tiêu"
                className="input"
                style={{ width: 'auto' }}
                value={effectiveTarget}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {aliveOthers.map((o) => (
                  <option key={o.id} value={o.id}>
                    Nhắm: {o.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || Boolean(state.pendingDefense) || isDiscardMode}
              onClick={() => onMove({ type: 'end_turn' })}
            >
              Kết thúc lượt
            </button>
          </div>

          <div className="card-hand-scroll">
            {myHand.map((c) => {
              if (isDiscardMode) {
                return (
                  <Card
                    key={c.id}
                    rank={c.label}
                    suit="red"
                    onClick={() => onMove({ type: 'discard_card', cardId: c.id })}
                  />
                );
              }
              const disabled =
                !isMyTurn ||
                Boolean(state.pendingDefense) ||
                c.type === 'missed' ||
                (c.type === 'bang' && state.bangPlayedThisTurn);
              return (
                <Card
                  key={c.id}
                  rank={c.label}
                  suit={c.type === 'bang' || c.type === 'gatling' ? 'red' : c.type === 'beer' ? 'green' : 'blue'}
                  disabled={disabled}
                  onClick={() => {
                    if (c.type === 'bang' || c.type === 'gatling') onFx?.('PẰNG!', true);
                    onMove({ type: 'play', cardId: c.id, targetId: effectiveTarget });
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

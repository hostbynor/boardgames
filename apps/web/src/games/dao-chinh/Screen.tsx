import { useState } from 'react';
import type { CoupRole, DaoChinhMove, DaoChinhState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_NAME: Record<CoupRole, string> = {
  duke: 'Công Tước',
  assassin: 'Sát Thủ',
  captain: 'Thuyền Trưởng',
  ambassador: 'Đại Sứ',
  contessa: 'Nữ Bá Tước',
};

export function DaoChinhScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<DaoChinhState, DaoChinhMove>) {
  const [targetId, setTargetId] = useState<string>(
    players.find((p) => p.id !== viewerId)?.id ?? '',
  );
  const [exchangeIds, setExchangeIds] = useState<string[]>([]);
  const myCoins = state.coins[viewerId] ?? 0;
  const myCards = state.influences[viewerId] ?? [];
  const others = players.filter(
    (p) => p.id !== viewerId && (state.influences[p.id] ?? []).some((c) => !c.revealed),
  );
  const effectiveTarget = others.some((o) => o.id === targetId) ? targetId : others[0]?.id;

  let popoverNode = undefined;
  if (state.pendingLoss?.playerId === viewerId) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}>
        <span className="osd rec">Chọn 1 lá ảnh hưởng để lật bỏ</span>
        <div className="row" style={{ justifyContent: 'center' }}>
          {myCards
            .filter((c) => !c.revealed)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                className="btn btn--danger"
                onClick={() => onMove({ type: 'choose_lose_card', cardId: c.id })}
              >
                Bỏ {ROLE_NAME[c.role]}
              </button>
            ))}
        </div>
      </div>
    );
  } else if (state.pendingExchange?.playerId === viewerId) {
    const keepCount = state.pendingExchange.keepCount;
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--border-strong)', minWidth: 280 }}>
        <span className="osd">Đại sứ: chọn {keepCount} lá để giữ lại</span>
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {state.pendingExchange.options.map((c) => {
            const sel = exchangeIds.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                className={`btn ${sel ? 'btn--primary' : ''}`}
                onClick={() =>
                  setExchangeIds((prev) =>
                    prev.includes(c.id) ? prev.filter((x) => x !== c.id) : prev.length < keepCount ? [...prev, c.id] : prev,
                  )
                }
              >
                {ROLE_NAME[c.role]}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn--primary"
          disabled={exchangeIds.length !== keepCount}
          onClick={() => {
            onMove({ type: 'finish_exchange', keepCardIds: exchangeIds });
            setExchangeIds([]);
          }}
        >
          Xác nhận giữ {keepCount} lá
        </button>
      </div>
    );
  } else if (state.pending && isMyTurn) {
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--border-strong)', minWidth: 260 }}>
        <span className="osd rec">Phản ứng hành động</span>
        <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'pass_reaction' })}>
            Cho qua
          </button>
          {(state.pending.claimedRole || state.pending.blockedWithRole) && (
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                onFx?.('THÁCH ĐẤU!', true);
                onMove({ type: 'challenge' });
              }}
            >
              Thách đấu nói dối!
            </button>
          )}
          {!state.pending.blockerId && state.pending.action === 'foreign_aid' && (
            <button type="button" className="btn" onClick={() => onMove({ type: 'block', role: 'duke' })}>
              Chặn (Công Tước)
            </button>
          )}
          {!state.pending.blockerId && state.pending.targetId === viewerId && state.pending.action === 'assassinate' && (
            <button type="button" className="btn" onClick={() => onMove({ type: 'block', role: 'contessa' })}>
              Chặn (Nữ Bá Tước)
            </button>
          )}
          {!state.pending.blockerId && state.pending.targetId === viewerId && state.pending.action === 'steal' && (
            <>
              <button type="button" className="btn" onClick={() => onMove({ type: 'block', role: 'captain' })}>
                Chặn (Thuyền Trưởng)
              </button>
              <button type="button" className="btn" onClick={() => onMove({ type: 'block', role: 'ambassador' })}>
                Chặn (Đại Sứ)
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p) => {
            const cards = state.influences[p.id] ?? [];
            const aliveCount = cards.filter((c) => !c.revealed).length;
            return (
              <span key={p.id} className={`tag ${aliveCount === 0 ? 'tag--danger' : ''}`}>
                {p.name}: {state.coins[p.id] ?? 0} xu · {aliveCount}/2 lá
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="stack" style={{ alignItems: 'center', justifyContent: 'center', gap: 'var(--s3)', width: '100%' }}>
          <div className="card" style={{ alignItems: 'center', textAlign: 'center', maxWidth: 480, width: '100%' }}>
            <span className="osd">Trạng thái bàn</span>
            <p style={{ margin: 0 }}>{state.lastActionText}</p>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {myCards.map((c) => (
              <span key={c.id} className={`tag ${c.revealed ? 'tag--danger' : 'tag--ok'}`}>
                {ROLE_NAME[c.role]} {c.revealed ? '(Đã mất)' : '(Ẩn)'}
              </span>
            ))}
          </div>
        </div>
      }
      dockHeight={124}
      dock={
        !state.pending && !state.pendingLoss && !state.pendingExchange ? (
          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {others.length > 0 && (
              <select
                aria-label="Chọn mục tiêu"
                className="input"
                style={{ width: 'auto' }}
                value={effectiveTarget}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    Mục tiêu: {o.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'income' })}>
              Thu nhập (+1)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'foreign_aid' })}>
              Viện trợ (+2)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'tax' })}>
              Thu thuế (+3)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'steal', targetId: effectiveTarget })}>
              Cướp (+2)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'exchange' })}>
              Tráo bài
            </button>
            <button type="button" className="btn btn--danger" disabled={!isMyTurn || myCoins < 3 || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'assassinate', targetId: effectiveTarget })}>
              Ám sát (-3)
            </button>
            <button type="button" className="btn btn--primary" disabled={!isMyTurn || myCoins < 7} onClick={() => onMove({ type: 'action', action: 'coup', targetId: effectiveTarget })}>
              Đảo chính (-7)
            </button>
          </div>
        ) : (
          <span className="osd">{state.lastActionText}</span>
        )
      }
      popover={popoverNode}
    />
  );
}

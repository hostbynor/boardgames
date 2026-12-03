import { useState } from 'react';
import type { CoupRole, DaoChinhMove, DaoChinhState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { CoupRoleSvg } from '../../skins/cardArt.svg';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_INFO: Record<CoupRole, { name: string; power: string; color: string }> = {
  duke: { name: 'Công Tước', power: 'Thu thuế +3 · Chặn Viện trợ', color: 'var(--team-3)' },
  assassin: { name: 'Sát Thủ', power: 'Ám sát (-3 xu)', color: 'var(--team-1)' },
  captain: { name: 'Thuyền Trưởng', power: 'Cướp +2 · Chặn Cướp', color: 'var(--team-2)' },
  ambassador: { name: 'Đại Sứ', power: 'Tráo 2 lá · Chặn Cướp', color: 'var(--team-4)' },
  contessa: { name: 'Nữ Bá Tước', power: 'Chặn Ám sát', color: 'var(--rec)' },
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
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Chọn 1 lá ảnh hưởng để lật bỏ</span>
        <div className="board-action-bar">
          {myCards
            .filter((c) => !c.revealed)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                className="btn btn--danger"
                onClick={() => onMove({ type: 'choose_lose_card', cardId: c.id })}
              >
                Bỏ {ROLE_INFO[c.role].name}
              </button>
            ))}
        </div>
      </div>
    );
  } else if (state.pendingExchange?.playerId === viewerId) {
    const keepCount = state.pendingExchange.keepCount;
    popoverNode = (
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Đại sứ: chọn {keepCount} lá để giữ lại</span>
        <div className="row" style={{ justifyContent: 'center' }}>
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
                {ROLE_INFO[c.role].name}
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
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Phản ứng hành động</span>
        <div className="row" style={{ justifyContent: 'center' }}>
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
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => {
            const cards = state.influences[p.id] ?? [];
            const aliveCount = cards.filter((c) => !c.revealed).length;
            return (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${aliveCount === 0 ? 'tag--danger' : ''}`}>
                {p.name}: {state.coins[p.id] ?? 0} xu · {aliveCount}/2 lá
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="osd">Ảnh hưởng của bạn</span>
            <span className="tag tag--warn game-num">Kho bạc: {myCoins} xu</span>
          </div>

          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s4)' }}>
            {myCards.map((c) => {
              const info = ROLE_INFO[c.role];
              return (
                <div
                  key={c.id}
                  className="nor-card-enter"
                  style={{
                    width: 152,
                    padding: 'var(--s3)',
                    border: 'var(--line) solid',
                    borderColor: c.revealed ? 'var(--danger)' : info.color,
                    background: 'var(--bg)',
                    opacity: c.revealed ? 0.55 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    textAlign: 'center',
                    boxShadow: c.revealed ? undefined : `inset 0 4px 0 0 ${info.color}`,
                  }}
                >
                  <span style={{ color: c.revealed ? 'var(--danger)' : info.color }}>
                    <CoupRoleSvg role={c.role} size={34} />
                  </span>
                  <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem', textDecoration: c.revealed ? 'line-through' : 'none' }}>
                    {info.name}
                  </strong>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)', lineHeight: 1.25 }}>
                    {c.revealed ? 'ĐÃ LẬT · BỊ LOẠI' : info.power}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dockHeight={132}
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
              Thuế +3 (Công Tước)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'steal', targetId: effectiveTarget })}>
              Cướp +2 (Thuyền Trưởng)
            </button>
            <button type="button" className="btn" disabled={!isMyTurn || myCoins >= 10} onClick={() => onMove({ type: 'action', action: 'exchange' })}>
              Tráo bài (Đại Sứ)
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

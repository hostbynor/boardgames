import { useState } from 'react';
import type { BangRole, LoanTrieuMove, LoanTrieuState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_VI: Record<BangRole, { name: string; goal: string }> = {
  sheriff: { name: 'Chủ soái ★', goal: 'Tiêu diệt Phản tặc & Kẻ hai mặt' },
  deputy: { name: 'Phó soái', goal: 'Bảo vệ Chủ soái đến cùng' },
  outlaw: { name: 'Phản tặc', goal: 'Hạ gục Chủ soái để thắng' },
  renegade: { name: 'Kẻ hai mặt', goal: 'Trở thành người sống sót cuối cùng' },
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
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Bị bắn! Biện minh trong 12s</span>
        <div className="board-action-bar">
          {missCards.length > 0 && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                onFx?.('NÉ ĐÒN!');
                onMove({ type: 'defend', cardId: missCards[0].id });
              }}
            >
              Dùng Né đòn ({missCards.length})
            </button>
          )}
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              onFx?.('-1 HP', true);
              onMove({ type: 'take_hit' });
            }}
          >
            Chịu đòn (-1 HP)
          </button>
        </div>
      </div>
    );
  } else if (state.pendingDiscardFor === viewerId) {
    popoverNode = (
      <div className="stack" style={{ gap: 4, alignItems: 'center' }}>
        <span className="osd rec">Quá giới hạn bài</span>
        <span style={{ fontSize: 'var(--text-sm)' }}>Chọn lá bài bên dưới để bỏ xuống bằng số HP ({state.hp[viewerId]}).</span>
      </div>
    );
  }

  const isDiscardMode = state.pendingDiscardFor === viewerId;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p) => {
            const hp = state.hp[p.id] ?? 0;
            const maxHp = state.roles[p.id] === 'sheriff' ? 5 : 4;
            const isSheriff = state.roles[p.id] === 'sheriff';
            return (
              <div
                key={p.id}
                className={`tag ${hp <= 0 ? 'tag--danger' : isSheriff ? 'tag--warn' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <span>{p.name}{isSheriff ? ' ★' : ''}</span>
                <span className="nor-pip-row" aria-label={`${hp} máu`}>
                  {Array.from({ length: maxHp }, (_, hi) => (
                    <span key={hi} className={`nor-pip ${hi < hp ? 'nor-pip--filled' : ''}`} />
                  ))}
                </span>
                <span className="game-num">{(state.hands[p.id] ?? []).length} lá</span>
                {state.inJail?.[p.id] && <span>[Ngục]</span>}
                {state.dynamiteHolder === p.id && <span>[Nổ]</span>}
              </div>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="tag tag--ok">{ROLE_VI[myRole].name}</span>
            <span className="tag game-num">Tầm bắn: {state.weaponRange?.[viewerId] ?? 1}</span>
            <span className="tag game-num">HP: {state.hp[viewerId] ?? 0}</span>
          </div>
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
            Mục tiêu phe: {ROLE_VI[myRole].goal}
          </span>
          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dockHeight={164}
      dock={
        <div className="stack" style={{ gap: 6, width: '100%' }}>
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
                    Nhắm: {o.name} ({state.hp[o.id] ?? 0} HP)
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

          <div className="card-hand-scroll" style={{ justifyContent: myHand.length <= 6 ? 'center' : 'flex-start' }}>
            {myHand.map((c) => {
              if (isDiscardMode) {
                return (
                  <div key={c.id} className="nor-card-enter">
                    <Card
                      rank={c.label}
                      suit="red"
                      label="Bỏ lá này"
                      onClick={() => onMove({ type: 'discard_card', cardId: c.id })}
                    />
                  </div>
                );
              }
              const disabled =
                !isMyTurn ||
                Boolean(state.pendingDefense) ||
                c.type === 'missed' ||
                (c.type === 'bang' && state.bangPlayedThisTurn);
              return (
                <div key={c.id} className="nor-card-enter">
                  <Card
                    rank={c.label}
                    suit={c.type === 'bang' || c.type === 'gatling' ? 'red' : c.type === 'beer' ? 'green' : 'blue'}
                    label={c.type === 'missed' ? 'Tự động né' : c.label}
                    disabled={disabled}
                    onClick={() => {
                      if (c.type === 'bang' || c.type === 'gatling') onFx?.('PẰNG!', true);
                      onMove({ type: 'play', cardId: c.id, targetId: effectiveTarget });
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

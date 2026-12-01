import { useState } from 'react';
import { CLUE_ROOMS, CLUE_SUSPECTS, CLUE_WEAPONS, type HoSoMatMove, type HoSoMatState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function HoSoMatScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<HoSoMatState, HoSoMatMove>) {
  const [suspect, setSuspect] = useState<string>(CLUE_SUSPECTS[0]);
  const [room, setRoom] = useState<string>(CLUE_ROOMS[0]);
  const [weapon, setWeapon] = useState<string>(CLUE_WEAPONS[0]);

  const known = new Set(state.knownCards[viewerId] ?? []);
  const myHand = state.hands[viewerId] ?? [];
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;

  return (
    <TabletopFrame
      top={
        <div className="stack" style={{ gap: 2, width: '100%' }}>
          <span className="osd">
            Bài bạn: {myHand.join(' · ') || 'Không có'}
            {state.faceUpCards?.length > 0 ? ` | Lật ngửa: ${state.faceUpCards.join(', ')}` : ''}
          </span>
          <span className="osd">{state.lastActionText}</span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 640, gap: 'var(--s2)' }}>
          <div className="grid" style={{ gap: 'var(--s2)' }}>
            {[
              { title: 'Nghi phạm', items: CLUE_SUSPECTS },
              { title: 'Địa điểm', items: CLUE_ROOMS },
              { title: 'Hung khí', items: CLUE_WEAPONS },
            ].map((group) => (
              <div key={group.title} className="card" style={{ padding: 'var(--s3)', gap: 4 }}>
                <span className="osd">{group.title}</span>
                {group.items.map((item) => {
                  const ruledOut = known.has(item);
                  return (
                    <div key={item} style={{ textDecoration: ruledOut ? 'line-through' : 'none', opacity: ruledOut ? 0.5 : 1, fontSize: 'var(--text-sm)' }}>
                      {ruledOut ? '✕ ' : '○ '}{item}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {state.deductionLog?.length > 0 && (
            <div className="card" style={{ padding: 'var(--s2) var(--s3)', gap: 2 }}>
              <span className="osd">Nhật ký loại trừ</span>
              {state.deductionLog.slice(0, 3).map((e, i) => (
                <span key={i} style={{ fontSize: 'var(--text-xs)' }}>
                  {nameOf(e.askerId)} hỏi ({e.suspect}, {e.room}, {e.weapon}) →{' '}
                  {e.passedPlayers.length > 0 ? `Bỏ qua: ${e.passedPlayers.map(nameOf).join(', ')}` : 'Không ai bỏ qua'}
                  {e.responderId ? ` · ${nameOf(e.responderId)} đã cho xem` : ' · Không ai có'}
                </span>
              ))}
            </div>
          )}
        </div>
      }
      dockHeight={110}
      dock={
        <div className="stack" style={{ gap: 'var(--s2)', width: '100%', maxWidth: 640 }}>
          <div className="row">
            <select aria-label="Nghi phạm" className="input" style={{ flex: 1 }} value={suspect} onChange={(e) => setSuspect(e.target.value)}>
              {CLUE_SUSPECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select aria-label="Địa điểm" className="input" style={{ flex: 1 }} value={room} onChange={(e) => setRoom(e.target.value)}>
              {CLUE_ROOMS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select aria-label="Hung khí" className="input" style={{ flex: 1 }} value={weapon} onChange={(e) => setWeapon(e.target.value)}>
              {CLUE_WEAPONS.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
          <div className="board-action-bar">
            <button type="button" className="btn btn--primary" disabled={!isMyTurn || state.phase !== 'ask'} onClick={() => onMove({ type: 'ask', suspect, room, weapon })}>
              Hỏi cả bàn
            </button>
            <button
              type="button"
              className="btn btn--danger"
              disabled={!isMyTurn || state.phase === 'show'}
              onClick={() => {
                onFx?.('BUỘC TỘI!', true);
                onMove({ type: 'accuse', suspect, room, weapon });
              }}
            >
              Buộc tội ngay
            </button>
            {state.phase === 'decide' && (
              <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'end_turn' })}>
                Hết lượt
              </button>
            )}
          </div>
        </div>
      }
      popover={
        state.phase === 'show' && state.pendingShow?.responderId === viewerId ? (
          <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)' }}>
            <span className="osd rec">Chọn 1 lá khớp để cho người hỏi xem</span>
            <div className="row">
              {state.pendingShow.matches.map((card) => (
                <button key={card} type="button" className="btn btn--primary" onClick={() => onMove({ type: 'show_card', card })}>
                  Cho xem: {card}
                </button>
              ))}
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

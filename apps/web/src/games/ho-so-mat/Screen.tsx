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
  const myHandSet = new Set(myHand);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? id;

  const columns = [
    { title: 'NGHI PHẠM', items: CLUE_SUSPECTS, selected: suspect, onPick: setSuspect },
    { title: 'ĐỊA ĐIỂM', items: CLUE_ROOMS, selected: room, onPick: setRoom },
    { title: 'HUNG KHÍ', items: CLUE_WEAPONS, selected: weapon, onPick: setWeapon },
  ];

  return (
    <TabletopFrame
      top={
        <div className="stack" style={{ gap: 4, width: '100%' }}>
          <div className="row" style={{ justifyContent: 'space-between', width: '100%', gap: 6 }}>
            <div className="row" style={{ gap: 4 }}>
              <span className="osd">BÀI CỦA BẠN:</span>
              {myHand.length > 0 ? (
                myHand.map((card) => (
                  <span key={card} className="tag tag--ok">{card}</span>
                ))
              ) : (
                <span className="osd">Không có</span>
              )}
            </div>
            {state.faceUpCards?.length > 0 && (
              <span className="tag tag--warn">Lật ngửa: {state.faceUpCards.join(', ')}</span>
            )}
          </div>
          <span className="osd">{state.lastActionText}</span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 680, gap: 'var(--s2)' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(176px, 1fr))',
              gap: 'var(--s2)',
              width: '100%',
            }}
          >
            {columns.map((group) => {
              const remaining = group.items.filter((i) => !known.has(i)).length;
              return (
                <div key={group.title} className="card" style={{ padding: 'var(--s2)', gap: 4 }}>
                  <div className="row" style={{ justifyContent: 'space-between', borderBottom: 'var(--line) solid var(--border)', paddingBottom: 4 }}>
                    <span className="osd">{group.title}</span>
                    <span className="osd">CÒN {remaining}</span>
                  </div>
                  {group.items.map((item) => {
                    const ruledOut = known.has(item);
                    const inMyHand = myHandSet.has(item);
                    const isSelected = group.selected === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => group.onPick(item)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: '100%',
                          padding: '6px 8px',
                          minHeight: 34,
                          border: 'var(--line) solid var(--border)',
                          background: isSelected ? 'var(--bg)' : 'transparent',
                          color: 'var(--text)',
                          boxShadow: isSelected ? 'inset 0 0 0 2px var(--rec)' : undefined,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontSize: 'var(--text-sm)',
                          opacity: ruledOut ? 0.55 : 1,
                        }}
                      >
                        <span style={{ textDecoration: ruledOut ? 'line-through' : 'none' }}>
                          {ruledOut ? '✕ ' : '○ '}{item}
                        </span>
                        {inMyHand && <span className="osd" style={{ color: 'var(--ok)' }}>BÀI BẠN</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {state.deductionLog?.length > 0 && (
            <div className="nor-table-mat stack" style={{ padding: 'var(--s2) var(--s3)', gap: 4 }}>
              <span className="osd">NHẬT KÝ LOẠI TRỪ GẦN NHẤT</span>
              {state.deductionLog.slice(0, 3).map((e, i) => (
                <div
                  key={i}
                  className={i === 0 ? 'nor-card-enter' : undefined}
                  style={{
                    fontSize: 'var(--text-xs)',
                    borderLeft: i === 0 ? '2px solid var(--rec)' : '2px solid var(--border)',
                    paddingLeft: 8,
                  }}
                >
                  <strong>{nameOf(e.askerId)}</strong> hỏi ({e.suspect}, {e.room}, {e.weapon}) →{' '}
                  {e.passedPlayers.length > 0 ? `Bỏ qua: ${e.passedPlayers.map(nameOf).join(', ')}` : 'Không ai bỏ qua'}
                  {e.responderId ? ` · ${nameOf(e.responderId)} đã cho xem` : ' · Không ai có'}
                </div>
              ))}
            </div>
          )}
        </div>
      }
      dockHeight={116}
      dock={
        <div className="stack" style={{ gap: 6, width: '100%', maxWidth: 680 }}>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <select aria-label="Nghi phạm" className="input" style={{ flex: 1, minHeight: 44 }} value={suspect} onChange={(e) => setSuspect(e.target.value)}>
              {CLUE_SUSPECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select aria-label="Địa điểm" className="input" style={{ flex: 1, minHeight: 44 }} value={room} onChange={(e) => setRoom(e.target.value)}>
              {CLUE_ROOMS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select aria-label="Hung khí" className="input" style={{ flex: 1, minHeight: 44 }} value={weapon} onChange={(e) => setWeapon(e.target.value)}>
              {CLUE_WEAPONS.map((w) => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || state.phase !== 'ask'}
              onClick={() => {
                onFx?.('HỎI CẢ BÀN');
                onMove({ type: 'ask', suspect, room, weapon });
              }}
            >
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
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center', minWidth: 260 }}>
            <span className="osd rec">CHỌN 1 LÁ KHỚP ĐỂ CHO NGƯỜI HỎI XEM</span>
            <div className="row" style={{ justifyContent: 'center' }}>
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

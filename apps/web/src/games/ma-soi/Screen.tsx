import type { MaSoiMove, MaSoiState, WerewolfRole } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_VI: Record<WerewolfRole, string> = {
  villager: 'Dân làng',
  werewolf: 'Ma Sói',
  alpha_wolf: 'Sói Đầu Đàn',
  seer: 'Tiên tri',
  guard: 'Bảo vệ',
  witch: 'Phù thủy',
  fool: 'Thằng khờ',
  hunter: 'Thợ săn',
  cupid: 'Thần Tình Yêu',
  elder: 'Già làng',
  medium: 'Đồng cốt',
  cursed: 'Kẻ bị nguyền',
  mayor: 'Thị trưởng',
};

export function MaSoiScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<MaSoiState, MaSoiMove>) {
  const myRole = state.roles[viewerId] ?? 'villager';
  const seerNote = state.seerResult[viewerId];
  const medNote = state.mediumResult?.[viewerId];
  const targets = players.filter((p) => state.alive[p.id] && p.id !== viewerId);
  const canActNight = state.phase === 'night' && state.nightPending.includes(viewerId);
  const canActDay = state.phase === 'day_vote' && state.dayPending.includes(viewerId);
  const canActHunter = state.phase === 'hunter' && state.pendingHunterFor === viewerId;
  const active = isMyTurn || canActNight || canActDay || canActHunter;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span className="osd rec">
            Ngày {state.dayNumber} · {state.phase === 'night' ? 'BAN ĐÊM' : state.phase === 'hunter' ? 'THỢ SĂN' : 'BỎ PHIẾU'}
          </span>
          <span className="tag tag--ok">Vai: {ROLE_VI[myRole]}</span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 580, gap: 'var(--s2)' }}>
          <div className="card" style={{ alignItems: 'center', textAlign: 'center', padding: 'var(--s3)' }}>
            <p style={{ margin: 0 }}>{state.lastActionText}</p>
            {seerNote && <span className="tag tag--ok">Tiên tri soi được: {seerNote}</span>}
            {medNote && <span className="tag tag--warn">Đồng cốt: người vừa chết là {medNote}</span>}
            {state.lovers?.includes(viewerId) && (
              <span className="tag tag--danger">Bạn đang trong cặp Tình Nhân</span>
            )}
          </div>

          <div className="grid">
            {players.map((p) => (
              <div key={p.id} className="seat-card">
                <div className="seat-card__meta">
                  <div className="seat-card__name">{p.name}</div>
                  <span className={`tag ${state.alive[p.id] ? 'tag--ok' : 'tag--danger'}`}>
                    {state.alive[p.id] ? 'Còn sống' : 'Đã chết'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      }
      dockHeight={96}
      dock={
        <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
          {active ? (
            <>
              {myRole === 'witch' && state.phase === 'night' && !state.witchHealUsed && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onMove({ type: 'night_action', targetId: null, witchMode: 'heal' })}
                >
                  Cứu nạn nhân đêm nay
                </button>
              )}
              {targets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn--primary"
                  disabled={state.phase === 'night' && myRole === 'guard' && state.lastGuardTarget === p.id}
                  onClick={() => {
                    if (canActHunter) onMove({ type: 'hunter_shot', targetId: p.id });
                    else if (state.phase === 'night') {
                      onMove({
                        type: 'night_action',
                        targetId: p.id,
                        witchMode: myRole === 'witch' ? 'poison' : undefined,
                      });
                    } else onMove({ type: 'day_vote', targetId: p.id });
                  }}
                >
                  {canActHunter
                    ? `Bắn ${p.name}`
                    : state.phase === 'night'
                      ? myRole === 'witch'
                        ? `Đầu độc ${p.name}`
                        : `Chọn ${p.name}`
                      : `Treo cổ ${p.name}`}
                </button>
              ))}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (canActHunter) onMove({ type: 'hunter_shot', targetId: null });
                  else if (state.phase === 'night') {
                    onMove({ type: 'night_action', targetId: null, witchMode: myRole === 'witch' ? 'skip' : undefined });
                  } else onMove({ type: 'day_vote', targetId: null });
                }}
              >
                Bỏ qua
              </button>
            </>
          ) : (
            <span className="osd">Chờ người chơi khác hành động...</span>
          )}
        </div>
      }
    />
  );
}

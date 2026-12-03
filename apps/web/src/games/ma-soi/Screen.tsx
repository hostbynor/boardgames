import { useState } from 'react';
import type { MaSoiMove, MaSoiState, WerewolfRole } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const ROLE_INFO: Record<WerewolfRole, { name: string; team: 'DÂN' | 'SÓI' | 'ĐỘC LẬP'; desc: string; glyph: string }> = {
  villager: { name: 'Dân làng', team: 'DÂN', desc: 'Suy luận ban ngày để tìm và treo cổ Ma Sói.', glyph: '○' },
  werewolf: { name: 'Ma Sói', team: 'SÓI', desc: 'Hợp lực săn dân làng mỗi đêm, ngụy trang ban ngày.', glyph: '▲' },
  alpha_wolf: { name: 'Sói Đầu Đàn', team: 'SÓI', desc: 'Lãnh đạo bầy Sói săn mục tiêu mỗi đêm.', glyph: '▲' },
  seer: { name: 'Tiên tri', team: 'DÂN', desc: 'Mỗi đêm soi 1 người để biết phe thật của họ.', glyph: '◎' },
  guard: { name: 'Bảo vệ', team: 'DÂN', desc: 'Mỗi đêm bảo vệ 1 người (không lặp lại 2 đêm liên tiếp).', glyph: '■' },
  witch: { name: 'Phù thủy', team: 'DÂN', desc: 'Có bình cứu nạn nhân và bình độc giết 1 người.', glyph: '◆' },
  fool: { name: 'Thằng khờ', team: 'ĐỘC LẬP', desc: 'Thắng nếu bị dân làng bỏ phiếu treo cổ.', glyph: '★' },
  hunter: { name: 'Thợ săn', team: 'DÂN', desc: 'Khi bị loại được quyền kéo theo 1 mục tiêu.', glyph: '⌖' },
  cupid: { name: 'Thần Tình Yêu', team: 'DÂN', desc: 'Ghép đôi 2 người thành cặp Tình Nhân.', glyph: '♥' },
  elder: { name: 'Già làng', team: 'DÂN', desc: 'Chịu được 1 lần sói cắn đầu tiên.', glyph: '⊞' },
  medium: { name: 'Đồng cốt', team: 'DÂN', desc: 'Biết được phe của người vừa qua đời.', glyph: '◇' },
  cursed: { name: 'Kẻ bị nguyền', team: 'DÂN', desc: 'Bị sói cắn sẽ chuyển sang phe Ma Sói.', glyph: '✕' },
  mayor: { name: 'Thị trưởng', team: 'DÂN', desc: 'Phiếu bầu ban ngày có trọng lượng cao hơn.', glyph: '♛' },
};

export function MaSoiScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<MaSoiState, MaSoiMove>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const myRole = state.roles[viewerId] ?? 'villager';
  const roleMeta = ROLE_INFO[myRole];
  const seerNote = state.seerResult[viewerId];
  const medNote = state.mediumResult?.[viewerId];
  const targets = players.filter((p) => state.alive[p.id] && p.id !== viewerId);
  const canActNight = state.phase === 'night' && state.nightPending.includes(viewerId);
  const canActDay = state.phase === 'day_vote' && state.dayPending.includes(viewerId);
  const canActHunter = state.phase === 'hunter' && state.pendingHunterFor === viewerId;
  const active = isMyTurn || canActNight || canActDay || canActHunter;

  const isNight = state.phase === 'night';
  const validSelected =
    selectedId &&
    targets.some((t) => t.id === selectedId) &&
    !(isNight && myRole === 'guard' && state.lastGuardTarget === selectedId)
      ? selectedId
      : null;

  const triggerTargetAction = (targetId: string) => {
    const targetName = players.find((p) => p.id === targetId)?.name ?? '';
    if (canActHunter) {
      onFx?.(`BẮN ${targetName.toUpperCase()}!`, true);
      onMove({ type: 'hunter_shot', targetId });
    } else if (isNight) {
      onFx?.(myRole === 'witch' ? 'DÙNG ĐỘC!' : 'ĐÃ CHỌN ĐÊM!');
      onMove({
        type: 'night_action',
        targetId,
        witchMode: myRole === 'witch' ? 'poison' : undefined,
      });
    } else {
      onFx?.(`BẦU ${targetName.toUpperCase()}`);
      onMove({ type: 'day_vote', targetId });
    }
    setSelectedId(null);
  };

  const actionVerb = canActHunter
    ? 'Bắn kéo theo'
    : isNight
      ? myRole === 'witch'
        ? 'Đầu độc'
        : myRole === 'seer'
          ? 'Soi phe'
          : myRole === 'guard'
            ? 'Bảo vệ'
            : 'Chọn mục tiêu'
      : 'Treo cổ';

  const aliveCount = players.filter((p) => state.alive[p.id]).length;

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <div className="row" style={{ gap: 6 }}>
            <span className={`tag ${isNight ? 'tag--danger' : 'tag--warn'}`}>
              {isNight ? '☾ BAN ĐÊM' : state.phase === 'hunter' ? '⌖ THỢ SĂN' : '☀ BAN NGÀY'}
            </span>
            <span className="osd">NGÀY {state.dayNumber} · CÒN {aliveCount}/{players.length}</span>
          </div>
          <span className={`tag ${roleMeta.team === 'SÓI' ? 'tag--danger' : roleMeta.team === 'ĐỘC LẬP' ? 'tag--warn' : 'tag--ok'}`}>
            {roleMeta.glyph} {roleMeta.name} ({roleMeta.team})
          </span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 620, gap: 'var(--s2)' }}>
          <div
            className="nor-table-mat stack"
            style={{
              padding: 'var(--s3)',
              gap: 6,
              borderColor: isNight ? 'var(--rec)' : 'var(--border-strong)',
            }}
          >
            <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
              <span className="osd">VAI TRÒ CỦA BẠN: {roleMeta.glyph} {roleMeta.name.toUpperCase()}</span>
              <span className="osd">{active ? 'ĐẾN LƯỢT HÀNH ĐỘNG' : 'CHỜ DIỄN BIẾN'}</span>
            </div>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>{roleMeta.desc}</p>
            <div className="nor-action-feed" style={{ padding: '6px 10px' }}>
              <span style={{ fontSize: 'var(--text-sm)' }}>{state.lastActionText}</span>
            </div>
            {(seerNote || medNote || state.lovers?.includes(viewerId)) && (
              <div className="row" style={{ gap: 6 }}>
                {seerNote && <span className="tag tag--ok nor-card-enter">Tiên tri soi được: {seerNote}</span>}
                {medNote && <span className="tag tag--warn nor-card-enter">Đồng cốt: người vừa chết là {medNote}</span>}
                {state.lovers?.includes(viewerId) && (
                  <span className="tag tag--danger">♥ Bạn đang trong cặp Tình Nhân</span>
                )}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
              gap: 'var(--s2)',
              width: '100%',
            }}
          >
            {players.map((p) => {
              const alive = Boolean(state.alive[p.id]);
              const isMe = p.id === viewerId;
              const guardBlocked = isNight && myRole === 'guard' && state.lastGuardTarget === p.id;
              const selectable = active && alive && !isMe && !guardBlocked;
              const isSelected = validSelected === p.id;

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!selectable}
                  onClick={() => setSelectedId(isSelected ? null : p.id)}
                  className={`seat-card ${isSelected ? 'nor-piece-enter' : ''}`}
                  style={{
                    textAlign: 'left',
                    cursor: selectable ? 'pointer' : 'default',
                    opacity: alive ? (guardBlocked ? 0.55 : 1) : 0.45,
                    boxShadow: isSelected
                      ? 'inset 0 0 0 2px var(--rec)'
                      : isMe
                        ? 'inset 0 0 0 1px var(--ok)'
                        : undefined,
                    minHeight: 68,
                    padding: 'var(--s2)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                  }}
                >
                  <div className="seat-card__meta" style={{ width: '100%' }}>
                    <div className="row" style={{ justifyContent: 'space-between', width: '100%', gap: 4 }}>
                      <div className="seat-card__name" style={{ textDecoration: alive ? 'none' : 'line-through' }}>
                        {p.name}{isMe ? ' (Bạn)' : ''}
                      </div>
                      <span className="osd">{alive ? (isSelected ? '●' : '○') : '✕'}</span>
                    </div>
                    <div className="row" style={{ gap: 4, marginTop: 4 }}>
                      <span className={`tag ${alive ? 'tag--ok' : 'tag--danger'}`}>
                        {alive ? 'Còn sống' : 'Đã chết'}
                      </span>
                      {guardBlocked && <span className="tag tag--warn">Đêm trước</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      }
      dockHeight={108}
      dock={
        <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {active ? (
            <>
              {myRole === 'witch' && isNight && !state.witchHealUsed && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    onFx?.('CỨU NẠN NHÂN!');
                    onMove({ type: 'night_action', targetId: null, witchMode: 'heal' });
                  }}
                >
                  Cứu nạn nhân đêm nay
                </button>
              )}
              {validSelected ? (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => triggerTargetAction(validSelected)}
                >
                  {actionVerb} {players.find((p) => p.id === validSelected)?.name}
                </button>
              ) : (
                targets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="btn btn--primary"
                    disabled={isNight && myRole === 'guard' && state.lastGuardTarget === p.id}
                    onClick={() => triggerTargetAction(p.id)}
                  >
                    {canActHunter
                      ? `Bắn ${p.name}`
                      : isNight
                        ? myRole === 'witch'
                          ? `Đầu độc ${p.name}`
                          : `Chọn ${p.name}`
                        : `Treo cổ ${p.name}`}
                  </button>
                ))
              )}
              <button
                type="button"
                className="btn"
                onClick={() => {
                  if (canActHunter) onMove({ type: 'hunter_shot', targetId: null });
                  else if (isNight) {
                    onMove({ type: 'night_action', targetId: null, witchMode: myRole === 'witch' ? 'skip' : undefined });
                  } else onMove({ type: 'day_vote', targetId: null });
                  setSelectedId(null);
                }}
              >
                Bỏ qua
              </button>
            </>
          ) : (
            <span className="osd">
              {isNight ? '☾ Cả làng đang ngủ — chờ các vai đêm hoàn tất...' : 'Chờ người chơi khác hành động...'}
            </span>
          )}
        </div>
      }
    />
  );
}

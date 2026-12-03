import { useState } from 'react';
import { findChainCandidates, type NoiTuMove, type NoiTuState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function NoiTuScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<NoiTuState, NoiTuMove>) {
  const [tail, setTail] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  const isEn = state.config.language === 'en';
  const fullWord = isEn
    ? `${state.requiredPrefix}${tail.trim().toLowerCase()}`
    : `${state.requiredPrefix} ${tail.trim().toLowerCase()}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tail.trim() || !isMyTurn || state.pendingVote) return;
    onMove({ type: 'submit', word: fullWord });
    setTail('');
    setHint(null);
  };

  const handleRequestVote = () => {
    if (!tail.trim() || !isMyTurn || state.pendingVote) return;
    onFx?.('XIN BỎ PHIẾU!');
    onMove({ type: 'request_vote', word: fullWord });
    setTail('');
    setHint(null);
  };

  const handleShowHint = () => {
    if (isEn) return;
    const candidates = findChainCandidates(state.requiredPrefix, new Set(state.usedWords));
    setHint(candidates[0] ?? 'Không còn từ gợi ý.');
  };

  const pv = state.pendingVote;
  const canVote = Boolean(pv && pv.votersEligible.includes(viewerId) && !(viewerId in pv.votes));
  const voteCount = pv ? Object.keys(pv.votes).length : 0;
  const voteTotal = pv ? pv.votersEligible.length : 0;
  const acceptCount = pv ? Object.values(pv.votes).filter(Boolean).length : 0;

  return (
    <TabletopFrame
      dockHeight={116}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', width: '100%', justifyContent: 'space-between' }}>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6, overflowX: 'auto' }}>
            <span className="tag">{isEn ? `EN · ${state.config.enMatchChars} CHỮ` : 'TIẾNG VIỆT'}</span>
            {players.map((p) => {
              const out = state.eliminated.includes(p.id);
              const isMe = p.id === viewerId;
              return (
                <span
                  key={p.id}
                  className={`tag ${out ? 'tag--danger' : isMe ? 'tag--ok' : ''}`}
                  style={{ flexShrink: 0 }}
                >
                  {p.name}: {out ? 'LOẠI' : `${state.scores[p.id] ?? 0}đ`}
                </span>
              );
            })}
          </div>
          <span className="osd" style={{ flexShrink: 0 }}>
            {state.usedWords.length} TỪ
          </span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 560, alignItems: 'center', gap: 'var(--s2)' }}>
          <div
            className="nor-table-mat stack"
            style={{ width: '100%', padding: 'var(--s4)', alignItems: 'center', textAlign: 'center', gap: 'var(--s3)' }}
          >
            <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
              <span className="osd">PHẦN NỐI BẮT BUỘC</span>
              <span className="osd">XIN VOTE: {state.voteRequestsLeft}/2</span>
            </div>

            <div
              key={state.requiredPrefix}
              className="nor-piece-enter"
              style={{
                padding: '10px 24px',
                border: 'var(--line) solid var(--border-strong)',
                background: 'var(--bg)',
                boxShadow: 'inset 0 0 0 2px var(--rec)',
              }}
            >
              <h1 style={{ margin: 0, letterSpacing: '0.02em' }}>“{state.requiredPrefix}”</h1>
            </div>

            <div style={{ width: '100%' }}>
              <span className="osd" style={{ display: 'block', marginBottom: 6 }}>
                CHUỖI TỪ GẦN NHẤT
              </span>
              <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                {state.history.length === 0 ? (
                  <span className="osd">Chưa có từ nào trong chuỗi.</span>
                ) : (
                  state.history.slice(-8).map((item, idx, arr) => {
                    const isLatest = idx === arr.length - 1;
                    return (
                      <span
                        key={`${item.word}-${idx}`}
                        className={`tag ${isLatest ? 'tag--ok nor-card-enter' : ''}`}
                        style={{
                          boxShadow: isLatest ? 'inset 0 0 0 1px var(--ok)' : undefined,
                        }}
                      >
                        {item.word}
                        {!isLatest ? ' →' : ''}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="nor-action-feed" style={{ width: '100%', justifyContent: 'center' }}>
            <span className="osd">{state.lastActionText}</span>
          </div>

          {hint && (
            <div className="notice notice--ok nor-card-enter" style={{ width: '100%', textAlign: 'center' }}>
              Gợi ý hợp lệ: <strong>{hint}</strong>
            </div>
          )}
        </div>
      }
      popover={
        pv ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center', minWidth: 280 }}>
            <span className="osd rec">BỎ PHIẾU 8S · XÉT DUYỆT TỪ MỚI</span>
            <h2 style={{ margin: 0 }}>“{pv.word}”</h2>
            <span className="osd">
              Đã biểu quyết: {voteCount}/{voteTotal} (Đồng ý: {acceptCount})
            </span>
            <div className="game-meter" style={{ width: '100%' }}>
              <div
                className="game-meter__fill game-meter__fill--ok"
                style={{ width: `${voteTotal > 0 ? Math.round((voteCount / voteTotal) * 100) : 0}%` }}
              />
            </div>
            {canVote ? (
              <div className="row">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onMove({ type: 'cast_vote', accept: true })}
                >
                  Chấp nhận
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => onMove({ type: 'cast_vote', accept: false })}
                >
                  Bác bỏ
                </button>
              </div>
            ) : (
              <span className="osd">Đang chờ các người chơi khác bỏ phiếu...</span>
            )}
          </div>
        ) : null
      }
      dock={
        <form onSubmit={handleSubmit} className="stack" style={{ width: '100%', maxWidth: 560, gap: 6 }}>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
            <span
              className="tag"
              style={{
                flexShrink: 0,
                minHeight: 44,
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0 12px',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              {state.requiredPrefix}
            </span>
            <input
              className="input"
              style={{ flex: 1, minHeight: 44 }}
              disabled={!isMyTurn || Boolean(pv)}
              aria-label="Nhập phần từ nối còn lại"
              value={tail}
              onChange={(e) => setTail(e.target.value)}
              placeholder={isEn ? 'gõ phần chữ cái tiếp...' : 'gõ tiếng thứ 2...'}
            />
            <button type="submit" className="btn btn--primary" disabled={!isMyTurn || Boolean(pv) || !tail.trim()}>
              Gửi
            </button>
          </div>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap', gap: 6 }}>
            {players.length > 1 && (
              <button
                type="button"
                className="btn"
                disabled={!isMyTurn || Boolean(pv) || state.voteRequestsLeft <= 0 || !tail.trim()}
                onClick={handleRequestVote}
              >
                Xin bỏ phiếu ({state.voteRequestsLeft})
              </button>
            )}
            {!isEn && (
              <button type="button" className="btn" disabled={!isMyTurn || Boolean(pv)} onClick={handleShowHint}>
                Gợi ý
              </button>
            )}
            <button
              type="button"
              className="btn btn--danger"
              disabled={!isMyTurn || Boolean(pv)}
              onClick={() => onMove({ type: 'give_up' })}
            >
              Chịu
            </button>
          </div>
        </form>
      }
    />
  );
}

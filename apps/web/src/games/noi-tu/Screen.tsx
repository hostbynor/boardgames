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

  return (
    <TabletopFrame
      dockHeight={108}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <span className="tag">{isEn ? `EN (${state.config.enMatchChars} chữ)` : 'TIẾNG VIỆT'}</span>
          {players.map((p) => (
            <span key={p.id} className={`tag ${state.eliminated.includes(p.id) ? 'tag--danger' : ''}`}>
              {p.name}: {state.eliminated.includes(p.id) ? 'LOẠI' : `${state.scores[p.id] ?? 0}đ`}
            </span>
          ))}
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 520, alignItems: 'center' }}>
          <div className="card" style={{ width: '100%', alignItems: 'center', textAlign: 'center' }}>
            <span className="osd">Phần nối bắt buộc</span>
            <h1 style={{ margin: 0 }}>“{state.requiredPrefix}”</h1>
            <span className="osd">Đã nối {state.usedWords.length} từ · Lượt xin vote: {state.voteRequestsLeft}/2</span>
            <div className="row" style={{ justifyContent: 'center' }}>
              {state.history.slice(-6).map((item, idx) => (
                <span key={idx} className="tag">
                  {item.word}
                </span>
              ))}
            </div>
          </div>

          <p className="osd" style={{ margin: 0, textAlign: 'center' }}>{state.lastActionText}</p>
          {hint && <div className="notice notice--ok">Gợi ý: <strong>{hint}</strong></div>}
        </div>
      }
      popover={
        pv ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Bỏ phiếu 8s cho từ: “{pv.word}”</span>
            {canVote ? (
              <div className="row">
                <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'cast_vote', accept: true })}>
                  Chấp nhận
                </button>
                <button type="button" className="btn btn--danger" onClick={() => onMove({ type: 'cast_vote', accept: false })}>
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
        <form onSubmit={handleSubmit} className="stack" style={{ width: '100%', maxWidth: 540, gap: 6 }}>
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <span className="tag" style={{ flexShrink: 0 }}>{state.requiredPrefix}</span>
            <input
              className="input"
              style={{ flex: 1, minHeight: 44 }}
              disabled={!isMyTurn || Boolean(pv)}
              aria-label="Nhập phần từ nối còn lại"
              value={tail}
              onChange={(e) => setTail(e.target.value)}
              placeholder={isEn ? 'gõ phần chữ cái tiếp...' : 'gõ tiếng thứ 2...'}
            />
            <button type="submit" className="btn btn--primary" disabled={!isMyTurn || Boolean(pv)}>
              Gửi
            </button>
          </div>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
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
            <button type="button" className="btn btn--danger" disabled={!isMyTurn || Boolean(pv)} onClick={() => onMove({ type: 'give_up' })}>
              Chịu
            </button>
          </div>
        </form>
      }
    />
  );
}

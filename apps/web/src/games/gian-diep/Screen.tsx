import { useState } from 'react';
import type { GianDiepMove, GianDiepState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function GianDiepScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<GianDiepState, GianDiepMove>) {
  const [clue, setClue] = useState('');
  const [whiteGuess, setWhiteGuess] = useState('');
  const [hideWord, setHideWord] = useState(false);

  const myWord = state.words[viewerId] ?? '???';
  const isEliminated = state.eliminated.includes(viewerId);
  const alivePlayers = players.filter((p) => !state.eliminated.includes(p.id));
  const spokeThisRound = new Set(state.clues.slice(-alivePlayers.length).map((c) => c.playerId));

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <div className="row" style={{ gap: 6 }}>
            <span className={`tag ${state.phase === 'vote' ? 'tag--danger' : 'tag--ok'}`}>
              VÒNG {state.round} · {state.phase === 'clue' ? 'MÔ TẢ' : state.phase === 'vote' ? 'BỎ PHIẾU' : 'MR. WHITE'}
            </span>
            <span className="osd">CÒN {alivePlayers.length}/{players.length}</span>
          </div>
          <button
            type="button"
            className="btn"
            style={{ minHeight: 36, padding: '0 10px' }}
            onClick={() => setHideWord((v) => !v)}
          >
            {hideWord ? 'Hiện từ khóa' : 'Ẩn từ khóa'}
          </button>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 580, gap: 'var(--s2)' }}>
          <div
            className="nor-table-mat row"
            style={{
              padding: 'var(--s3)',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              borderColor: 'var(--border-strong)',
            }}
          >
            <div className="stack" style={{ gap: 2 }}>
              <span className="osd">TỪ KHÓA MẬT CỦA BẠN</span>
              <h2 style={{ margin: 0, letterSpacing: '0.02em' }}>
                {hideWord ? '● ● ● ● ●' : myWord}
              </h2>
            </div>
            <span className={`tag ${isEliminated ? 'tag--danger' : myWord === '???' ? 'tag--warn' : 'tag--ok'}`}>
              {isEliminated ? 'ĐÃ BỊ LOẠI' : myWord === '???' ? 'KHÔNG CÓ TỪ' : 'GIỮ BÍ MẬT'}
            </span>
          </div>

          <div className="row" style={{ gap: 6, width: '100%' }}>
            {players.map((p) => {
              const out = state.eliminated.includes(p.id);
              const spoke = spokeThisRound.has(p.id);
              return (
                <span
                  key={p.id}
                  className={`tag ${out ? 'tag--danger' : spoke ? 'tag--ok' : ''}`}
                  style={{ textDecoration: out ? 'line-through' : 'none', opacity: out ? 0.55 : 1 }}
                >
                  {out ? '✕ ' : spoke ? '✓ ' : '○ '}{p.name}
                </span>
              );
            })}
          </div>

          <div className="card" style={{ gap: 'var(--s2)', maxHeight: '34dvh', overflowY: 'auto', padding: 'var(--s3)' }}>
            <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
              <span className="osd">BẢNG GỢI Ý ({state.clues.length})</span>
              <span className="osd">{state.lastActionText}</span>
            </div>
            {state.clues.length === 0 ? (
              <span className="osd">Chưa có gợi ý nào — hãy mô tả khéo léo để không lộ từ khóa.</span>
            ) : (
              state.clues.map((c, idx) => {
                const name = players.find((p) => p.id === c.playerId)?.name ?? 'Người chơi';
                const isLatest = idx === state.clues.length - 1;
                return (
                  <div
                    key={`${c.playerId}-${idx}`}
                    className={`row ${isLatest ? 'nor-card-enter' : ''}`}
                    style={{
                      justifyContent: 'space-between',
                      borderBottom: 'var(--line) solid var(--border)',
                      padding: '6px 0',
                      gap: 'var(--s2)',
                    }}
                  >
                    <span className="tag" style={{ flexShrink: 0 }}>{name}</span>
                    <span style={{ fontWeight: isLatest ? 600 : 400, textAlign: 'right' }}>“{c.text}”</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      }
      dockHeight={92}
      dock={
        state.phase === 'clue' ? (
          <form
            className="row"
            style={{ width: '100%', maxWidth: 560, flexWrap: 'nowrap', gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!clue.trim() || !isMyTurn) return;
              onFx?.('ĐÃ GỬI GỢI Ý');
              onMove({ type: 'clue', text: clue });
              setClue('');
            }}
          >
            <input
              className="input"
              style={{ flex: 1, minHeight: 44 }}
              disabled={!isMyTurn}
              aria-label="Nhập gợi ý mô tả từ khóa"
              placeholder={isMyTurn ? 'Nhập 1 cụm từ mô tả ngắn...' : 'Chờ người chơi khác mô tả...'}
              value={clue}
              onChange={(e) => setClue(e.target.value)}
            />
            <button type="submit" className="btn btn--primary" disabled={!isMyTurn || !clue.trim()}>
              Gửi gợi ý
            </button>
          </form>
        ) : state.phase === 'vote' ? (
          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            <span className="osd" style={{ width: '100%', textAlign: 'center' }}>
              {isMyTurn ? 'CHỌN NGƯỜI NGHI LÀ GIÁN ĐIỆP ĐỂ LOẠI:' : 'Đang chờ các người chơi bỏ phiếu...'}
            </span>
            {players
              .filter((p) => !state.eliminated.includes(p.id) && p.id !== viewerId)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn--danger"
                  disabled={!isMyTurn}
                  onClick={() => {
                    onFx?.(`LOẠI ${p.name.toUpperCase()}`);
                    onMove({ type: 'vote', targetId: p.id });
                  }}
                >
                  Loại {p.name}
                </button>
              ))}
          </div>
        ) : (
          <span className="osd">Chờ Mr. White đoán từ khóa Dân thường...</span>
        )
      }
      popover={
        state.phase === 'mr_white_guess' && state.pendingMrWhiteId === viewerId ? (
          <form
            className="stack"
            style={{ gap: 'var(--s2)', minWidth: 280 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!whiteGuess.trim()) return;
              onFx?.('MR. WHITE ĐOÁN TỪ!', true);
              onMove({ type: 'mr_white_guess', word: whiteGuess });
              setWhiteGuess('');
            }}
          >
            <span className="osd rec">MR. WHITE — CƠ HỘI LẬT KÈO!</span>
            <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
              Đoán đúng từ khóa của phe Dân thường để giành chiến thắng ngay lập tức.
            </p>
            <input
              className="input"
              aria-label="Từ khóa Mr. White đoán"
              value={whiteGuess}
              onChange={(e) => setWhiteGuess(e.target.value)}
              placeholder="Nhập từ khóa..."
            />
            <button type="submit" className="btn btn--primary" disabled={!whiteGuess.trim()}>
              Xác nhận đoán
            </button>
          </form>
        ) : undefined
      }
    />
  );
}

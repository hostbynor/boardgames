import { useState } from 'react';
import type { GianDiepMove, GianDiepState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function GianDiepScreen({ state, players, viewerId, isMyTurn, onMove }: GameScreenProps<GianDiepState, GianDiepMove>) {
  const [clue, setClue] = useState('');
  const [whiteGuess, setWhiteGuess] = useState('');
  const myWord = state.words[viewerId] ?? '???';

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <span className="osd">Vòng {state.round} · Từ khóa: <strong>{myWord}</strong></span>
          <span className="osd">{state.lastActionText}</span>
        </div>
      }
      stage={
        <div className="stack" style={{ width: '100%', maxWidth: 540, gap: 'var(--s2)' }}>
          <span className="osd">Các gợi ý đã nói</span>
          <div className="card" style={{ gap: 'var(--s2)', maxHeight: '40dvh', overflowY: 'auto' }}>
            {state.clues.length === 0 ? (
              <span className="osd">Chưa có gợi ý nào.</span>
            ) : (
              state.clues.map((c, idx) => {
                const name = players.find((p) => p.id === c.playerId)?.name ?? 'Người chơi';
                return (
                  <div key={idx} className="row" style={{ justifyContent: 'space-between', borderBottom: 'var(--line) solid var(--border)', paddingBottom: 4 }}>
                    <strong>{name}</strong>
                    <span>“{c.text}”</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      }
      dockHeight={84}
      dock={
        state.phase === 'clue' ? (
          <form
            className="row"
            style={{ width: '100%', maxWidth: 540 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!clue.trim() || !isMyTurn) return;
              onMove({ type: 'clue', text: clue });
              setClue('');
            }}
          >
            <input
              className="input"
              style={{ flex: 1 }}
              disabled={!isMyTurn}
              placeholder="Nhập mô tả 1 cụm từ ngắn..."
              value={clue}
              onChange={(e) => setClue(e.target.value)}
            />
            <button type="submit" className="btn btn--primary" disabled={!isMyTurn}>
              Gửi gợi ý
            </button>
          </form>
        ) : state.phase === 'vote' ? (
          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {players
              .filter((p) => !state.eliminated.includes(p.id) && p.id !== viewerId)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="btn btn--danger"
                  disabled={!isMyTurn}
                  onClick={() => onMove({ type: 'vote', targetId: p.id })}
                >
                  Loại {p.name}
                </button>
              ))}
          </div>
        ) : (
          <span className="osd">Chờ Mr. White đoán từ khóa...</span>
        )
      }
      popover={
        state.phase === 'mr_white_guess' && state.pendingMrWhiteId === viewerId ? (
          <form
            className="card"
            style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!whiteGuess.trim()) return;
              onMove({ type: 'mr_white_guess', word: whiteGuess });
              setWhiteGuess('');
            }}
          >
            <span className="osd rec">Mr. White: Đoán từ khóa Dân thường!</span>
            <input className="input" value={whiteGuess} onChange={(e) => setWhiteGuess(e.target.value)} placeholder="Nhập từ khóa..." />
            <button type="submit" className="btn btn--primary">Xác nhận đoán</button>
          </form>
        ) : undefined
      }
    />
  );
}

import { useRef, useState } from 'react';
import type { VeDoanMove, VeDoanState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

export function VeDoanScreen({ state, players, viewerId, onMove }: GameScreenProps<VeDoanState, VeDoanMove>) {
  const [guess, setGuess] = useState('');
  const [drawingPts, setDrawingPts] = useState<{ x: number; y: number }[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);

  const drawerId = state.playerIds[state.drawerIndex];
  const isDrawer = viewerId === drawerId;
  const alreadyGuessed = state.guessedPlayers.includes(viewerId);

  const toNormalized = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
      y: Math.round(((e.clientY - rect.top) / rect.height) * 100),
    };
  };

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
          <div className="row">
            {players.map((p) => (
              <span key={p.id} className="tag">
                {p.name}: {state.scores[p.id] ?? 0}đ
              </span>
            ))}
          </div>
          <span className="osd">
            {isDrawer ? `Từ của bạn: ${state.secretWord ?? '...'}` : `Gợi ý: ${state.secretWord ?? '...'}`}
          </span>
        </div>
      }
      stage={
        <BoardViewport aspectWidth={4} aspectHeight={3} maxWidth={480}>
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            width="100%"
            height="100%"
            style={{
              border: 'var(--line) solid var(--border-strong)',
              background: 'var(--surface)',
              touchAction: 'none',
              display: 'block',
            }}
            onPointerDown={(e) => {
              if (!isDrawer || !state.secretWord) return;
              setDrawingPts([toNormalized(e)]);
            }}
            onPointerMove={(e) => {
              if (!isDrawer || drawingPts.length === 0) return;
              setDrawingPts((prev) => [...prev, toNormalized(e)]);
            }}
            onPointerUp={() => {
              if (!isDrawer || drawingPts.length === 0) return;
              onMove({ type: 'stroke', stroke: { points: drawingPts } });
              setDrawingPts([]);
            }}
          >
            {[...state.strokes, ...(drawingPts.length > 0 ? [{ points: drawingPts }] : [])].map((st, idx) => (
              <polyline
                key={idx}
                fill="none"
                stroke="var(--text)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={st.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
              />
            ))}
          </svg>
        </BoardViewport>
      }
      dockHeight={84}
      dock={
        isDrawer ? (
          <div className="board-action-bar">
            <button type="button" className="btn" disabled={!state.secretWord} onClick={() => onMove({ type: 'clear' })}>
              Xóa bảng
            </button>
            <button type="button" className="btn btn--primary" disabled={!state.secretWord} onClick={() => onMove({ type: 'finish_turn' })}>
              Xong lượt vẽ
            </button>
          </div>
        ) : (
          <form
            className="row"
            style={{ width: '100%', maxWidth: 520 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!guess.trim() || alreadyGuessed || !state.secretWord) return;
              onMove({ type: 'guess', text: guess });
              setGuess('');
            }}
          >
            <input
              className="input"
              style={{ flex: 1 }}
              disabled={alreadyGuessed || !state.secretWord}
              placeholder={alreadyGuessed ? 'Bạn đã đoán đúng!' : 'Đoán từ (đúng dấu tiếng Việt)...'}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button type="submit" className="btn btn--primary" disabled={alreadyGuessed || !state.secretWord}>
              Đoán
            </button>
            <button
              type="button"
              className="btn"
              disabled={!state.secretWord || state.reportedBy?.includes(viewerId)}
              onClick={() => onMove({ type: 'report_drawing' })}
            >
              Báo cáo
            </button>
          </form>
        )
      }
      popover={
        isDrawer && !state.secretWord ? (
          <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)' }}>
            <span className="osd rec">Chọn 1 từ để vẽ (10s)</span>
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              {state.wordOptions.map((opt) => (
                <button
                  key={opt.word}
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onMove({ type: 'pick_word', word: opt.word })}
                >
                  {opt.word} ({opt.difficulty})
                </button>
              ))}
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

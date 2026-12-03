import { useRef, useState } from 'react';
import type { VeDoanMove, VeDoanState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import type { GameScreenProps } from '../caro/Screen';

const BRUSH_SIZES = [
  { label: 'Mảnh', width: 1.4 },
  { label: 'Vừa', width: 2.4 },
  { label: 'Đậm', width: 4.0 },
] as const;

export function VeDoanScreen({ state, players, viewerId, onMove, onFx }: GameScreenProps<VeDoanState, VeDoanMove>) {
  const [guess, setGuess] = useState('');
  const [drawingPts, setDrawingPts] = useState<{ x: number; y: number }[]>([]);
  const [brushWidth, setBrushWidth] = useState<number>(2.4);
  const svgRef = useRef<SVGSVGElement>(null);

  const drawerId = state.playerIds[state.drawerIndex];
  const drawerName = players.find((p) => p.id === drawerId)?.name ?? 'Họa sĩ';
  const isDrawer = viewerId === drawerId;
  const alreadyGuessed = state.guessedPlayers.includes(viewerId);

  const toNormalized = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    return { x, y };
  };

  const commitStroke = () => {
    if (!isDrawer || drawingPts.length === 0) return;
    onMove({ type: 'stroke', stroke: { points: drawingPts } });
    setDrawingPts([]);
  };

  const wordChars = (state.secretWord ?? '').split('');

  return (
    <TabletopFrame
      top={
        <div className="stack" style={{ gap: 6, width: '100%' }}>
          <div className="row" style={{ justifyContent: 'space-between', width: '100%', gap: 6 }}>
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap', overflowX: 'auto' }}>
              {players.map((p) => {
                const drawing = p.id === drawerId;
                const guessed = state.guessedPlayers.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`tag ${drawing ? 'tag--warn' : guessed ? 'tag--ok' : ''}`}
                    style={{ flexShrink: 0 }}
                  >
                    {drawing ? '✎ ' : guessed ? '✓ ' : ''}{p.name}: {state.scores[p.id] ?? 0}đ
                  </span>
                );
              })}
            </div>
            <span className="osd" style={{ flexShrink: 0 }}>
              {isDrawer ? 'BẠN ĐANG VẼ' : `HỌA SĨ: ${drawerName.toUpperCase()}`}
            </span>
          </div>

          <div className="row" style={{ justifyContent: 'center', gap: 4 }}>
            <span className="osd" style={{ marginRight: 6 }}>
              {isDrawer ? 'TỪ CẦN VẼ:' : 'GỢI Ý:'}
            </span>
            {wordChars.length > 0 ? (
              wordChars.map((ch, idx) =>
                ch === ' ' ? (
                  <span key={idx} style={{ width: 10 }} />
                ) : (
                  <span
                    key={idx}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minWidth: 22,
                      height: 24,
                      borderBottom: '2px solid var(--border-strong)',
                      fontFamily: 'var(--font-osd)',
                      fontSize: 'var(--text-lg)',
                      color: isDrawer ? 'var(--rec)' : 'var(--text)',
                    }}
                  >
                    {ch === '_' ? '' : ch}
                  </span>
                ),
              )
            ) : (
              <span className="osd">Đang chờ họa sĩ chọn từ...</span>
            )}
          </div>
        </div>
      }
      stage={
        <BoardViewport aspectWidth={4} aspectHeight={3} maxWidth={540}>
          <svg
            ref={svgRef}
            viewBox="0 0 100 100"
            width="100%"
            height="100%"
            aria-label={isDrawer ? 'Bảng vẽ — kéo để vẽ nét' : 'Khung tranh họa sĩ đang vẽ'}
            style={{
              border: 'var(--line) solid var(--border-strong)',
              background: 'var(--surface)',
              touchAction: 'none',
              display: 'block',
              cursor: isDrawer && state.secretWord ? 'crosshair' : 'default',
            }}
            onPointerDown={(e) => {
              if (!isDrawer || !state.secretWord) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrawingPts([toNormalized(e)]);
            }}
            onPointerMove={(e) => {
              if (!isDrawer || drawingPts.length === 0) return;
              const next = toNormalized(e);
              setDrawingPts((prev) => {
                const last = prev[prev.length - 1];
                if (last && Math.abs(last.x - next.x) < 1 && Math.abs(last.y - next.y) < 1) return prev;
                return [...prev, next];
              });
            }}
            onPointerUp={commitStroke}
            onPointerCancel={commitStroke}
          >
            {/* Subtle drafting grid */}
            <g stroke="var(--border)" strokeWidth="0.3" opacity="0.45">
              {[20, 40, 60, 80].map((v) => (
                <g key={v}>
                  <line x1={v} y1="0" x2={v} y2="100" />
                  <line x1="0" y1={v} x2="100" y2={v} />
                </g>
              ))}
            </g>

            {state.strokes.length === 0 && drawingPts.length === 0 && (
              <text
                x="50"
                y="52"
                textAnchor="middle"
                fill="var(--muted)"
                fontSize="5"
                fontFamily="var(--font-osd)"
                opacity="0.7"
              >
                {isDrawer && state.secretWord ? 'KÉO CHUỘT HOẶC NGÓN TAY ĐỂ VẼ' : 'ĐANG CHỜ NÉT VẼ...'}
              </text>
            )}

            {[...state.strokes, ...(drawingPts.length > 0 ? [{ points: drawingPts }] : [])].map((st, idx) => (
              <polyline
                key={idx}
                fill="none"
                stroke="var(--text)"
                strokeWidth={brushWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={st.points.map((pt) => `${pt.x},${pt.y}`).join(' ')}
              />
            ))}
          </svg>
        </BoardViewport>
      }
      dockHeight={96}
      dock={
        isDrawer ? (
          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            <div className="row" style={{ gap: 4 }}>
              {BRUSH_SIZES.map((b) => (
                <button
                  key={b.label}
                  type="button"
                  className="btn"
                  style={{
                    boxShadow: brushWidth === b.width ? 'inset 0 0 0 2px var(--rec)' : undefined,
                  }}
                  onClick={() => setBrushWidth(b.width)}
                >
                  Nét {b.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn"
              disabled={!state.secretWord || state.strokes.length === 0}
              onClick={() => onMove({ type: 'clear' })}
            >
              Xóa bảng ({state.strokes.length})
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!state.secretWord}
              onClick={() => {
                onFx?.('XONG LƯỢT VẼ!');
                onMove({ type: 'finish_turn' });
              }}
            >
              Xong lượt vẽ
            </button>
          </div>
        ) : (
          <form
            className="row"
            style={{ width: '100%', maxWidth: 540, flexWrap: 'nowrap', gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!guess.trim() || alreadyGuessed || !state.secretWord) return;
              onMove({ type: 'guess', text: guess });
              setGuess('');
            }}
          >
            <input
              className="input"
              style={{ flex: 1, minHeight: 44 }}
              aria-label="Đoán từ họa sĩ đang vẽ"
              disabled={alreadyGuessed || !state.secretWord}
              placeholder={alreadyGuessed ? 'Bạn đã đoán đúng!' : 'Đoán từ (đúng dấu tiếng Việt)...'}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button type="submit" className="btn btn--primary" disabled={alreadyGuessed || !state.secretWord || !guess.trim()}>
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
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center', minWidth: 280 }}>
            <span className="osd rec">CHỌN 1 TỪ ĐỂ VẼ (10S)</span>
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--s2)' }}>
              {state.wordOptions.map((opt) => (
                <button
                  key={opt.word}
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onMove({ type: 'pick_word', word: opt.word })}
                >
                  {opt.word} · {opt.difficulty}
                </button>
              ))}
            </div>
          </div>
        ) : undefined
      }
    />
  );
}

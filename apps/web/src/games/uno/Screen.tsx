import { useState } from 'react';
import type { UnoColor, UnoMove, UnoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const COLOR_META: Record<UnoColor | 'wild', { text: string; sym: string; bg: string; teamClass: string }> = {
  red: { text: 'ĐỎ', sym: '▲', bg: 'var(--team-1)', teamClass: 'team-1' },
  blue: { text: 'XANH', sym: '●', bg: 'var(--team-2)', teamClass: 'team-2' },
  yellow: { text: 'VÀNG', sym: '■', bg: 'var(--team-3)', teamClass: 'team-3' },
  green: { text: 'LỤC', sym: '◆', bg: 'var(--team-4)', teamClass: 'team-4' },
  wild: { text: 'ĐỔI MÀU', sym: '★', bg: 'var(--text)', teamClass: '' },
};

function formatUnoRank(value: string): string {
  switch (value) {
    case 'skip': return '⊘';
    case 'reverse': return '⇄';
    case 'draw2': return '+2';
    case 'wild': return '★';
    case 'wild4': return '+4';
    default: return value.toUpperCase();
  }
}

function formatUnoLabel(color: UnoColor | 'wild', value: string): string {
  const cText = COLOR_META[color].text;
  switch (value) {
    case 'skip': return `CẤM · ${cText}`;
    case 'reverse': return `ĐẢO · ${cText}`;
    case 'draw2': return `+2 · ${cText}`;
    case 'wild': return 'ĐỔI MÀU';
    case 'wild4': return '+4 ĐỔI MÀU';
    default: return `${COLOR_META[color].sym} ${cText}`;
  }
}

export function UnoScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<UnoState, UnoMove>) {
  const [pendingWildId, setPendingWildId] = useState<string | null>(null);
  const [callUno, setCallUno] = useState(false);
  const Card = getGameSkin('uno').Card;
  const topCard = state.discardPile[state.discardPile.length - 1];
  const myHand = state.hands[viewerId] ?? [];
  const activeMeta = COLOR_META[state.activeColor];
  const totalInHands = Object.values(state.hands).reduce((sum, h) => sum + h.length, 0);
  const deckCount = state.deck.length > 0 ? state.deck.length : Math.max(0, 108 - totalInHands - state.discardPile.length);

  const isCardPlayable = (card: (typeof myHand)[number]) => {
    if (!isMyTurn) return false;
    if (state.drawnPlayableCardId && state.drawnPlayableCardId !== card.id) return false;
    if (state.pendingDrawCount > 0) {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    return card.color === 'wild' || card.color === state.activeColor || card.value === topCard.value;
  };

  return (
    <TabletopFrame
      dockHeight={164}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players
            .filter((p) => p.id !== viewerId)
            .map((p, idx) => {
              const count = (state.hands[p.id] ?? []).length;
              return (
                <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${count === 1 ? 'tag--danger' : ''}`}>
                  {p.name}: {count} lá {count === 1 ? '· CHÓT!' : `(${state.scores[p.id] ?? 0}đ)`}
                </span>
              );
            })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          {/* Active Color & Direction Banner */}
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span
              className="tag"
              style={{
                background: activeMeta.bg,
                color: 'var(--nga)',
                borderColor: activeMeta.bg,
                padding: '3px 10px',
              }}
            >
              MÀU HIỆN TẠI: {activeMeta.sym} {activeMeta.text}
            </span>
            <span className="osd">
              {state.direction === 1 ? '↻ CHIỀU THUẬN' : '↺ CHIỀU NGƯỢC'}
            </span>
          </div>

          {/* Draw & Discard Piles */}
          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s6)', padding: '6px 0' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 6 }}>
              <Card
                rank="RÚT"
                faceDown
                disabled={!isMyTurn || Boolean(state.drawnPlayableCardId)}
                label={`Chồng rút (${deckCount} lá)`}
                onClick={() => {
                  onFx?.(state.pendingDrawCount > 0 ? `+${state.pendingDrawCount} LÁ!` : 'RÚT BÀI');
                  onMove({ type: 'draw' });
                }}
              />
              <span className="osd game-num">Rút: {deckCount} lá</span>
            </div>

            <div className="stack" style={{ alignItems: 'center', gap: 6 }}>
              <div key={`${topCard.id}-${state.discardPile.length}`} className="nor-card-play">
                <Card
                  rank={formatUnoRank(topCard.value)}
                  suit={topCard.color}
                  label={formatUnoLabel(topCard.color, topCard.value)}
                />
              </div>
              <span className={`osd ${activeMeta.teamClass}`}>
                Bài trên bàn
              </span>
            </div>
          </div>

          {state.pendingDrawCount > 0 && (
            <span className="tag tag--danger nor-pulse">
              CỘNG DỒN PHẠT: +{state.pendingDrawCount} LÁ!
            </span>
          )}

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      popover={
        pendingWildId ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd rec">Chọn màu muốn đổi</span>
            <div className="row" style={{ justifyContent: 'center' }}>
              {(['red', 'blue', 'yellow', 'green'] as const).map((color) => {
                const m = COLOR_META[color];
                return (
                  <button
                    key={color}
                    type="button"
                    className="btn"
                    style={{
                      background: m.bg,
                      color: 'var(--nga)',
                      borderColor: m.bg,
                    }}
                    onClick={() => {
                      onMove({ type: 'play', cardId: pendingWildId, chosenColor: color, callUno });
                      onFx?.(`ĐỔI ${m.text}!`);
                      setPendingWildId(null);
                      setCallUno(false);
                    }}
                  >
                    {m.sym} {m.text}
                  </button>
                );
              })}
              <button type="button" className="btn" onClick={() => setPendingWildId(null)}>Hủy</button>
            </div>
          </div>
        ) : null
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="board-action-bar">
            {state.drawnPlayableCardId ? (
              <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pass_after_draw' })}>
                Giữ bài & Qua lượt
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                disabled={!isMyTurn}
                onClick={() => {
                  onFx?.(state.pendingDrawCount > 0 ? `+${state.pendingDrawCount} LÁ!` : 'RÚT BÀI');
                  onMove({ type: 'draw' });
                }}
              >
                {state.pendingDrawCount > 0 ? `Nhận +${state.pendingDrawCount} lá` : 'Rút 1 lá'}
              </button>
            )}
            {myHand.length === 2 && isMyTurn && (
              <button
                type="button"
                className={`btn ${callUno ? 'btn--primary' : 'btn--danger'}`}
                onClick={() => setCallUno((v) => !v)}
              >
                {callUno ? '✓ ĐÃ HÔ CHÓT!' : 'Hô Chót!'}
              </button>
            )}
            {state.unoVulnerableId && state.unoVulnerableId !== viewerId && (
              <button
                type="button"
                className="btn btn--danger nor-pulse"
                onClick={() => {
                  onFx?.('BẮT QUÊN CHÓT!', true);
                  onMove({ type: 'catch_uno', targetId: state.unoVulnerableId! });
                }}
              >
                Bắt quên Chót! (+2)
              </button>
            )}
          </div>

          <div className="card-hand-scroll">
            {myHand.map((card) => {
              const playable = isCardPlayable(card);
              return (
                <div key={card.id} className="nor-card-enter">
                  <Card
                    rank={formatUnoRank(card.value)}
                    suit={card.color}
                    label={formatUnoLabel(card.color, card.value)}
                    disabled={!playable}
                    onClick={() => {
                      if (card.color === 'wild') {
                        setPendingWildId(card.id);
                      } else {
                        if (myHand.length === 2 && callUno) onFx?.('CHÓT!', true);
                        else if (card.value === 'draw2') onFx?.('+2!', true);
                        else if (card.value === 'skip') onFx?.('CẤM LƯỢT!');
                        else if (card.value === 'reverse') onFx?.('ĐẢO CHIỀU!');
                        onMove({ type: 'play', cardId: card.id, callUno });
                        setCallUno(false);
                      }
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      }
    />
  );
}

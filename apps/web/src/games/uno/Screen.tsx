import { useState } from 'react';
import type { UnoColor, UnoMove, UnoState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const COLOR_LABEL: Record<UnoColor | 'wild', { text: string; sym: string }> = {
  red: { text: 'ĐỎ', sym: '▲' },
  blue: { text: 'XANH', sym: '●' },
  yellow: { text: 'VÀNG', sym: '■' },
  green: { text: 'LỤC', sym: '◆' },
  wild: { text: 'ĐỔI MÀU', sym: '★' },
};

export function UnoScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<UnoState, UnoMove>) {
  const [pendingWildId, setPendingWildId] = useState<string | null>(null);
  const [callUno, setCallUno] = useState(false);
  const Card = getGameSkin('uno').Card;
  const topCard = state.discardPile[state.discardPile.length - 1];
  const myHand = state.hands[viewerId] ?? [];

  return (
    <TabletopFrame
      dockHeight={148}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players
            .filter((p) => p.id !== viewerId)
            .map((p) => (
              <span key={p.id} className="tag">
                {p.name}: {(state.hands[p.id] ?? []).length} lá ({state.scores[p.id] ?? 0}đ)
              </span>
            ))}
        </div>
      }
      stage={
        <div className="stack" style={{ alignItems: 'center', gap: 'var(--s2)' }}>
          <div className="row" style={{ justifyContent: 'center', gap: 'var(--s5)' }}>
            <div className="stack" style={{ alignItems: 'center', gap: 4 }}>
              <Card rank="RÚT" faceDown disabled />
              <span className="osd">Còn {state.deck.length} lá</span>
            </div>
            <div className="stack" style={{ alignItems: 'center', gap: 4 }}>
              <Card rank={topCard.value.toUpperCase()} suit={topCard.color} label={COLOR_LABEL[topCard.color].text} />
              <span className={`tag ${state.activeColor === 'red' ? 'team-1' : state.activeColor === 'blue' ? 'team-2' : state.activeColor === 'yellow' ? 'team-3' : 'team-4'}`}>
                {COLOR_LABEL[state.activeColor].sym} {COLOR_LABEL[state.activeColor].text}
              </span>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <span className="osd">{state.direction === 1 ? '↻ Thuận' : '↺ Ngược'}</span>
            {state.pendingDrawCount > 0 && <span className="tag tag--danger">Cộng dồn +{state.pendingDrawCount}</span>}
          </div>
          <p className="osd" style={{ margin: 0, textAlign: 'center' }}>{state.lastActionText}</p>
        </div>
      }
      popover={
        pendingWildId ? (
          <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
            <span className="osd">Chọn màu muốn đổi</span>
            <div className="row">
              {(['red', 'blue', 'yellow', 'green'] as const).map((color, idx) => (
                <button
                  key={color}
                  type="button"
                  className={`btn team-${idx + 1}`}
                  onClick={() => {
                    onMove({ type: 'play', cardId: pendingWildId, chosenColor: color, callUno });
                    onFx?.(`ĐỔI ${COLOR_LABEL[color].text}`);
                    setPendingWildId(null);
                    setCallUno(false);
                  }}
                >
                  {COLOR_LABEL[color].sym} {COLOR_LABEL[color].text}
                </button>
              ))}
              <button type="button" className="btn" onClick={() => setPendingWildId(null)}>Hủy</button>
            </div>
          </div>
        ) : null
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            {state.drawnPlayableCardId ? (
              <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pass_after_draw' })}>
                Giữ bài & Qua lượt
              </button>
            ) : (
              <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'draw' })}>
                {state.pendingDrawCount > 0 ? `Nhận +${state.pendingDrawCount}` : 'Rút 1 lá'}
              </button>
            )}
            {myHand.length === 2 && isMyTurn && (
              <button type="button" className={`btn ${callUno ? 'btn--primary' : ''}`} onClick={() => setCallUno((v) => !v)}>
                {callUno ? 'ĐÃ HÔ CHÓT!' : 'Hô Chót!'}
              </button>
            )}
            {state.unoVulnerableId && state.unoVulnerableId !== viewerId && (
              <button
                type="button"
                className="btn btn--danger"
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
            {myHand.map((card) => (
              <Card
                key={card.id}
                rank={card.value.toUpperCase()}
                suit={card.color}
                label={COLOR_LABEL[card.color].text}
                disabled={!isMyTurn || (Boolean(state.drawnPlayableCardId) && state.drawnPlayableCardId !== card.id)}
                onClick={() => {
                  if (card.color === 'wild') {
                    setPendingWildId(card.id);
                  } else {
                    if (myHand.length === 2 && callUno) onFx?.('CHÓT!', true);
                    else if (card.value === 'draw2') onFx?.('+2!', true);
                    onMove({ type: 'play', cardId: card.id, callUno });
                    setCallUno(false);
                  }
                }}
              />
            ))}
          </div>
        </div>
      }
    />
  );
}

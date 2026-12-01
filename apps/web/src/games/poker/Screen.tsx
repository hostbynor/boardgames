import { useState } from 'react';
import { formatRank, type PokerMove, type PokerState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function PokerScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<PokerState, PokerMove>) {
  const [raiseStep, setRaiseStep] = useState(state.config.smallBlind * 2);
  const Card = getGameSkin('poker').Card;
  const myHand = state.hands[viewerId] ?? [];
  const toCall = Math.max(0, state.currentBet - (state.bets[viewerId] ?? 0));

  return (
    <TabletopFrame
      dockHeight={148}
      top={
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          {players.map((p) => (
            <span key={p.id} className={`tag ${state.folded.includes(p.id) ? 'tag--danger' : ''}`}>
              {p.name}: {state.chips[p.id] ?? 0}
              {state.bets[p.id] ? ` (+${state.bets[p.id]})` : ''}
            </span>
          ))}
        </div>
      }
      stage={
        <div className="stack" style={{ alignItems: 'center', gap: 'var(--s2)' }}>
          <div className="row">
            <span className="tag tag--ok">POT: {state.pot}</span>
            <span className="osd">Vòng {state.street.toUpperCase()} · Ván #{state.roundNumber}</span>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {Array.from({ length: 5 }, (_, i) => {
              const c = state.community[i];
              return c ? (
                <Card key={c.id} rank={formatRank(c.rank)} suit={c.suit} disabled />
              ) : (
                <Card key={`empty-${i}`} rank="?" faceDown disabled />
              );
            })}
          </div>
          <p className="osd" style={{ margin: 0, textAlign: 'center' }}>{state.lastActionText}</p>
        </div>
      }
      dock={
        <div className="stack" style={{ alignItems: 'center', gap: 6, width: '100%' }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            {myHand.map((c) => (
              <Card key={c.id} rank={formatRank(c.rank)} suit={c.suit} disabled />
            ))}
          </div>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            {state.street === 'showdown' ? (
              <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'next_hand' })}>
                Chia ván tiếp theo
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--danger" disabled={!isMyTurn} onClick={() => onMove({ type: 'fold' })}>
                  Úp
                </button>
                <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'check_call' })}>
                  {toCall === 0 ? 'Xem' : `Theo (${toCall})`}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn || (state.chips[viewerId] ?? 0) <= toCall}
                  onClick={() => {
                    onFx?.('TỐ!');
                    onMove({ type: 'raise', amount: raiseStep });
                  }}
                >
                  Tố +{raiseStep}
                </button>
                <input
                  type="number"
                  aria-label="Mức tố thêm"
                  className="input"
                  style={{ width: 78 }}
                  min={state.config.smallBlind * 2}
                  step={state.config.smallBlind * 2}
                  value={raiseStep}
                  onChange={(e) => setRaiseStep(Number(e.target.value))}
                />
              </>
            )}
          </div>
        </div>
      }
    />
  );
}

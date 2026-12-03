import { useState } from 'react';
import { formatRank, type PokerMove, type PokerState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

const STREETS = ['preflop', 'flop', 'turn', 'river', 'showdown'] as const;

export function PokerScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<PokerState, PokerMove>) {
  const minRaise = Math.max(state.config.smallBlind * 2, 10);
  const [raiseStep, setRaiseStep] = useState(minRaise);
  const Card = getGameSkin('poker').Card;
  const myHand = state.hands[viewerId] ?? [];
  const myChips = state.chips[viewerId] ?? 0;
  const toCall = Math.max(0, state.currentBet - (state.bets[viewerId] ?? 0));
  const maxExtraRaise = Math.max(0, myChips - toCall);

  return (
    <TabletopFrame
      dockHeight={168}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => {
            const folded = state.folded.includes(p.id);
            return (
              <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${folded ? 'tag--danger' : ''}`}>
                {p.name}: {state.chips[p.id] ?? 0}
                {state.bets[p.id] ? ` (+${state.bets[p.id]})` : ''}
                {folded ? ' · ÚP' : ''}
              </span>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat">
          {/* Street Progress Strip */}
          <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
            <span className="tag tag--ok game-num" style={{ fontSize: '1.15rem', padding: '2px 10px' }}>
              POT: {state.pot}
            </span>
            <div className="row" style={{ gap: 4 }}>
              {STREETS.map((st) => (
                <span
                  key={st}
                  className="osd"
                  style={{
                    fontSize: '0.82rem',
                    padding: '1px 5px',
                    border: 'var(--line) solid',
                    borderColor: state.street === st ? 'var(--rec)' : 'var(--border)',
                    color: state.street === st ? 'var(--rec)' : 'var(--muted)',
                  }}
                >
                  {st}
                </span>
              ))}
            </div>
          </div>

          {/* 5 Community Cards */}
          <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
            {Array.from({ length: 5 }, (_, i) => {
              const c = state.community[i];
              return c ? (
                <div key={c.id} className="nor-card-play">
                  <Card rank={formatRank(c.rank)} suit={c.suit} disabled />
                </div>
              ) : (
                <Card key={`empty-${i}`} rank="?" faceDown disabled />
              );
            })}
          </div>

          {state.street === 'showdown' && (
            <span className="tag tag--warn nor-hit-pop">SHOWDOWN · MỞ BÀI PHÂN THẮNG BẠI</span>
          )}

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dock={
        <div className="stack" style={{ alignItems: 'center', gap: 6, width: '100%' }}>
          <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
            {myHand.map((c) => (
              <div key={c.id} className="nor-card-enter">
                <Card rank={formatRank(c.rank)} suit={c.suit} disabled />
              </div>
            ))}
          </div>

          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {state.street === 'showdown' ? (
              <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'next_hand' })}>
                Chia ván tiếp theo
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--danger" disabled={!isMyTurn} onClick={() => onMove({ type: 'fold' })}>
                  Úp bài
                </button>
                <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'check_call' })}>
                  {toCall === 0 ? 'Xem (Check)' : `Theo (${toCall})`}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!isMyTurn || maxExtraRaise <= 0}
                  onClick={() => {
                    onFx?.(`TỐ +${raiseStep}!`);
                    onMove({ type: 'raise', amount: Math.min(raiseStep, maxExtraRaise) });
                  }}
                >
                  Tố +{Math.min(raiseStep, Math.max(minRaise, maxExtraRaise))}
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  disabled={!isMyTurn || maxExtraRaise <= 0}
                  onClick={() => {
                    onFx?.('ALL-IN!', true);
                    onMove({ type: 'raise', amount: maxExtraRaise });
                  }}
                >
                  All-in
                </button>
                <input
                  type="number"
                  aria-label="Mức tố thêm"
                  className="input game-num"
                  style={{ width: 76 }}
                  min={minRaise}
                  step={minRaise}
                  value={raiseStep}
                  onChange={(e) => setRaiseStep(Math.max(minRaise, Number(e.target.value) || minRaise))}
                />
              </>
            )}
          </div>
        </div>
      }
    />
  );
}

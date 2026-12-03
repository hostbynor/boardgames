import { useState } from 'react';
import type { BaiBipMove, BaiBipState } from '@boardgames/game-core';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

export function BaiBipScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<BaiBipState, BaiBipMove>) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const Card = getGameSkin('bai-bip').Card;
  const myHand = state.hands[viewerId] ?? [];

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev,
    );
  };

  return (
    <TabletopFrame
      dockHeight={164}
      top={
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => {
            const dead = state.eliminated.includes(p.id);
            const wires = state.wiresLeft[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className={`tag team-${(idx % 4) + 1} ${dead ? 'tag--danger' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <span>{p.name}</span>
                {dead ? (
                  <span>NỔ!</span>
                ) : (
                  <>
                    <span className="nor-pip-row" aria-label={`Còn ${wires}/6 dây bom`}>
                      {Array.from({ length: 6 }, (_, wi) => (
                        <span
                          key={wi}
                          className={`nor-wire ${wi >= wires ? 'nor-wire--cut' : wires <= 2 ? 'nor-wire--danger' : ''}`}
                        />
                      ))}
                    </span>
                    <span className="game-num">{(state.hands[p.id] ?? []).length} lá</span>
                  </>
                )}
              </div>
            );
          })}
        </div>
      }
      stage={
        <div className="nor-table-mat" style={{ maxWidth: 460 }}>
          <span className="osd">Vòng #{state.roundNumber} · Bài thật yêu cầu</span>
          <div
            key={state.targetRank + state.roundNumber}
            className="nor-hit-pop"
            style={{
              padding: '6px 26px',
              border: 'var(--line) solid var(--rec)',
              background: 'var(--bg)',
              fontFamily: 'var(--font-serif)',
              fontSize: '2.6rem',
              lineHeight: 1.1,
              color: 'var(--rec)',
            }}
          >
            {state.targetRank}
          </div>

          {state.lastPlay ? (
            <div key={`${state.lastPlay.playerId}-${state.lastPlay.cards.length}`} className="stack nor-card-play" style={{ alignItems: 'center', gap: 6 }}>
              <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
                {state.lastPlay.cards.map((_, i) => (
                  <Card key={i} rank="?" faceDown disabled />
                ))}
              </div>
              <span className="tag tag--warn">
                {players.find((p) => p.id === state.lastPlay?.playerId)?.name ?? 'Đối thủ'} vừa đánh úp {state.lastPlay.cards.length} lá {state.targetRank}
              </span>
            </div>
          ) : (
            <span className="osd">Bàn trống — chọn 1–3 lá để đánh úp</span>
          )}

          <p className="osd nor-action-feed" key={state.lastActionText} style={{ margin: 0, textAlign: 'center' }}>
            {state.lastActionText}
          </p>
        </div>
      }
      dock={
        <div className="stack" style={{ width: '100%', gap: 6 }}>
          <div className="board-action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!isMyTurn || selectedIds.length === 0}
              onClick={() => {
                onFx?.(`ĐÁNH ÚP ${selectedIds.length} LÁ!`);
                onMove({ type: 'play', cardIds: selectedIds });
                setSelectedIds([]);
              }}
            >
              Đánh úp ({selectedIds.length}/3)
            </button>
            <button
              type="button"
              className="btn btn--danger"
              disabled={!isMyTurn || !state.lastPlay || state.lastPlay.playerId === viewerId}
              onClick={() => {
                onFx?.('TỐ NÓI DỐI!', true);
                onMove({ type: 'call_bluff' });
              }}
            >
              Tố nói dối!
            </button>
          </div>
          <div className="card-hand-scroll" style={{ justifyContent: myHand.length <= 6 ? 'center' : 'flex-start' }}>
            {myHand.map((c) => {
              const isMatch = c.rank === state.targetRank || c.rank === 'JOKER';
              return (
                <div key={c.id} className="nor-card-enter">
                  <Card
                    rank={c.rank}
                    suit={c.rank === 'JOKER' ? 'wild' : c.rank === state.targetRank ? 'green' : 'spades'}
                    label={c.rank === 'JOKER' ? 'VẠN NĂNG' : isMatch ? 'BÀI THẬT' : 'BÀI BỊP'}
                    selected={selectedIds.includes(c.id)}
                    disabled={!isMyTurn}
                    onClick={() => toggle(c.id)}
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

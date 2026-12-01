import { useState } from 'react';
import { MONOPOLY_BOARD, type CoTyPhuMove, type CoTyPhuState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard, type LockedGridCell } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

// Map 28 tiles onto the perimeter of an 8x8 grid
function perimeterTileAt(r: number, c: number): number | null {
  if (r === 0) return c; // 0..7
  if (c === 7 && r > 0 && r < 7) return 7 + r; // 8..13
  if (r === 7) return 14 + (7 - c); // 14..21
  if (c === 0 && r > 0 && r < 7) return 21 + (7 - r); // 22..27
  return null;
}

export function CoTyPhuScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<CoTyPhuState, CoTyPhuMove>) {
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const Dice = getGameSkin('co-ty-phu').Dice;
  const myPos = state.positions[viewerId] ?? 0;
  const currentTile = MONOPOLY_BOARD[myPos];
  const myOwned = MONOPOLY_BOARD.filter((t) => state.owners[t.index] === viewerId);

  const cells: LockedGridCell[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const tileIdx = perimeterTileAt(r, c);
      if (tileIdx === null) {
        cells.push({
          key: `center-${r}-${c}`,
          ariaLabel: 'Vùng trung tâm',
          disabled: true,
          style: { background: 'var(--bg)', borderColor: 'transparent' },
          content:
            r === 3 && c === 3 && state.lastDice ? (
              <span className="osd">{state.lastDice[0]} + {state.lastDice[1]}</span>
            ) : null,
        });
        continue;
      }

      const tile = MONOPOLY_BOARD[tileIdx];
      const ownerId = state.owners[tile.index];
      const ownerIdx = ownerId ? state.playerIds.indexOf(ownerId) : -1;
      const herePlayers = players.filter((p) => state.positions[p.id] === tile.index);
      const houseCount = state.houses[tile.index] ?? 0;
      const isMort = Boolean(state.mortgaged?.[tile.index]);
      const isFest = state.festivalTileIndex === tile.index;

      cells.push({
        key: `tile-${tile.index}`,
        ariaLabel: `${tile.index}. ${tile.name}`,
        selected: selectedTile === tile.index || herePlayers.some((p) => p.id === viewerId),
        onClick: () => setSelectedTile(tile.index),
        style: {
          background: isMort
            ? 'color-mix(in srgb, var(--muted) 20%, var(--bg))'
            : ownerIdx >= 0
              ? `color-mix(in srgb, var(--team-${(ownerIdx % 4) + 1}) 18%, var(--surface))`
              : 'var(--surface)',
          padding: 2,
          fontSize: 'clamp(0.5rem, 1.5cqi, 0.7rem)',
          lineHeight: 1.1,
        },
        content: (
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 2, textAlign: 'left' }}>
            <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {isFest ? '★' : ''}{tile.name}
            </span>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="osd" style={{ fontSize: '0.6rem' }}>
                {tile.kind === 'prop' ? `${tile.price}$${houseCount > 0 ? `·${houseCount === 5 ? 'H' : houseCount}` : ''}` : ''}
              </span>
              {herePlayers.length > 0 && (
                <span className="tag tag--ok" style={{ padding: '0 2px', fontSize: '0.6rem' }}>
                  {herePlayers.map((p) => p.name[0]).join('')}
                </span>
              )}
            </div>
          </div>
        ),
      });
    }
  }

  let popoverNode = undefined;
  if (state.phase === 'auction' && state.auction) {
    const a = state.auction;
    const minBid = a.highestBid + 20;
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}>
        <span className="osd rec">Đấu giá 8s: {MONOPOLY_BOARD[a.tileIndex].name}</span>
        <span>Giá cao nhất: {a.highestBid}$</span>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!isMyTurn || (state.cash[viewerId] ?? 0) < minBid}
            onClick={() => onMove({ type: 'bid', amount: minBid })}
          >
            Trả {minBid}$
          </button>
          <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pass_auction' })}>
            Bỏ qua
          </button>
        </div>
      </div>
    );
  } else if (state.phase === 'trade' && state.tradeOffer?.toId === viewerId) {
    const t = state.tradeOffer;
    popoverNode = (
      <div className="card" style={{ background: 'var(--bg)', padding: 'var(--s3)', border: 'var(--line) solid var(--rec)', minWidth: 260 }}>
        <span className="osd rec">Đề nghị giao dịch (20s)</span>
        <span>Nhận {t.offerCash}$ · Trả {t.requestCash}$</span>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary" onClick={() => onMove({ type: 'respond_trade', accept: true })}>
            Đồng ý
          </button>
          <button type="button" className="btn btn--danger" onClick={() => onMove({ type: 'respond_trade', accept: false })}>
            Từ chối
          </button>
        </div>
      </div>
    );
  }

  return (
    <TabletopFrame
      top={
        <div className="row" style={{ justifyContent: 'center', width: '100%' }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1} ${state.bankrupt.includes(p.id) ? 'tag--danger' : ''}`}>
              {p.name}: {state.cash[p.id] ?? 0}$ · #{state.positions[p.id] ?? 0}
            </span>
          ))}
        </div>
      }
      stage={
        <BoardViewport aspectWidth={1} aspectHeight={1} maxWidth={520}>
          <LockedGridBoard rows={8} cols={8} cells={cells} ariaLabel="Bàn Cờ Tỷ Phú" />
        </BoardViewport>
      }
      dockHeight={96}
      dock={
        <div className="stack" style={{ alignItems: 'center', gap: 'var(--s1)', width: '100%' }}>
          <span className="osd">{state.lastActionText}</span>
          <div className="board-action-bar" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {state.lastDice && (
              <>
                <Dice value={state.lastDice[0]} size={34} />
                <Dice value={state.lastDice[1]} size={34} />
              </>
            )}
            {state.phase === 'roll' && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!isMyTurn}
                  onClick={() => {
                    onFx?.('ĐỔ XÚC XẮC!');
                    onMove({ type: 'roll' });
                  }}
                >
                  Đổ xúc xắc
                </button>
                {(state.inJail[viewerId] ?? 0) > 0 && (
                  <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'pay_bail' })}>
                    Nộp 50$ ra tù
                  </button>
                )}
                {(state.inJail[viewerId] ?? 0) > 0 && (state.jailFreeCards?.[viewerId] ?? 0) > 0 && (
                  <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'use_jail_free' })}>
                    Dùng thẻ Ra tù
                  </button>
                )}
              </>
            )}
            {state.phase === 'decide_buy' && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!isMyTurn || (state.cash[viewerId] ?? 0) < currentTile.price}
                  onClick={() => onMove({ type: 'buy' })}
                >
                  Mua {currentTile.name} ({currentTile.price}$)
                </button>
                <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'skip_buy' })}>
                  Đấu giá
                </button>
              </>
            )}
            {state.phase === 'manage' && (
              <>
                {myOwned.length > 0 && selectedTile !== null && state.owners[selectedTile] === viewerId && (
                  <>
                    <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'build', tileIndex: selectedTile })}>
                      Xây nhà (-100$)
                    </button>
                    {(state.houses[selectedTile] ?? 0) > 0 && (
                      <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'sell_house', tileIndex: selectedTile })}>
                        Bán nhà (+50$)
                      </button>
                    )}
                    {!state.mortgaged?.[selectedTile] ? (
                      <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'mortgage', tileIndex: selectedTile })}>
                        Thế chấp
                      </button>
                    ) : (
                      <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'unmortgage', tileIndex: selectedTile })}>
                        Chuộc đất
                      </button>
                    )}
                  </>
                )}
                <button type="button" className="btn btn--primary" disabled={!isMyTurn} onClick={() => onMove({ type: 'end_turn' })}>
                  Kết thúc lượt
                </button>
              </>
            )}
            {state.phase === 'debt' && (
              <>
                {selectedTile !== null && state.owners[selectedTile] === viewerId && (
                  <>
                    {(state.houses[selectedTile] ?? 0) > 0 && (
                      <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'sell_house', tileIndex: selectedTile })}>
                        Bán nhà (+50$)
                      </button>
                    )}
                    {!state.mortgaged?.[selectedTile] && (
                      <button type="button" className="btn" disabled={!isMyTurn} onClick={() => onMove({ type: 'mortgage', tileIndex: selectedTile })}>
                        Thế chấp
                      </button>
                    )}
                  </>
                )}
                <button type="button" className="btn btn--danger" disabled={!isMyTurn} onClick={() => onMove({ type: 'declare_bankrupt' })}>
                  Tuyên bố phá sản
                </button>
              </>
            )}
          </div>
        </div>
      }
      popover={popoverNode}
    />
  );
}

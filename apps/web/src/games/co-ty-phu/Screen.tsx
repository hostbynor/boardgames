import { useState } from 'react';
import { MONOPOLY_BOARD, type CoTyPhuMove, type CoTyPhuState } from '@boardgames/game-core';
import { BoardViewport } from '../../components/tabletop/BoardViewport';
import { LockedGridBoard, type LockedGridCell } from '../../components/tabletop/LockedGridBoard';
import { TabletopFrame } from '../../components/tabletop/TabletopFrame';
import { getGameSkin } from '../../skins/registry';
import type { GameScreenProps } from '../caro/Screen';

function perimeterTileAt(r: number, c: number): number | null {
  if (r === 0) return c; // 0..7
  if (c === 7 && r > 0 && r < 7) return 7 + r; // 8..13
  if (r === 7) return 14 + (7 - c); // 14..21
  if (c === 0 && r > 0 && r < 7) return 21 + (7 - r); // 22..27
  return null;
}

const GROUP_COLOR_MAP: Record<string, string> = {
  brown: 'var(--team-3)',
  lightblue: 'var(--team-2)',
  pink: 'var(--team-1)',
  orange: 'var(--team-3)',
  red: 'var(--team-1)',
  yellow: 'var(--team-3)',
  green: 'var(--team-4)',
  darkblue: 'var(--team-2)',
};

const TEAM_GLYPHS = ['▲', '●', '■', '◆'];

export function CoTyPhuScreen({ state, players, viewerId, isMyTurn, onMove, onFx }: GameScreenProps<CoTyPhuState, CoTyPhuMove>) {
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const Dice = getGameSkin('co-ty-phu').Dice;
  const myPos = state.positions[viewerId] ?? 0;
  const currentTile = MONOPOLY_BOARD[myPos];
  const inspectedTile = selectedTile !== null ? MONOPOLY_BOARD[selectedTile] : currentTile;
  const myOwned = MONOPOLY_BOARD.filter((t) => state.owners[t.index] === viewerId);

  const cells: LockedGridCell[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const tileIdx = perimeterTileAt(r, c);
      if (tileIdx === null) {
        let centerNode: React.ReactNode = null;
        if (r === 2 && c === 3) {
          centerNode = <span className="osd" style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>Ô ĐANG XEM</span>;
        } else if (r === 3 && c === 3) {
          centerNode = (
            <span style={{ fontSize: '0.7rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
              {inspectedTile.name}
            </span>
          );
        } else if (r === 4 && c === 3) {
          centerNode = (
            <span className="osd game-num" style={{ fontSize: '0.7rem' }}>
              {inspectedTile.kind === 'prop' ? `${inspectedTile.price}$ · Thuê ${inspectedTile.rent}$` : inspectedTile.kind.toUpperCase()}
            </span>
          );
        }
        cells.push({
          key: `center-${r}-${c}`,
          ariaLabel: 'Vùng trung tâm',
          disabled: true,
          style: { background: 'var(--bg)', borderColor: 'transparent', overflow: 'visible' },
          content: centerNode,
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
      const groupAccent = tile.group ? GROUP_COLOR_MAP[tile.group] ?? 'var(--border-strong)' : null;

      cells.push({
        key: `tile-${tile.index}`,
        ariaLabel: `${tile.index}. ${tile.name}`,
        selected: selectedTile === tile.index || herePlayers.some((p) => p.id === viewerId),
        onClick: () => setSelectedTile(tile.index),
        style: {
          background: isMort
            ? 'repeating-linear-gradient(-45deg, var(--surface), var(--surface) 4px, var(--bg) 4px, var(--bg) 8px)'
            : ownerIdx >= 0
              ? `color-mix(in srgb, var(--team-${(ownerIdx % 4) + 1}) 18%, var(--surface))`
              : 'var(--surface)',
          padding: 0,
          fontSize: 'clamp(0.48rem, 1.45cqi, 0.72rem)',
          lineHeight: 1.1,
        },
        content: (
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', textAlign: 'left' }}>
            {groupAccent ? (
              <div style={{ height: 5, width: '100%', background: groupAccent, flexShrink: 0 }} />
            ) : (
              <div style={{ height: 2, width: '100%', background: 'var(--border)', flexShrink: 0 }} />
            )}
            <span style={{ fontWeight: 500, padding: '1px 2px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {isFest ? '★' : ''}{tile.name}
            </span>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2px 2px', gap: 2 }}>
              <span className="osd game-num" style={{ fontSize: '0.58rem' }}>
                {tile.kind === 'prop'
                  ? `${tile.price}$${houseCount > 0 ? (houseCount === 5 ? '★H' : `▪${houseCount}`) : ''}`
                  : isMort
                    ? 'TC'
                    : ''}
              </span>
              {herePlayers.length > 0 && (
                <span className="nor-piece-enter" style={{ display: 'inline-flex', gap: 1 }}>
                  {herePlayers.map((p) => {
                    const idx = state.playerIds.indexOf(p.id);
                    return (
                      <span
                        key={p.id}
                        style={{
                          padding: '0 2px',
                          background: `var(--team-${(idx % 4) + 1})`,
                          color: 'var(--nga)',
                          fontSize: '0.56rem',
                          fontFamily: 'var(--font-osd)',
                        }}
                      >
                        {TEAM_GLYPHS[idx % 4]}
                      </span>
                    );
                  })}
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
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Đấu giá 8s · {MONOPOLY_BOARD[a.tileIndex].name}</span>
        <strong className="game-num">Giá cao nhất: {a.highestBid}$</strong>
        <div className="board-action-bar">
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
      <div className="stack" style={{ gap: 'var(--s2)', alignItems: 'center' }}>
        <span className="osd rec">Đề nghị giao dịch (20s)</span>
        <span className="game-num">Nhận {t.offerCash}$ · Trả {t.requestCash}$</span>
        <div className="board-action-bar">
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
        <div className="row" style={{ flexWrap: 'nowrap', gap: 6 }}>
          {players.map((p, idx) => (
            <span key={p.id} className={`tag team-${(idx % 4) + 1} game-num ${state.bankrupt.includes(p.id) ? 'tag--danger' : ''}`}>
              {TEAM_GLYPHS[idx % 4]} {p.name}: {state.cash[p.id] ?? 0}$ · #{state.positions[p.id] ?? 0}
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
          <span className="osd nor-action-feed" key={state.lastActionText}>{state.lastActionText}</span>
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
                    Thẻ Ra tù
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
                  Phá sản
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

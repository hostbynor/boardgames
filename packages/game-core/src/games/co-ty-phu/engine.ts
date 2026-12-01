import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng } from '../../prng.js';
import { advanceTrackIndex, rollDice } from '../../primitives/diceBoard.js';
import type { GamePlugin } from '../../types.js';

export interface MonopolyTile {
  index: number;
  name: string;
  kind: 'go' | 'prop' | 'chance' | 'tax' | 'jail' | 'goto_jail' | 'free';
  group: number;
  price: number;
  rent: number;
}

export interface CoTyPhuConfig extends Record<string, unknown> {
  startingCash: number;
  maxTurns: number;
}

export type CoTyPhuMove =
  | { type: 'roll' }
  | { type: 'buy' }
  | { type: 'skip_buy' }
  | { type: 'bid'; amount: number }
  | { type: 'pass_auction' }
  | { type: 'build'; tileIndex: number }
  | { type: 'sell_house'; tileIndex: number }
  | { type: 'mortgage'; tileIndex: number }
  | { type: 'unmortgage'; tileIndex: number }
  | { type: 'offer_trade'; toId: string; offerCash: number; requestCash: number; offerTile?: number; requestTile?: number }
  | { type: 'respond_trade'; accept: boolean }
  | { type: 'pay_bail' }
  | { type: 'use_jail_free' }
  | { type: 'declare_bankrupt' }
  | { type: 'end_turn' };

export interface AuctionState {
  windowId: string;
  tileIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  passedIds: string[];
}

export interface TradeOffer {
  windowId: string;
  fromId: string;
  toId: string;
  offerCash: number;
  requestCash: number;
  offerTile?: number;
  requestTile?: number;
}

export interface CoTyPhuState {
  playerIds: string[];
  cash: Record<string, number>;
  positions: Record<string, number>;
  inJail: Record<string, number>;
  jailFreeCards: Record<string, number>;
  rentFreeTokens: Record<string, number>;
  bankrupt: string[];
  owners: Record<number, string>;
  houses: Record<number, number>; // 0..5 (5 = hotel)
  mortgaged: Record<number, boolean>;
  festivalTileIndex: number | null;
  doublesCount: number;
  canRollAgain: boolean;
  auction: AuctionState | null;
  tradeOffer: TradeOffer | null;
  phase: 'roll' | 'decide_buy' | 'auction' | 'manage' | 'debt' | 'trade';
  lastDice: [number, number] | null;
  currentTurnIndex: number;
  turnCount: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: CoTyPhuConfig;
}

export const MONOPOLY_BOARD: readonly MonopolyTile[] = [
  { index: 0, name: 'XUẤT PHÁT', kind: 'go', group: 0, price: 0, rent: 0 },
  { index: 1, name: 'Phố Cổ', kind: 'prop', group: 1, price: 60, rent: 10 },
  { index: 2, name: 'Cơ Hội', kind: 'chance', group: 0, price: 0, rent: 0 },
  { index: 3, name: 'Hồ Gươm', kind: 'prop', group: 1, price: 80, rent: 14 },
  { index: 4, name: 'Thuế (-100)', kind: 'tax', group: 0, price: 0, rent: 100 },
  { index: 5, name: 'Ga Hà Nội', kind: 'prop', group: 2, price: 150, rent: 30 },
  { index: 6, name: 'Cầu Giấy', kind: 'prop', group: 2, price: 120, rent: 22 },
  { index: 7, name: 'THĂM TÙ', kind: 'jail', group: 0, price: 0, rent: 0 },
  { index: 8, name: 'Đà Lạt', kind: 'prop', group: 3, price: 140, rent: 26 },
  { index: 9, name: 'Khí Vận', kind: 'chance', group: 0, price: 0, rent: 0 },
  { index: 10, name: 'Nha Trang', kind: 'prop', group: 3, price: 160, rent: 30 },
  { index: 11, name: 'Đà Nẵng', kind: 'prop', group: 4, price: 180, rent: 34 },
  { index: 12, name: 'Ga Sài Gòn', kind: 'prop', group: 4, price: 200, rent: 40 },
  { index: 13, name: 'Hội An', kind: 'prop', group: 1, price: 220, rent: 44 },
  { index: 14, name: 'ĐỖ XE', kind: 'free', group: 0, price: 0, rent: 0 },
  { index: 15, name: 'Bến Thành', kind: 'prop', group: 2, price: 240, rent: 48 },
  { index: 16, name: 'Cơ Hội', kind: 'chance', group: 0, price: 0, rent: 0 },
  { index: 17, name: 'Thủ Thiêm', kind: 'prop', group: 2, price: 260, rent: 52 },
  { index: 18, name: 'Phú Quốc', kind: 'prop', group: 3, price: 280, rent: 58 },
  { index: 19, name: 'Thuế (-150)', kind: 'tax', group: 0, price: 0, rent: 150 },
  { index: 20, name: 'Vịnh Hạ Long', kind: 'prop', group: 4, price: 300, rent: 64 },
  { index: 21, name: 'VÀO TÙ', kind: 'goto_jail', group: 0, price: 0, rent: 0 },
  { index: 22, name: 'Sa Pa', kind: 'prop', group: 1, price: 320, rent: 70 },
  { index: 23, name: 'Khí Vận', kind: 'chance', group: 0, price: 0, rent: 0 },
  { index: 24, name: 'Cần Thơ', kind: 'prop', group: 3, price: 340, rent: 75 },
  { index: 25, name: 'Huế', kind: 'prop', group: 4, price: 360, rent: 80 },
  { index: 26, name: 'Tràng An', kind: 'prop', group: 2, price: 380, rent: 88 },
  { index: 27, name: 'LandMark', kind: 'prop', group: 4, price: 400, rent: 100 },
];

const BOARD_LEN = MONOPOLY_BOARD.length;

function groupTiles(group: number): MonopolyTile[] {
  return MONOPOLY_BOARD.filter((t) => t.kind === 'prop' && t.group === group);
}

function ownsFullGroup(owners: Record<number, string>, playerId: string, group: number): boolean {
  const tiles = groupTiles(group);
  return tiles.length > 0 && tiles.every((t) => owners[t.index] === playerId);
}

function nextActiveIndex(playerIds: string[], bankrupt: string[], current: number): number {
  for (let i = 1; i <= playerIds.length; i++) {
    const idx = (current + i) % playerIds.length;
    if (!bankrupt.includes(playerIds[idx])) return idx;
  }
  return current;
}

function netWorth(state: CoTyPhuState, pid: string): number {
  let total = state.cash[pid] ?? 0;
  for (const [idxStr, owner] of Object.entries(state.owners)) {
    if (owner === pid) {
      const idx = Number(idxStr);
      const tile = MONOPOLY_BOARD[idx];
      total += state.mortgaged[idx] ? Math.floor(tile.price / 2) : tile.price;
      total += (state.houses[idx] ?? 0) * 50;
    }
  }
  return total;
}

function auctionEligible(state: CoTyPhuState): string[] {
  if (!state.auction) return [];
  return state.playerIds.filter(
    (id) =>
      !state.bankrupt.includes(id) &&
      !state.auction!.passedIds.includes(id) &&
      (state.cash[id] ?? 0) > state.auction!.highestBid,
  );
}

function finishAuction(state: CoTyPhuState): CoTyPhuState {
  const a = state.auction;
  if (!a) return state;
  const cash = { ...state.cash };
  const owners = { ...state.owners };
  let text = `Đấu giá ${MONOPOLY_BOARD[a.tileIndex].name} kết thúc — không ai mua.`;
  if (a.highestBidderId && a.highestBid > 0) {
    cash[a.highestBidderId] -= a.highestBid;
    owners[a.tileIndex] = a.highestBidderId;
    text = `Đấu giá thành công ${MONOPOLY_BOARD[a.tileIndex].name} với giá ${a.highestBid}$!`;
  }
  return {
    ...state,
    cash,
    owners,
    auction: null,
    phase: state.canRollAgain ? 'roll' : 'manage',
    lastActionText: text,
  };
}

export const coTyPhuPlugin: GamePlugin<CoTyPhuState, CoTyPhuMove, CoTyPhuConfig> = {
  id: 'co-ty-phu',
  slug: 'co-ty-phu',
  name: 'Cờ Tỷ Phú',
  shortDescription: 'Tung xúc xắc mua đất, đấu giá, xây nhà/khách sạn, thế chấp, giao dịch và làm cả bàn phá sản.',
  category: 'board',
  primitiveGroup: 'dice-board',
  minPlayers: 2,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 30,
  clockMode: 'phase-window',
  defaultConfig: { startingCash: 1500, maxTurns: 60 },
  configSchema: [
    {
      key: 'startingCash',
      label: 'Tiền khởi đầu',
      type: 'select',
      options: [
        { value: 1000, label: '1.000' },
        { value: 1500, label: '1.500 (Chuẩn)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: CoTyPhuConfig, seed: number): CoTyPhuState {
    const startCash = config.startingCash || 1500;
    const cash: Record<string, number> = {};
    const positions: Record<string, number> = {};
    const inJail: Record<string, number> = {};
    const jailFreeCards: Record<string, number> = {};
    const rentFreeTokens: Record<string, number> = {};
    for (const p of players) {
      cash[p.id] = startCash;
      positions[p.id] = 0;
      inJail[p.id] = 0;
      jailFreeCards[p.id] = 0;
      rentFreeTokens[p.id] = 0;
    }

    return {
      playerIds: players.map((p) => p.id),
      cash,
      positions,
      inJail,
      jailFreeCards,
      rentFreeTokens,
      bankrupt: [],
      owners: {},
      houses: {},
      mortgaged: {},
      festivalTileIndex: null,
      doublesCount: 0,
      canRollAgain: false,
      auction: null,
      tradeOffer: null,
      phase: 'roll',
      lastDice: null,
      currentTurnIndex: 0,
      turnCount: 0,
      winnerId: null,
      lastActionText: 'Tung 2 xúc xắc để bắt đầu.',
      seedStep: seed + 1,
      config: { startingCash: startCash, maxTurns: config.maxTurns || 60 },
    };
  },

  getActiveWindow(state: CoTyPhuState): ActiveWindow | null {
    if (state.winnerId || state.turnCount >= state.config.maxTurns) return null;
    if (state.phase === 'auction' && state.auction) {
      const elig = auctionEligible(state);
      return {
        windowId: state.auction.windowId,
        kind: 'auction',
        eligibleActorIds: elig,
        publicActiveActorIds: elig,
        durationMs: 8_000,
        resetTimerOnMove: true,
      };
    }
    if (state.phase === 'trade' && state.tradeOffer) {
      return {
        windowId: state.tradeOffer.windowId,
        kind: 'reaction-window',
        eligibleActorIds: [state.tradeOffer.toId],
        publicActiveActorIds: [state.tradeOffer.toId],
        durationMs: 20_000,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `turn-${state.turnCount}-${state.phase}-${state.doublesCount}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 30_000,
    };
  },

  getCurrentPlayerId(state: CoTyPhuState): string | null {
    if (state.winnerId || state.turnCount >= state.config.maxTurns) return null;
    if (state.phase === 'auction' && state.auction) {
      return auctionEligible(state)[0] ?? null;
    }
    if (state.phase === 'trade' && state.tradeOffer) {
      return state.tradeOffer.toId;
    }
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: CoTyPhuState, playerId: string, move: CoTyPhuMove) {
    if (this.getResult(state).finished) return { valid: false, reason: 'Ván đấu đã kết thúc.' };

    if (state.phase === 'auction' && state.auction) {
      if (!auctionEligible(state).includes(playerId)) return { valid: false, reason: 'Bạn không thể đấu giá lúc này.' };
      if (move.type === 'pass_auction') return { valid: true };
      if (move.type === 'bid') {
        if (move.amount <= state.auction.highestBid || move.amount > (state.cash[playerId] ?? 0)) {
          return { valid: false, reason: 'Giá đặt không hợp lệ.' };
        }
        return { valid: true };
      }
      return { valid: false, reason: 'Đang trong phiên đấu giá.' };
    }

    if (state.phase === 'trade' && state.tradeOffer) {
      if (playerId !== state.tradeOffer.toId || move.type !== 'respond_trade') {
        return { valid: false, reason: 'Đang chờ phản hồi giao dịch.' };
      }
      return { valid: true };
    }

    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };

    if (state.phase === 'debt') {
      if (move.type === 'sell_house' || move.type === 'mortgage' || move.type === 'declare_bankrupt') {
        // Check ownership below
      } else {
        return { valid: false, reason: 'Bạn đang âm tiền — hãy bán nhà, thế chấp đất hoặc tuyên bố phá sản.' };
      }
    }

    if (move.type === 'roll') return state.phase === 'roll' ? { valid: true } : { valid: false, reason: 'Bạn đã đổ xúc xắc rồi.' };
    if (move.type === 'pay_bail') {
      return state.inJail[playerId] > 0 && state.cash[playerId] >= 50
        ? { valid: true }
        : { valid: false, reason: 'Không đang ở tù hoặc thiếu 50 tiền.' };
    }
    if (move.type === 'use_jail_free') {
      return state.inJail[playerId] > 0 && (state.jailFreeCards[playerId] ?? 0) > 0
        ? { valid: true }
        : { valid: false, reason: 'Không có thẻ Ra tù miễn phí.' };
    }
    if (move.type === 'buy') {
      const pos = state.positions[playerId];
      const tile = MONOPOLY_BOARD[pos];
      if (state.phase !== 'decide_buy' || tile.kind !== 'prop' || state.owners[pos]) {
        return { valid: false, reason: 'Không thể mua ô này.' };
      }
      return state.cash[playerId] >= tile.price ? { valid: true } : { valid: false, reason: 'Không đủ tiền mua đất.' };
    }
    if (move.type === 'skip_buy') {
      return state.phase === 'decide_buy' ? { valid: true } : { valid: false, reason: 'Không ở bước mua đất.' };
    }
    if (move.type === 'build') {
      const tile = MONOPOLY_BOARD[move.tileIndex];
      if (!tile || state.owners[move.tileIndex] !== playerId || state.mortgaged[move.tileIndex]) {
        return { valid: false, reason: 'Không thể xây nhà ở ô này.' };
      }
      if (!ownsFullGroup(state.owners, playerId, tile.group)) {
        return { valid: false, reason: 'Cần sở hữu đủ bộ màu mới được xây nhà.' };
      }
      const curH = state.houses[move.tileIndex] ?? 0;
      const minH = Math.min(...groupTiles(tile.group).map((t) => state.houses[t.index] ?? 0));
      if (curH >= 5 || curH > minH) {
        return { valid: false, reason: 'Phải xây nhà đều nhau giữa các ô cùng màu (tối đa 5 = Khách sạn).' };
      }
      return state.cash[playerId] >= 100 ? { valid: true } : { valid: false, reason: 'Cần 100 để xây nhà.' };
    }
    if (move.type === 'sell_house') {
      if (state.owners[move.tileIndex] !== playerId || (state.houses[move.tileIndex] ?? 0) <= 0) {
        return { valid: false, reason: 'Không có nhà để bán.' };
      }
      return { valid: true };
    }
    if (move.type === 'mortgage') {
      const tile = MONOPOLY_BOARD[move.tileIndex];
      if (!tile || state.owners[move.tileIndex] !== playerId || state.mortgaged[move.tileIndex]) {
        return { valid: false, reason: 'Không thể thế chấp ô này.' };
      }
      if (groupTiles(tile.group).some((t) => (state.houses[t.index] ?? 0) > 0)) {
        return { valid: false, reason: 'Phải bán hết nhà trong nhóm màu trước khi thế chấp.' };
      }
      return { valid: true };
    }
    if (move.type === 'unmortgage') {
      const tile = MONOPOLY_BOARD[move.tileIndex];
      if (!tile || state.owners[move.tileIndex] !== playerId || !state.mortgaged[move.tileIndex]) {
        return { valid: false, reason: 'Ô này không bị thế chấp.' };
      }
      const cost = Math.ceil(tile.price * 0.55);
      return state.cash[playerId] >= cost ? { valid: true } : { valid: false, reason: `Cần ${cost}$ để chuộc lại.` };
    }
    if (move.type === 'offer_trade') {
      if (state.phase !== 'manage') return { valid: false, reason: 'Chỉ giao dịch được ở bước quản lý.' };
      if (move.toId === playerId || state.bankrupt.includes(move.toId)) return { valid: false, reason: 'Đối tác không hợp lệ.' };
      if ((state.cash[playerId] ?? 0) < move.offerCash) return { valid: false, reason: 'Không đủ tiền đề nghị.' };
      return { valid: true };
    }
    return { valid: true };
  },

  applyMove(state: CoTyPhuState, playerId: string, move: CoTyPhuMove): CoTyPhuState {
    const rng = createRng(state.seedStep);
    const cash = { ...state.cash };
    const positions = { ...state.positions };
    const inJail = { ...state.inJail };
    const jailFreeCards = { ...state.jailFreeCards };
    const rentFreeTokens = { ...state.rentFreeTokens };
    const owners = { ...state.owners };
    const houses = { ...state.houses };
    const mortgaged = { ...state.mortgaged };
    let bankrupt = [...state.bankrupt];

    if (move.type === 'bid' && state.auction) {
      const nextAuction: AuctionState = {
        ...state.auction,
        windowId: `auc-${state.turnCount}-${state.auction.tileIndex}-${move.amount}`,
        highestBid: move.amount,
        highestBidderId: playerId,
      };
      const nextState: CoTyPhuState = {
        ...state,
        auction: nextAuction,
        lastActionText: `Đấu giá: trả ${move.amount}$!`,
      };
      return auctionEligible(nextState).length === 0 ? finishAuction(nextState) : nextState;
    }

    if (move.type === 'pass_auction' && state.auction) {
      const nextAuction: AuctionState = {
        ...state.auction,
        passedIds: [...state.auction.passedIds, playerId],
      };
      const nextState: CoTyPhuState = { ...state, auction: nextAuction };
      return auctionEligible(nextState).length === 0 ? finishAuction(nextState) : nextState;
    }

    if (move.type === 'respond_trade' && state.tradeOffer) {
      const t = state.tradeOffer;
      if (move.accept && (cash[t.fromId] ?? 0) >= t.offerCash && (cash[t.toId] ?? 0) >= t.requestCash) {
        cash[t.fromId] += t.requestCash - t.offerCash;
        cash[t.toId] += t.offerCash - t.requestCash;
        if (t.offerTile !== undefined && owners[t.offerTile] === t.fromId) owners[t.offerTile] = t.toId;
        if (t.requestTile !== undefined && owners[t.requestTile] === t.toId) owners[t.requestTile] = t.fromId;
        return { ...state, cash, owners, tradeOffer: null, phase: 'manage', lastActionText: 'Giao dịch thành công!' };
      }
      return { ...state, tradeOffer: null, phase: 'manage', lastActionText: 'Giao dịch bị từ chối.' };
    }

    if (move.type === 'offer_trade') {
      return {
        ...state,
        phase: 'trade',
        tradeOffer: {
          windowId: `trade-${state.turnCount}-${playerId}`,
          fromId: playerId,
          toId: move.toId,
          offerCash: move.offerCash,
          requestCash: move.requestCash,
          offerTile: move.offerTile,
          requestTile: move.requestTile,
        },
        lastActionText: 'Đang gửi đề nghị giao dịch (20s)...',
      };
    }

    if (move.type === 'pay_bail') {
      cash[playerId] -= 50;
      inJail[playerId] = 0;
      return { ...state, cash, inJail, lastActionText: 'Nộp 50 ra tù!' };
    }

    if (move.type === 'use_jail_free') {
      jailFreeCards[playerId] = Math.max(0, (jailFreeCards[playerId] ?? 0) - 1);
      inJail[playerId] = 0;
      return { ...state, jailFreeCards, inJail, lastActionText: 'Dùng thẻ Ra tù miễn phí!' };
    }

    if (move.type === 'buy') {
      const pos = positions[playerId];
      const tile = MONOPOLY_BOARD[pos];
      cash[playerId] -= tile.price;
      owners[pos] = playerId;
      return {
        ...state,
        cash,
        owners,
        phase: state.canRollAgain ? 'roll' : 'manage',
        lastActionText: `Đã mua ${tile.name} (-${tile.price}).${state.canRollAgain ? ' Đổ đôi — được tung tiếp!' : ''}`,
      };
    }

    if (move.type === 'skip_buy') {
      const pos = positions[playerId];
      const auc: AuctionState = {
        windowId: `auc-${state.turnCount}-${pos}-0`,
        tileIndex: pos,
        highestBid: 0,
        highestBidderId: null,
        passedIds: [],
      };
      const nextState: CoTyPhuState = {
        ...state,
        phase: 'auction',
        auction: auc,
        lastActionText: `Mở đấu giá 8s cho ${MONOPOLY_BOARD[pos].name}!`,
      };
      return auctionEligible(nextState).length === 0 ? finishAuction(nextState) : nextState;
    }

    if (move.type === 'build') {
      cash[playerId] -= 100;
      houses[move.tileIndex] = (houses[move.tileIndex] ?? 0) + 1;
      const lvl = houses[move.tileIndex];
      return {
        ...state,
        cash,
        houses,
        lastActionText: lvl === 5 ? `Xây Khách sạn tại ${MONOPOLY_BOARD[move.tileIndex].name}!` : `Xây nhà tầng ${lvl} tại ${MONOPOLY_BOARD[move.tileIndex].name}.`,
      };
    }

    if (move.type === 'sell_house') {
      houses[move.tileIndex] = Math.max(0, (houses[move.tileIndex] ?? 0) - 1);
      cash[playerId] += 50;
      return {
        ...state,
        cash,
        houses,
        phase: cash[playerId] >= 0 ? 'manage' : 'debt',
        lastActionText: `Bán 1 nhà tại ${MONOPOLY_BOARD[move.tileIndex].name} (+50$).`,
      };
    }

    if (move.type === 'mortgage') {
      const val = Math.floor(MONOPOLY_BOARD[move.tileIndex].price / 2);
      mortgaged[move.tileIndex] = true;
      cash[playerId] += val;
      return {
        ...state,
        cash,
        mortgaged,
        phase: cash[playerId] >= 0 ? 'manage' : 'debt',
        lastActionText: `Thế chấp ${MONOPOLY_BOARD[move.tileIndex].name} (+${val}$).`,
      };
    }

    if (move.type === 'unmortgage') {
      const cost = Math.ceil(MONOPOLY_BOARD[move.tileIndex].price * 0.55);
      mortgaged[move.tileIndex] = false;
      cash[playerId] -= cost;
      return {
        ...state,
        cash,
        mortgaged,
        lastActionText: `Chuộc lại ${MONOPOLY_BOARD[move.tileIndex].name} (-${cost}$).`,
      };
    }

    if (move.type === 'declare_bankrupt') {
      bankrupt.push(playerId);
      for (const [k, o] of Object.entries(owners)) {
        if (o === playerId) {
          delete owners[Number(k)];
          delete houses[Number(k)];
          delete mortgaged[Number(k)];
        }
      }
      const alive = state.playerIds.filter((id) => !bankrupt.includes(id));
      const winnerId = alive.length === 1 ? alive[0] : null;
      return {
        ...state,
        bankrupt,
        owners,
        houses,
        mortgaged,
        winnerId,
        doublesCount: 0,
        canRollAgain: false,
        phase: 'roll',
        turnCount: state.turnCount + 1,
        currentTurnIndex: winnerId ? state.currentTurnIndex : nextActiveIndex(state.playerIds, bankrupt, state.currentTurnIndex),
        lastActionText: 'Tuyên bố phá sản!',
      };
    }

    if (move.type === 'end_turn') {
      const nextTurnCount = state.turnCount + 1;
      const alive = state.playerIds.filter((id) => !bankrupt.includes(id));
      let winnerId: string | null = alive.length === 1 ? alive[0] : null;
      if (!winnerId && nextTurnCount >= state.config.maxTurns) {
        winnerId = [...alive].sort((a, b) => netWorth(state, b) - netWorth(state, a))[0] ?? null;
      }
      return {
        ...state,
        phase: 'roll',
        doublesCount: 0,
        canRollAgain: false,
        turnCount: nextTurnCount,
        winnerId,
        currentTurnIndex: winnerId ? state.currentTurnIndex : nextActiveIndex(state.playerIds, bankrupt, state.currentTurnIndex),
        lastActionText: 'Kết thúc lượt.',
      };
    }

    // roll
    const [d1, d2] = rollDice(rng, 2, 6) as [number, number];
    const isDouble = d1 === d2;
    let doublesCount = isDouble ? state.doublesCount + 1 : 0;

    if (inJail[playerId] > 0) {
      if (isDouble || inJail[playerId] >= 3) {
        if (!isDouble) cash[playerId] -= 50;
        inJail[playerId] = 0;
        doublesCount = 0;
      } else {
        inJail[playerId] += 1;
        return {
          ...state,
          inJail,
          doublesCount: 0,
          canRollAgain: false,
          lastDice: [d1, d2],
          phase: 'manage',
          seedStep: state.seedStep + 1,
          lastActionText: `Ở tù (đổ ${d1}+${d2} chưa ra đôi).`,
        };
      }
    }

    if (doublesCount >= 3) {
      positions[playerId] = 7;
      inJail[playerId] = 1;
      return {
        ...state,
        positions,
        inJail,
        doublesCount: 0,
        canRollAgain: false,
        lastDice: [d1, d2],
        phase: 'manage',
        seedStep: state.seedStep + 1,
        lastActionText: 'Đổ đôi 3 lần liên tiếp — vào tù!',
      };
    }

    const oldPos = positions[playerId];
    const newPos = advanceTrackIndex(oldPos, d1 + d2, BOARD_LEN);
    if (newPos < oldPos) cash[playerId] += 200;
    positions[playerId] = newPos;
    const tile = MONOPOLY_BOARD[newPos];
    let festivalTileIndex = state.festivalTileIndex;
    let canRollAgain = isDouble;
    let nextPhase: CoTyPhuState['phase'] = canRollAgain ? 'roll' : 'manage';
    let text = `Đổ ${d1}+${d2}${isDouble ? ' (ĐÔI!)' : ''}, tới ${tile.name}.`;

    if (tile.kind === 'goto_jail') {
      positions[playerId] = 7;
      inJail[playerId] = 1;
      doublesCount = 0;
      canRollAgain = false;
      nextPhase = 'manage';
      text = 'Vào tù!';
    } else if (tile.kind === 'tax') {
      cash[playerId] -= tile.rent;
      text = `Đóng thuế -${tile.rent}$.`;
    } else if (tile.kind === 'chance') {
      const pick = Math.floor(rng() * 5);
      if (pick === 0) {
        cash[playerId] += 120;
        text = 'Thẻ Cơ hội: thưởng +120$!';
      } else if (pick === 1) {
        jailFreeCards[playerId] = (jailFreeCards[playerId] ?? 0) + 1;
        text = 'Nhận thẻ Ra tù miễn phí!';
      } else if (pick === 2) {
        rentFreeTokens[playerId] = (rentFreeTokens[playerId] ?? 0) + 1;
        text = 'Nhận thẻ Miễn tiền thuê 1 lần!';
      } else if (pick === 3) {
        const myProps = Object.entries(owners).filter(([, o]) => o === playerId);
        if (myProps.length > 0) {
          festivalTileIndex = Number(myProps[0][0]);
          text = `Lễ hội tại ${MONOPOLY_BOARD[festivalTileIndex].name} (×2 tiền thuê)!`;
        } else {
          cash[playerId] += 50;
          text = 'Thẻ Khí vận: +50$.';
        }
      } else {
        const built = Object.entries(houses).find(([, h]) => h > 0);
        if (built) {
          houses[Number(built[0])] -= 1;
          text = `Thiên tai: ${MONOPOLY_BOARD[Number(built[0])].name} mất 1 nhà!`;
        } else {
          cash[playerId] -= 60;
          text = 'Thẻ Khí vận: đóng phạt -60$!';
        }
      }
    } else if (tile.kind === 'prop') {
      const owner = owners[newPos];
      if (!owner) {
        nextPhase = 'decide_buy';
      } else if (owner !== playerId && !mortgaged[newPos]) {
        if ((rentFreeTokens[playerId] ?? 0) > 0) {
          rentFreeTokens[playerId] -= 1;
          text = `Dùng thẻ Miễn tiền thuê tại ${tile.name}!`;
        } else {
          const hCount = houses[newPos] ?? 0;
          const monoMult = hCount === 0 && ownsFullGroup(owners, owner, tile.group) ? 2 : 1;
          const festMult = festivalTileIndex === newPos ? 2 : 1;
          const rentDue = (tile.rent * monoMult + hCount * 40) * festMult;
          const paid = Math.min(Math.max(0, cash[playerId]), rentDue);
          cash[playerId] -= rentDue;
          cash[owner] += paid;
          text = `Trả tiền thuê -${rentDue}$ tại ${tile.name}.`;
        }
      }
    }

    if (cash[playerId] < 0) {
      nextPhase = 'debt';
      canRollAgain = false;
      text += ' Âm tiền — cần bán nhà/thế chấp hoặc phá sản!';
    }

    const alive = state.playerIds.filter((id) => !bankrupt.includes(id));
    const winnerId = alive.length === 1 ? alive[0] : null;

    return {
      ...state,
      cash,
      positions,
      inJail,
      jailFreeCards,
      rentFreeTokens,
      bankrupt,
      owners,
      houses,
      mortgaged,
      festivalTileIndex,
      doublesCount,
      canRollAgain,
      phase: nextPhase,
      lastDice: [d1, d2],
      winnerId,
      seedStep: state.seedStep + 1,
      lastActionText: text,
    };
  },

  onWindowTimeout(state: CoTyPhuState): CoTyPhuState {
    if (this.getResult(state).finished) return state;
    if (state.phase === 'auction' && state.auction) {
      return finishAuction(state);
    }
    if (state.phase === 'trade' && state.tradeOffer) {
      return this.applyMove(state, state.tradeOffer.toId, { type: 'respond_trade', accept: false });
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    if (state.phase === 'roll') return this.applyMove(state, cur, { type: 'roll' });
    if (state.phase === 'decide_buy') return this.applyMove(state, cur, { type: 'skip_buy' });
    if (state.phase === 'debt') return this.applyMove(state, cur, { type: 'declare_bankrupt' });
    return this.applyMove(state, cur, { type: 'end_turn' });
  },

  getResult(state: CoTyPhuState) {
    if (state.winnerId || state.turnCount >= state.config.maxTurns) {
      const scores: Record<string, number> = {};
      for (const id of state.playerIds) scores[id] = netWorth(state, id);
      const alive = state.playerIds.filter((id) => !state.bankrupt.includes(id));
      const winner =
        state.winnerId ??
        ([...alive].sort((a, b) => scores[b] - scores[a])[0] ?? state.playerIds[0]);
      return { finished: true, winnerIds: [winner], isDraw: false, scores, reason: 'Tổng tài sản cao nhất' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: CoTyPhuState, botId: string, level: BotLevel, rng: () => number): CoTyPhuMove | null {
    if (state.phase === 'auction' && state.auction) {
      const price = MONOPOLY_BOARD[state.auction.tileIndex].price;
      const nextBid = state.auction.highestBid + 20;
      if (state.auction.highestBidderId !== botId && nextBid <= price * 0.8 && (state.cash[botId] ?? 0) >= nextBid + 100) {
        return { type: 'bid', amount: nextBid };
      }
      return { type: 'pass_auction' };
    }
    if (state.phase === 'trade' && state.tradeOffer?.toId === botId) {
      return { type: 'respond_trade', accept: state.tradeOffer.offerCash > state.tradeOffer.requestCash };
    }
    if (state.phase === 'debt') {
      const built = Object.entries(state.owners).find(([idx, o]) => o === botId && (state.houses[Number(idx)] ?? 0) > 0);
      if (built) return { type: 'sell_house', tileIndex: Number(built[0]) };
      const mort = Object.entries(state.owners).find(([idx, o]) => o === botId && !state.mortgaged[Number(idx)]);
      if (mort) return { type: 'mortgage', tileIndex: Number(mort[0]) };
      return { type: 'declare_bankrupt' };
    }
    if (state.phase === 'roll') {
      if ((state.jailFreeCards[botId] ?? 0) > 0 && state.inJail[botId] > 0) return { type: 'use_jail_free' };
      if (state.inJail[botId] > 0 && state.cash[botId] >= 200) return { type: 'pay_bail' };
      return { type: 'roll' };
    }
    if (state.phase === 'decide_buy') {
      const pos = state.positions[botId];
      const price = MONOPOLY_BOARD[pos].price;
      if (state.cash[botId] >= price + (level === 'easy' ? 0 : 100)) return { type: 'buy' };
      return { type: 'skip_buy' };
    }
    if (level !== 'easy' && state.cash[botId] >= 400 && rng() < 0.5) {
      const buildable = MONOPOLY_BOARD.find(
        (t) =>
          t.kind === 'prop' &&
          state.owners[t.index] === botId &&
          !state.mortgaged[t.index] &&
          ownsFullGroup(state.owners, botId, t.group) &&
          (state.houses[t.index] ?? 0) < 5 &&
          (state.houses[t.index] ?? 0) === Math.min(...groupTiles(t.group).map((g) => state.houses[g.index] ?? 0)),
      );
      if (buildable) return { type: 'build', tileIndex: buildable.index };
    }
    return { type: 'end_turn' };
  },
};

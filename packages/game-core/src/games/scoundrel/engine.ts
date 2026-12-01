import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { PlayingCard } from '../../primitives/playingCards.js';
import type { GamePlugin } from '../../types.js';

export interface ScoundrelConfig extends Record<string, unknown> {
  maxHp: number;
}

export type ScoundrelMove =
  | { type: 'take'; cardId: string; useWeapon?: boolean }
  | { type: 'flee' };

export interface ScoundrelBoard {
  hp: number;
  deck: PlayingCard[];
  room: PlayingCard[];
  weapon: PlayingCard | null;
  lastSlainRank: number;
  usedPotionInRoom: boolean;
  lastCardWasPotion: number | null;
  justFled: boolean;
  clearedCount: number;
  alive: boolean;
  finished: boolean;
  score: number;
}

export interface ScoundrelState {
  playerIds: string[];
  boards: Record<string, ScoundrelBoard>;
  lastActionText: string;
  config: ScoundrelConfig;
}

function buildScoundrelDeck(rng: () => number): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (const suit of ['spades', 'clubs'] as const) {
    for (let r = 2; r <= 14; r++) cards.push({ id: `${r}-${suit}`, rank: r, suit });
  }
  for (const suit of ['hearts', 'diamonds'] as const) {
    for (let r = 2; r <= 10; r++) cards.push({ id: `${r}-${suit}`, rank: r, suit });
  }
  return shuffleWithRng(cards, rng);
}

function finalizeOrRefill(b: ScoundrelBoard, maxHp: number): ScoundrelBoard {
  if (!b.alive) {
    const remMonsters = [...b.deck, ...b.room]
      .filter((c) => c.suit === 'spades' || c.suit === 'clubs')
      .reduce((sum, c) => sum + c.rank, 0);
    return { ...b, finished: true, score: b.hp - remMonsters };
  }
  if (b.room.length === 0 && b.deck.length === 0) {
    const winScore = b.hp === maxHp && b.lastCardWasPotion ? maxHp + b.lastCardWasPotion : b.hp;
    return { ...b, finished: true, score: winScore };
  }
  if (b.room.length <= 1 && b.deck.length > 0) {
    const deck = [...b.deck];
    const room = [...b.room];
    while (room.length < 4 && deck.length > 0) room.push(deck.pop()!);
    return { ...b, deck, room, usedPotionInRoom: false, justFled: false, score: b.hp };
  }
  return { ...b, score: b.hp };
}

export const scoundrelPlugin: GamePlugin<ScoundrelState, ScoundrelMove, ScoundrelConfig> = {
  id: 'scoundrel',
  slug: 'scoundrel',
  name: 'Scoundrel',
  shortDescription: 'Chinh phục hầm ngục 52 lá song song; tính điểm chuẩn theo quái còn lại.',
  category: 'card',
  primitiveGroup: 'card-deck',
  minPlayers: 1,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: true,
  hasHiddenInfo: true,
  turnTimeSeconds: 0,
  clockMode: 'none',
  defaultConfig: { maxHp: 20 },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: ScoundrelConfig, seed: number): ScoundrelState {
    const maxHp = config.maxHp || 20;
    const baseDeck = buildScoundrelDeck(createRng(seed));
    const boards: Record<string, ScoundrelBoard> = {};
    for (const p of players) {
      const deckCopy = baseDeck.map((c) => ({ ...c }));
      const room = deckCopy.splice(0, 4);
      boards[p.id] = {
        hp: maxHp,
        deck: deckCopy,
        room,
        weapon: null,
        lastSlainRank: 99,
        usedPotionInRoom: false,
        lastCardWasPotion: null,
        justFled: false,
        clearedCount: 0,
        alive: true,
        finished: false,
        score: maxHp,
      };
    }

    return {
      playerIds: players.map((p) => p.id),
      boards,
      lastActionText: 'Tất cả cùng chinh phục hầm ngục song song!',
      config: { maxHp },
    };
  },

  getCurrentPlayerId(state: ScoundrelState): string | null {
    return state.playerIds.find((id) => !state.boards[id]?.finished) ?? null;
  },

  getActiveWindow(state: ScoundrelState): ActiveWindow | null {
    const active = state.playerIds.filter((id) => !state.boards[id]?.finished);
    if (active.length === 0) return null;
    return {
      windowId: `scoundrel-race`,
      kind: 'simultaneous',
      eligibleActorIds: active,
      publicActiveActorIds: active,
      durationMs: null,
      resetTimerOnMove: false,
    };
  },

  validateMove(state: ScoundrelState, playerId: string, move: ScoundrelMove) {
    const b = state.boards[playerId];
    if (!b || b.finished) return { valid: false, reason: 'Bạn đã hoàn thành hầm ngục.' };
    if (move.type === 'flee') {
      if (b.justFled || b.room.length < 4) return { valid: false, reason: 'Không thể chạy hai phòng liên tiếp.' };
      return { valid: true };
    }
    return b.room.some((c) => c.id === move.cardId)
      ? { valid: true }
      : { valid: false, reason: 'Lá bài không có trong phòng.' };
  },

  applyMove(state: ScoundrelState, playerId: string, move: ScoundrelMove): ScoundrelState {
    const maxHp = state.config.maxHp;
    const b = { ...state.boards[playerId] };

    if (move.type === 'flee') {
      b.deck = [...b.room, ...b.deck];
      b.room = [];
      const refilled = finalizeOrRefill({ ...b, room: b.deck.splice(-4), justFled: true }, maxHp);
      refilled.justFled = true;
      return {
        ...state,
        boards: { ...state.boards, [playerId]: refilled },
        lastActionText: 'Chạy trốn sang phòng mới.',
      };
    }

    const card = b.room.find((c) => c.id === move.cardId)!;
    b.room = b.room.filter((c) => c.id !== move.cardId);
    b.clearedCount += 1;
    b.lastCardWasPotion = card.suit === 'hearts' ? card.rank : null;

    if (card.suit === 'hearts') {
      if (!b.usedPotionInRoom) {
        b.hp = Math.min(maxHp, b.hp + card.rank);
        b.usedPotionInRoom = true;
      }
    } else if (card.suit === 'diamonds') {
      b.weapon = card;
      b.lastSlainRank = 99;
    } else {
      const canUseWeapon = Boolean(b.weapon && move.useWeapon !== false && card.rank < b.lastSlainRank);
      const dmg = canUseWeapon ? Math.max(0, card.rank - b.weapon!.rank) : card.rank;
      if (canUseWeapon) b.lastSlainRank = card.rank;
      b.hp = Math.max(0, b.hp - dmg);
      if (b.hp === 0) b.alive = false;
    }

    const updated = finalizeOrRefill(b, maxHp);
    return {
      ...state,
      boards: { ...state.boards, [playerId]: updated },
      lastActionText: `${playerId} xử lý lá ${card.rank}.`,
    };
  },

  getResult(state: ScoundrelState) {
    const allDone = state.playerIds.every((id) => state.boards[id]?.finished);
    if (!allDone) return { finished: false, winnerIds: [], isDraw: false };
    const scores: Record<string, number> = {};
    for (const id of state.playerIds) scores[id] = state.boards[id].score;
    const maxScore = Math.max(...Object.values(scores));
    const winners = Object.entries(scores).filter(([, s]) => s === maxScore).map(([id]) => id);
    return {
      finished: true,
      winnerIds: winners,
      isDraw: winners.length > 1,
      scores,
      reason: `Điểm sinh tồn cao nhất: ${maxScore}`,
    };
  },

  computeBotMove(state: ScoundrelState, botId: string): ScoundrelMove | null {
    const b = state.boards[botId];
    if (!b || b.finished || b.room.length === 0) return null;
    const weapon = b.room.find((c) => c.suit === 'diamonds');
    if (weapon && (!b.weapon || weapon.rank > b.weapon.rank)) return { type: 'take', cardId: weapon.id };
    const potion = b.room.find((c) => c.suit === 'hearts');
    if (potion && b.hp < state.config.maxHp - 4 && !b.usedPotionInRoom) return { type: 'take', cardId: potion.id };
    const sorted = [...b.room].sort((a, c) => a.rank - c.rank);
    return { type: 'take', cardId: sorted[0].id, useWeapon: true };
  },

  sanitizeStateForPlayer(state: ScoundrelState, viewerId: string): ScoundrelState {
    const safeBoards: Record<string, ScoundrelBoard> = {};
    for (const id of state.playerIds) {
      const b = state.boards[id];
      safeBoards[id] =
        id === viewerId || b.finished
          ? { ...b, deck: [] }
          : { ...b, deck: [], room: [], weapon: null };
    }
    return { ...state, boards: safeBoards };
  },
};

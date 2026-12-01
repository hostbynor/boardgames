import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { SPY_WORD_PAIRS, type SpyWordPair } from '../../data/partyPacks.js';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export type SpyRole = 'civilian' | 'spy' | 'mr_white';

export interface GianDiepConfig extends Record<string, unknown> {
  spyCount: number;
  includeMrWhite: boolean;
}

export type GianDiepMove =
  | { type: 'clue'; text: string }
  | { type: 'vote'; targetId: string }
  | { type: 'mr_white_guess'; word: string };

export interface GianDiepState {
  playerIds: string[];
  roles: Record<string, SpyRole>;
  words: Record<string, string>;
  pair: SpyWordPair;
  eliminated: string[];
  clues: { playerId: string; text: string }[];
  roundClueCount: number;
  votes: Record<string, string>;
  revoteOnce: boolean;
  pendingMrWhiteId: string | null;
  phase: 'clue' | 'vote' | 'mr_white_guess';
  round: number;
  currentTurnIndex: number;
  winnerFaction: 'civilian' | 'spy' | 'mr_white' | null;
  lastActionText: string;
  config: GianDiepConfig;
}

function nextAliveIndex(playerIds: string[], eliminated: string[], from: number): number {
  for (let i = 1; i <= playerIds.length; i++) {
    const idx = (from + i) % playerIds.length;
    if (!eliminated.includes(playerIds[idx])) return idx;
  }
  return from;
}

function normalizeWord(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

export const gianDiepPlugin: GamePlugin<GianDiepState, GianDiepMove, GianDiepConfig> = {
  id: 'gian-diep',
  slug: 'gian-diep',
  name: 'Gián Điệp',
  shortDescription: 'Mô tả từ khóa bí mật theo lượt để tìm ra Gián điệp và Mr. White ẩn mình.',
  category: 'other',
  primitiveGroup: 'party-deduction',
  minPlayers: 3,
  maxPlayers: 12,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 30,
  clockMode: 'phase-window',
  defaultConfig: { spyCount: 1, includeMrWhite: true },
  configSchema: [
    {
      key: 'spyCount',
      label: 'Số gián điệp',
      type: 'select',
      options: [
        { value: 1, label: '1 Gián điệp' },
        { value: 2, label: '2 Gián điệp (nhóm ≥ 6)' },
      ],
    },
    {
      key: 'includeMrWhite',
      label: 'Thêm Mr. White (nhóm ≥ 4)',
      type: 'boolean',
    },
  ],

  createInitialState(players: PlayerSlot[], config: GianDiepConfig, seed: number): GianDiepState {
    const rng = createRng(seed);
    const pair = SPY_WORD_PAIRS[Math.floor(rng() * SPY_WORD_PAIRS.length)];
    const spies = players.length >= 6 && config.spyCount === 2 ? 2 : 1;
    const hasWhite = config.includeMrWhite !== false && players.length >= 4;
    const roleList: SpyRole[] = players.map((_, i) => {
      if (i < spies) return 'spy';
      if (hasWhite && i === spies) return 'mr_white';
      return 'civilian';
    });
    const shuffled = shuffleWithRng(roleList, rng);

    const roles: Record<string, SpyRole> = {};
    const words: Record<string, string> = {};
    players.forEach((p, idx) => {
      roles[p.id] = shuffled[idx];
      words[p.id] = shuffled[idx] === 'spy' ? pair.spy : shuffled[idx] === 'mr_white' ? '??? (Mr. White)' : pair.civilian;
    });

    return {
      playerIds: players.map((p) => p.id),
      roles,
      words,
      pair,
      eliminated: [],
      clues: [],
      roundClueCount: 0,
      votes: {},
      revoteOnce: false,
      pendingMrWhiteId: null,
      phase: 'clue',
      round: 1,
      currentTurnIndex: 0,
      winnerFaction: null,
      lastActionText: 'Mỗi người hãy nhập 1 gợi ý mô tả từ khóa của mình.',
      config: { spyCount: spies, includeMrWhite: hasWhite },
    };
  },

  getActiveWindow(state: GianDiepState): ActiveWindow | null {
    if (state.winnerFaction) return null;
    if (state.phase === 'mr_white_guess' && state.pendingMrWhiteId) {
      return {
        windowId: `mw-${state.round}`,
        kind: 'turn',
        eligibleActorIds: [state.pendingMrWhiteId],
        publicActiveActorIds: [state.pendingMrWhiteId],
        durationMs: 20_000,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `gd-${state.round}-${state.phase}-${state.currentTurnIndex}-${state.clues.length}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 30_000,
    };
  },

  getCurrentPlayerId(state: GianDiepState): string | null {
    if (state.winnerFaction) return null;
    if (state.phase === 'mr_white_guess') return state.pendingMrWhiteId;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: GianDiepState, playerId: string, move: GianDiepMove) {
    if (state.winnerFaction) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (state.phase === 'mr_white_guess') {
      return move.type === 'mr_white_guess' && move.word.trim()
        ? { valid: true }
        : { valid: false, reason: 'Mr. White hãy đoán từ khóa của Dân thường.' };
    }
    if (state.phase === 'clue') {
      if (move.type !== 'clue' || !move.text.trim()) return { valid: false, reason: 'Hãy nhập gợi ý.' };
      return { valid: true };
    }
    if (move.type !== 'vote' || state.eliminated.includes(move.targetId)) {
      return { valid: false, reason: 'Người được bỏ phiếu không hợp lệ.' };
    }
    return { valid: true };
  },

  applyMove(state: GianDiepState, playerId: string, move: GianDiepMove): GianDiepState {
    const alive = state.playerIds.filter((id) => !state.eliminated.includes(id));

    if (state.phase === 'mr_white_guess' && move.type === 'mr_white_guess') {
      const matched = normalizeWord(move.word) === normalizeWord(state.pair.civilian);
      if (matched) {
        return {
          ...state,
          pendingMrWhiteId: null,
          winnerFaction: 'mr_white',
          lastActionText: `MR. WHITE ĐOÁN TRÚNG "${state.pair.civilian}" — Lội ngược dòng chiến thắng!`,
        };
      }
      const remAlive = state.playerIds.filter((id) => !state.eliminated.includes(id));
      const spiesLeft = remAlive.filter((id) => state.roles[id] === 'spy').length;
      const civsLeft = remAlive.filter((id) => state.roles[id] === 'civilian').length;
      const winnerFaction: GianDiepState['winnerFaction'] =
        spiesLeft === 0 ? 'civilian' : remAlive.length <= 2 || spiesLeft >= civsLeft ? 'spy' : null;
      return {
        ...state,
        pendingMrWhiteId: null,
        phase: 'clue',
        roundClueCount: 0,
        round: state.round + 1,
        winnerFaction,
        currentTurnIndex: winnerFaction ? state.currentTurnIndex : state.playerIds.indexOf(remAlive[0]),
        lastActionText: `Mr. White đoán sai ("${move.word}"). Sang vòng mới!`,
      };
    }

    if (state.phase === 'clue' && move.type === 'clue') {
      const clues = [...state.clues, { playerId, text: move.text.trim().slice(0, 60) }];
      const nextCount = state.roundClueCount + 1;
      if (nextCount >= alive.length) {
        return {
          ...state,
          clues,
          roundClueCount: nextCount,
          phase: 'vote',
          currentTurnIndex: state.playerIds.indexOf(alive[0]),
          lastActionText: 'Hết vòng gợi ý — bắt đầu bỏ phiếu loại người nghi ngờ!',
        };
      }
      return {
        ...state,
        clues,
        roundClueCount: nextCount,
        currentTurnIndex: nextAliveIndex(state.playerIds, state.eliminated, state.currentTurnIndex),
        lastActionText: `Đã gửi gợi ý: "${move.text.trim()}".`,
      };
    }

    if (state.phase === 'vote' && move.type === 'vote') {
      const votes = { ...state.votes, [playerId]: move.targetId };
      if (Object.keys(votes).length < alive.length) {
        return {
          ...state,
          votes,
          currentTurnIndex: nextAliveIndex(state.playerIds, state.eliminated, state.currentTurnIndex),
        };
      }

      const counts: Record<string, number> = {};
      for (const t of Object.values(votes)) counts[t] = (counts[t] ?? 0) + 1;
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const isTie = sorted.length >= 2 && sorted[0][1] === sorted[1][1];

      if (isTie && !state.revoteOnce) {
        return {
          ...state,
          votes: {},
          revoteOnce: true,
          currentTurnIndex: state.playerIds.indexOf(alive[0]),
          lastActionText: 'Hòa phiếu! Bỏ phiếu lại một lần nữa.',
        };
      }

      if (isTie) {
        return {
          ...state,
          votes: {},
          revoteOnce: false,
          phase: 'clue',
          roundClueCount: 0,
          round: state.round + 1,
          currentTurnIndex: state.playerIds.indexOf(alive[0]),
          lastActionText: 'Tiếp tục hòa phiếu — không ai bị loại. Sang vòng gợi ý mới!',
        };
      }

      const kickedId = sorted[0][0];
      const eliminated = [...state.eliminated, kickedId];
      if (state.roles[kickedId] === 'mr_white') {
        return {
          ...state,
          eliminated,
          votes: {},
          revoteOnce: false,
          phase: 'mr_white_guess',
          pendingMrWhiteId: kickedId,
          lastActionText: 'Đã loại Mr. White! Mr. White có 1 cơ hội đoán từ khóa để thắng!',
        };
      }

      const remAlive = state.playerIds.filter((id) => !eliminated.includes(id));
      const spiesLeft = remAlive.filter((id) => state.roles[id] === 'spy').length;
      const whiteLeft = remAlive.filter((id) => state.roles[id] === 'mr_white').length;
      const civsLeft = remAlive.length - spiesLeft - whiteLeft;

      let winnerFaction: GianDiepState['winnerFaction'] = null;
      if (spiesLeft === 0 && whiteLeft === 0) winnerFaction = 'civilian';
      else if (remAlive.length <= 2 || spiesLeft >= civsLeft) winnerFaction = 'spy';

      return {
        ...state,
        eliminated,
        votes: {},
        revoteOnce: false,
        phase: 'clue',
        roundClueCount: 0,
        round: state.round + 1,
        winnerFaction,
        currentTurnIndex: winnerFaction ? state.currentTurnIndex : state.playerIds.indexOf(remAlive[0]),
        lastActionText: `Đã loại 1 người (${state.roles[kickedId] === 'spy' ? 'GIÁN ĐIỆP' : 'Dân thường'})!`,
      };
    }

    return state;
  },

  onWindowTimeout(state: GianDiepState, _windowId: string, rng: () => number): GianDiepState {
    if (state.winnerFaction) return state;
    const cur = this.getCurrentPlayerId(state);
    if (!cur) return state;
    if (state.phase === 'mr_white_guess') {
      return this.applyMove(state, cur, { type: 'mr_white_guess', word: 'không biết' });
    }
    if (state.phase === 'clue') {
      return this.applyMove(state, cur, { type: 'clue', text: '...' });
    }
    const candidates = state.playerIds.filter((id) => id !== cur && !state.eliminated.includes(id));
    return this.applyMove(state, cur, { type: 'vote', targetId: candidates[Math.floor(rng() * candidates.length)] });
  },

  getResult(state: GianDiepState) {
    if (!state.winnerFaction) return { finished: false, winnerIds: [], isDraw: false };
    const winners = state.playerIds.filter((id) => state.roles[id] === state.winnerFaction);
    return {
      finished: true,
      winnerIds: winners,
      isDraw: false,
      reason:
        state.winnerFaction === 'civilian'
          ? 'Dân thường đã tìm hết Gián điệp'
          : state.winnerFaction === 'mr_white'
            ? 'Mr. White đoán trúng từ khóa'
            : 'Gián điệp sống sót cuối cùng',
    };
  },

  computeBotMove(state: GianDiepState, botId: string, _level: BotLevel, rng: () => number): GianDiepMove | null {
    if (state.phase === 'mr_white_guess') {
      return { type: 'mr_white_guess', word: 'không biết' };
    }
    if (state.phase === 'clue') {
      const pool = state.roles[botId] === 'spy' ? state.pair.hintsSpy : state.pair.hintsCivilian;
      return { type: 'clue', text: pool[Math.floor(rng() * pool.length)] };
    }
    const candidates = state.playerIds.filter((id) => id !== botId && !state.eliminated.includes(id));
    return { type: 'vote', targetId: candidates[Math.floor(rng() * candidates.length)] };
  },

  sanitizeStateForPlayer(state: GianDiepState, viewerId: string): GianDiepState {
    if (state.winnerFaction) return state;
    return {
      ...state,
      // Do NOT reveal whether viewer is Spy vs Civilian!
      roles: {},
      words: { [viewerId]: state.words[viewerId] },
    };
  },
};

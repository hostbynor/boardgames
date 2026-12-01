import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { CLUE_ROOMS, CLUE_SUSPECTS, CLUE_WEAPONS } from '../../data/partyPacks.js';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export interface ClueCase {
  suspect: string;
  room: string;
  weapon: string;
}

export interface HoSoMatConfig extends Record<string, unknown> {
  revealNotebookHints: boolean;
}

export type HoSoMatMove =
  | { type: 'ask'; suspect: string; room: string; weapon: string }
  | { type: 'show_card'; card: string }
  | { type: 'accuse'; suspect: string; room: string; weapon: string }
  | { type: 'end_turn' };

export interface DeductionEntry {
  askerId: string;
  suspect: string;
  room: string;
  weapon: string;
  passedPlayers: string[];
  responderId: string | null;
}

export interface HoSoMatState {
  playerIds: string[];
  solution: ClueCase;
  hands: Record<string, string[]>;
  faceUpCards: string[];
  eliminated: string[];
  knownCards: Record<string, string[]>;
  deductionLog: DeductionEntry[];
  pendingShow: { askerId: string; responderId: string; matches: string[] } | null;
  phase: 'ask' | 'show' | 'decide';
  currentTurnIndex: number;
  winnerId: string | null;
  allEliminated: boolean;
  lastActionText: string;
  config: HoSoMatConfig;
}

function nextAliveIndex(playerIds: string[], eliminated: string[], from: number): number {
  for (let i = 1; i <= playerIds.length; i++) {
    const idx = (from + i) % playerIds.length;
    if (!eliminated.includes(playerIds[idx])) return idx;
  }
  return from;
}

export const hoSoMatPlugin: GamePlugin<HoSoMatState, HoSoMatMove, HoSoMatConfig> = {
  id: 'ho-so-mat',
  slug: 'ho-so-mat',
  name: 'Hồ Sơ Mật',
  shortDescription: 'Phá án kiểu Cluedo: hỏi 1 nghi phạm, 1 địa điểm, 1 hung khí để loại trừ và buộc tội.',
  category: 'other',
  primitiveGroup: 'party-deduction',
  minPlayers: 3,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 30,
  defaultConfig: { revealNotebookHints: true },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: HoSoMatConfig, seed: number): HoSoMatState {
    const rng = createRng(seed);
    const suspects = shuffleWithRng(CLUE_SUSPECTS, rng);
    const rooms = shuffleWithRng(CLUE_ROOMS, rng);
    const weapons = shuffleWithRng(CLUE_WEAPONS, rng);

    const solution: ClueCase = {
      suspect: suspects[0],
      room: rooms[0],
      weapon: weapons[0],
    };

    const remaining = shuffleWithRng(
      [...suspects.slice(1), ...rooms.slice(1), ...weapons.slice(1)],
      rng,
    );
    const perPlayer = Math.floor(remaining.length / players.length);
    const dealCount = perPlayer * players.length;
    const faceUpCards = remaining.slice(dealCount);

    const hands: Record<string, string[]> = {};
    const knownCards: Record<string, string[]> = {};
    for (const p of players) {
      hands[p.id] = [];
      knownCards[p.id] = [...faceUpCards];
    }
    remaining.slice(0, dealCount).forEach((card, idx) => {
      const pid = players[idx % players.length].id;
      hands[pid].push(card);
      knownCards[pid].push(card);
    });

    return {
      playerIds: players.map((p) => p.id),
      solution,
      hands,
      faceUpCards,
      eliminated: [],
      knownCards,
      deductionLog: [],
      pendingShow: null,
      phase: 'ask',
      currentTurnIndex: 0,
      winnerId: null,
      allEliminated: false,
      lastActionText: 'Hỏi 1 nghi phạm, 1 địa điểm, 1 hung khí hoặc Buộc tội.',
      config: { revealNotebookHints: config.revealNotebookHints !== false },
    };
  },

  getCurrentPlayerId(state: HoSoMatState): string | null {
    if (state.winnerId || state.allEliminated) return null;
    if (state.phase === 'show' && state.pendingShow) return state.pendingShow.responderId;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: HoSoMatState, playerId: string, move: HoSoMatMove) {
    if (state.winnerId || state.allEliminated) return { valid: false, reason: 'Vụ án đã khép lại.' };
    if (this.getCurrentPlayerId(state) !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (state.phase === 'show') {
      if (move.type !== 'show_card') return { valid: false, reason: 'Hãy chọn 1 lá bài khớp để cho xem.' };
      return state.pendingShow?.matches.includes(move.card)
        ? { valid: true }
        : { valid: false, reason: 'Lá bài không khớp yêu cầu.' };
    }
    if (state.phase === 'ask' && (move.type === 'end_turn' || move.type === 'show_card')) {
      return { valid: false, reason: 'Hãy đặt câu hỏi hoặc buộc tội.' };
    }
    return { valid: true };
  },

  applyMove(state: HoSoMatState, playerId: string, move: HoSoMatMove): HoSoMatState {
    if (move.type === 'accuse') {
      const correct =
        move.suspect === state.solution.suspect &&
        move.room === state.solution.room &&
        move.weapon === state.solution.weapon;

      if (correct) {
        return {
          ...state,
          winnerId: playerId,
          lastActionText: `CHÍNH XÁC! Hung thủ là ${move.suspect} tại ${move.room} bằng ${move.weapon}!`,
        };
      }

      const eliminated = [...state.eliminated, playerId];
      const alive = state.playerIds.filter((id) => !eliminated.includes(id));
      return {
        ...state,
        eliminated,
        phase: 'ask',
        allEliminated: alive.length === 0,
        currentTurnIndex: alive.length > 0 ? nextAliveIndex(state.playerIds, eliminated, state.currentTurnIndex) : state.currentTurnIndex,
        lastActionText: 'Buộc tội sai — bị loại khỏi cuộc điều tra!',
      };
    }

    if (move.type === 'ask') {
      const asked = [move.suspect, move.room, move.weapon];
      const total = state.playerIds.length;
      const startIdx = state.playerIds.indexOf(playerId);
      const passedPlayers: string[] = [];

      for (let offset = 1; offset < total; offset++) {
        const idx = (startIdx + offset) % total;
        const respId = state.playerIds[idx];
        const matches = (state.hands[respId] ?? []).filter((c) => asked.includes(c));
        if (matches.length > 0) {
          const entry: DeductionEntry = {
            askerId: playerId,
            suspect: move.suspect,
            room: move.room,
            weapon: move.weapon,
            passedPlayers,
            responderId: respId,
          };
          return {
            ...state,
            phase: 'show',
            deductionLog: [entry, ...state.deductionLog].slice(0, 12),
            pendingShow: { askerId: playerId, responderId: respId, matches },
            lastActionText: `Hỏi: ${move.suspect} · ${move.room} · ${move.weapon}. Chờ người có lá khớp phản hồi.`,
          };
        }
        passedPlayers.push(respId);
      }

      const entry: DeductionEntry = {
        askerId: playerId,
        suspect: move.suspect,
        room: move.room,
        weapon: move.weapon,
        passedPlayers,
        responderId: null,
      };
      return {
        ...state,
        phase: 'decide',
        deductionLog: [entry, ...state.deductionLog].slice(0, 12),
        lastActionText: `Không ai có lá khớp với (${move.suspect}, ${move.room}, ${move.weapon})!`,
      };
    }

    if (move.type === 'show_card' && state.pendingShow) {
      const askerId = state.pendingShow.askerId;
      const known = Array.from(new Set([...(state.knownCards[askerId] ?? []), move.card]));
      return {
        ...state,
        knownCards: { ...state.knownCards, [askerId]: known },
        pendingShow: null,
        phase: 'decide',
        lastActionText: 'Đã cho người hỏi xem bí mật 1 lá khớp.',
      };
    }

    return {
      ...state,
      phase: 'ask',
      currentTurnIndex: nextAliveIndex(state.playerIds, state.eliminated, state.currentTurnIndex),
      lastActionText: 'Chuyển lượt điều tra.',
    };
  },

  getResult(state: HoSoMatState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Phá án chính xác' };
    }
    if (state.allEliminated) {
      return { finished: true, winnerIds: [], isDraw: true, reason: 'Cả bàn buộc tội sai — hung thủ trốn thoát' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: HoSoMatState, botId: string, _level: BotLevel, rng: () => number): HoSoMatMove | null {
    if (state.phase === 'show' && state.pendingShow) {
      return { type: 'show_card', card: state.pendingShow.matches[0] };
    }
    const known = new Set(state.knownCards[botId] ?? []);
    const unkS = CLUE_SUSPECTS.filter((s) => !known.has(s));
    const unkR = CLUE_ROOMS.filter((r) => !known.has(r));
    const unkW = CLUE_WEAPONS.filter((w) => !known.has(w));

    if (unkS.length === 1 && unkR.length === 1 && unkW.length === 1) {
      return { type: 'accuse', suspect: unkS[0], room: unkR[0], weapon: unkW[0] };
    }
    if (state.phase === 'decide') return { type: 'end_turn' };

    return {
      type: 'ask',
      suspect: unkS[Math.floor(rng() * unkS.length)] ?? CLUE_SUSPECTS[0],
      room: unkR[Math.floor(rng() * unkR.length)] ?? CLUE_ROOMS[0],
      weapon: unkW[Math.floor(rng() * unkW.length)] ?? CLUE_WEAPONS[0],
    };
  },

  sanitizeStateForPlayer(state: HoSoMatState, viewerId: string): HoSoMatState {
    if (state.winnerId || state.allEliminated) return state;
    return {
      ...state,
      solution: { suspect: '?', room: '?', weapon: '?' },
      hands: { [viewerId]: state.hands[viewerId] ?? [] },
      knownCards: { [viewerId]: state.knownCards[viewerId] ?? [] },
      pendingShow:
        state.pendingShow && state.pendingShow.responderId === viewerId
          ? state.pendingShow
          : state.pendingShow
            ? { ...state.pendingShow, matches: [] }
            : null,
    };
  },
};

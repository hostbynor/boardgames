import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { findEnglishChainCandidates, isKnownEnglishWord } from '../../data/enWords.js';
import { findChainCandidates, getStartingWords, isKnownVietnameseWord } from '../../data/viWords.js';
import { createRng } from '../../prng.js';
import { normalizeVietnamesePhrase, splitSyllables } from '../../primitives/partyDeduction.js';
import type { GamePlugin } from '../../types.js';

export interface NoiTuConfig extends Record<string, unknown> {
  language: 'vi' | 'en';
  enMatchChars: 1 | 2;
  turnSeconds: number;
}

export type NoiTuMove =
  | { type: 'submit'; word: string }
  | { type: 'request_vote'; word: string }
  | { type: 'cast_vote'; accept: boolean }
  | { type: 'give_up' };

export interface NoiTuEntry {
  word: string;
  playerId: string;
}

export interface NoiTuPendingVote {
  word: string;
  proposerId: string;
  votes: Record<string, boolean>;
  votersEligible: string[];
}

export interface NoiTuState {
  playerIds: string[];
  eliminated: string[];
  scores: Record<string, number>;
  usedWords: string[];
  rejectedWords: string[];
  history: NoiTuEntry[];
  requiredPrefix: string;
  voteRequestsLeft: number;
  pendingVote: NoiTuPendingVote | null;
  bonusMs: number;
  currentTurnIndex: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: NoiTuConfig;
}

function extractNextPrefix(word: string, cfg: NoiTuConfig): string {
  if (cfg.language === 'en') {
    const clean = word.trim().toLowerCase();
    return clean.slice(-cfg.enMatchChars);
  }
  const parts = splitSyllables(word);
  return parts[1] ?? parts[0];
}

function pickStartWord(cfg: NoiTuConfig, rng: () => number): string {
  if (cfg.language === 'en') {
    return cfg.enMatchChars === 2 ? 'apple' : 'table';
  }
  const starters = getStartingWords();
  return starters[Math.floor(rng() * starters.length)] ?? 'học sinh';
}

function nextAliveIndex(playerIds: string[], eliminated: string[], current: number): number {
  const total = playerIds.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (current + offset) % total;
    if (!eliminated.includes(playerIds[idx])) return idx;
  }
  return current;
}

export const noiTuPlugin: GamePlugin<NoiTuState, NoiTuMove, NoiTuConfig> = {
  id: 'noi-tu',
  slug: 'noi-tu',
  name: 'Nối Từ',
  shortDescription: 'Nối từ Tiếng Việt hoặc English; hỗ trợ bỏ phiếu 8 giây cho từ lạ.',
  category: 'other',
  primitiveGroup: 'party-deduction',
  minPlayers: 1,
  maxPlayers: 6,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: true,
  hasHiddenInfo: false,
  turnTimeSeconds: 20,
  clockMode: 'phase-window',
  defaultConfig: {
    language: 'vi',
    enMatchChars: 1,
    turnSeconds: 20,
  },
  configSchema: [
    {
      key: 'language',
      label: 'Ngôn ngữ',
      type: 'select',
      options: [
        { value: 'vi', label: 'Tiếng Việt (2 âm tiết)' },
        { value: 'en', label: 'English' },
      ],
    },
    {
      key: 'enMatchChars',
      label: 'Chữ cái nối (English)',
      type: 'select',
      options: [
        { value: 1, label: '1 chữ cái cuối' },
        { value: 2, label: '2 chữ cái cuối' },
      ],
    },
    { key: 'turnSeconds', label: 'Giây mỗi lượt', type: 'number', min: 10, max: 45, step: 5 },
  ],

  createInitialState(players: PlayerSlot[], config: NoiTuConfig, seed: number): NoiTuState {
    const cfg: NoiTuConfig = {
      language: config.language === 'en' ? 'en' : 'vi',
      enMatchChars: config.enMatchChars === 2 ? 2 : 1,
      turnSeconds: config.turnSeconds || 20,
    };
    const rng = createRng(seed);
    const startWord = pickStartWord(cfg, rng);
    const prefix = extractNextPrefix(startWord, cfg);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;

    return {
      playerIds: players.map((p) => p.id),
      eliminated: [],
      scores,
      usedWords: [normalizeVietnamesePhrase(startWord)],
      rejectedWords: [],
      history: [{ word: startWord, playerId: 'system' }],
      requiredPrefix: prefix,
      voteRequestsLeft: 2,
      pendingVote: null,
      bonusMs: 0,
      currentTurnIndex: 0,
      winnerId: null,
      lastActionText: `Từ mở đầu: "${startWord}". Hãy nối bằng "${prefix}".`,
      seedStep: seed + 1,
      config: cfg,
    };
  },

  getCurrentPlayerId(state: NoiTuState): string | null {
    if (state.winnerId) return null;
    if (state.pendingVote) return state.pendingVote.votersEligible.find((id) => !(id in state.pendingVote!.votes)) ?? null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  getActiveWindow(state: NoiTuState): ActiveWindow | null {
    if (this.getResult(state).finished) return null;
    if (state.pendingVote) {
      const remainingVoters = state.pendingVote.votersEligible.filter((id) => !(id in state.pendingVote!.votes));
      return {
        windowId: `vote-${state.usedWords.length}-${state.pendingVote.word}`,
        kind: 'vote',
        eligibleActorIds: remainingVoters,
        publicActiveActorIds: remainingVoters,
        durationMs: 8000,
        resetTimerOnMove: false,
      };
    }
    const actor = state.playerIds[state.currentTurnIndex];
    if (!actor) return null;
    return {
      windowId: `turn-${state.usedWords.length}-${actor}-${state.bonusMs}`,
      kind: 'turn',
      eligibleActorIds: [actor],
      publicActiveActorIds: [actor],
      durationMs: state.config.turnSeconds * 1000 + state.bonusMs,
      resetTimerOnMove: false,
    };
  },

  validateMove(state: NoiTuState, playerId: string, move: NoiTuMove) {
    if (this.getResult(state).finished) return { valid: false, reason: 'Ván đấu đã kết thúc.' };

    if (state.pendingVote) {
      if (move.type !== 'cast_vote') return { valid: false, reason: 'Đang bỏ phiếu từ lạ (8 giây).' };
      if (!state.pendingVote.votersEligible.includes(playerId) || playerId in state.pendingVote.votes) {
        return { valid: false, reason: 'Bạn không thuộc danh sách bỏ phiếu hoặc đã bỏ phiếu.' };
      }
      return { valid: true };
    }

    if (state.playerIds[state.currentTurnIndex] !== playerId) {
      return { valid: false, reason: 'Chưa tới lượt bạn.' };
    }
    if (move.type === 'give_up') return { valid: true };
    if (move.type === 'cast_vote') return { valid: false, reason: 'Không có phiên bỏ phiếu nào.' };

    const norm = normalizeVietnamesePhrase(move.word);
    if (!norm) return { valid: false, reason: 'Vui lòng nhập từ.' };

    if (state.config.language === 'vi') {
      const parts = splitSyllables(norm);
      if (parts.length !== 2) return { valid: false, reason: 'Cần nhập từ ghép gồm đúng 2 âm tiết.' };
      if (parts[0] !== state.requiredPrefix) return { valid: false, reason: `Từ phải bắt đầu bằng "${state.requiredPrefix}".` };
    } else {
      if (/\s/.test(norm) || norm.length < 3) return { valid: false, reason: 'Nhập 1 từ tiếng Anh ít nhất 3 chữ cái.' };
      if (!norm.startsWith(state.requiredPrefix)) return { valid: false, reason: `Từ phải bắt đầu bằng "${state.requiredPrefix}".` };
    }

    if (state.usedWords.includes(norm)) return { valid: false, reason: 'Từ này đã được dùng trong ván.' };
    if (state.rejectedWords.includes(norm)) return { valid: false, reason: 'Từ này đã bị bác bỏ trước đó.' };

    if (move.type === 'request_vote') {
      if (state.voteRequestsLeft <= 0) return { valid: false, reason: 'Bạn đã hết 2 lượt xin bỏ phiếu trong lượt này.' };
      const aliveOthers = state.playerIds.filter((id) => id !== playerId && !state.eliminated.includes(id));
      if (aliveOthers.length === 0) return { valid: false, reason: 'Không có người chơi khác để bỏ phiếu.' };
      return { valid: true };
    }

    const inDict = state.config.language === 'vi' ? isKnownVietnameseWord(norm) : isKnownEnglishWord(norm);
    if (!inDict) {
      return { valid: false, reason: 'Từ chưa có trong từ điển — bấm "Xin bỏ phiếu (8s)" nếu từ hợp lệ!' };
    }
    return { valid: true };
  },

  applyMove(state: NoiTuState, playerId: string, move: NoiTuMove): NoiTuState {
    if (move.type === 'give_up') {
      const eliminated = [...state.eliminated, playerId];
      const alive = state.playerIds.filter((id) => !eliminated.includes(id));
      if (state.playerIds.length > 1 && alive.length === 1) {
        return { ...state, eliminated, winnerId: alive[0], lastActionText: 'Đối thủ chịu thua — bạn thắng!' };
      }
      if (alive.length === 0) {
        return { ...state, eliminated, lastActionText: 'Đã chịu thua.' };
      }
      // Next alive starts with a fresh word
      const rng = createRng(state.seedStep);
      const fresh = pickStartWord(state.config, rng);
      const prefix = extractNextPrefix(fresh, state.config);
      return {
        ...state,
        eliminated,
        usedWords: [...state.usedWords, fresh],
        history: [...state.history, { word: fresh, playerId: 'system' }],
        requiredPrefix: prefix,
        voteRequestsLeft: 2,
        bonusMs: 0,
        currentTurnIndex: nextAliveIndex(state.playerIds, eliminated, state.currentTurnIndex),
        seedStep: state.seedStep + 1,
        lastActionText: `Bị loại! Từ mới: "${fresh}" (nối "${prefix}").`,
      };
    }

    if (move.type === 'request_vote') {
      const norm = normalizeVietnamesePhrase(move.word);
      const votersEligible = state.playerIds.filter((id) => id !== playerId && !state.eliminated.includes(id));
      return {
        ...state,
        voteRequestsLeft: state.voteRequestsLeft - 1,
        pendingVote: { word: norm, proposerId: playerId, votes: {}, votersEligible },
        lastActionText: `Xin bỏ phiếu 8s cho từ "${norm}"!`,
      };
    }

    if (move.type === 'cast_vote' && state.pendingVote) {
      const votes = { ...state.pendingVote.votes, [playerId]: move.accept };
      const allVoted = state.pendingVote.votersEligible.every((id) => id in votes);
      if (!allVoted) {
        return { ...state, pendingVote: { ...state.pendingVote, votes } };
      }
      return resolveVote({ ...state, pendingVote: { ...state.pendingVote, votes } });
    }

    // Valid dictionary word submitted
    const norm = normalizeVietnamesePhrase((move as { word: string }).word);
    return acceptWord(state, playerId, norm);
  },

  onWindowTimeout(state: NoiTuState): NoiTuState {
    if (state.pendingVote) {
      return resolveVote(state);
    }
    const actor = state.playerIds[state.currentTurnIndex];
    return actor ? this.applyMove(state, actor, { type: 'give_up' }) : state;
  },

  getResult(state: NoiTuState) {
    const alive = state.playerIds.filter((id) => !state.eliminated.includes(id));
    if (state.playerIds.length === 1) {
      return alive.length === 0
        ? { finished: true, winnerIds: [], isDraw: false, scores: state.scores, reason: 'Kết thúc lượt chơi đơn' }
        : { finished: false, winnerIds: [], isDraw: false };
    }
    if (alive.length <= 1) {
      return {
        finished: true,
        winnerIds: alive,
        isDraw: alive.length === 0,
        scores: state.scores,
        reason: 'Người trụ lại cuối cùng',
      };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: NoiTuState, botId: string, level: BotLevel, rng: () => number): NoiTuMove | null {
    if (state.pendingVote) {
      // Bot accepts plausible 2-syllable words most of the time
      return { type: 'cast_vote', accept: rng() < 0.7 };
    }
    const used = new Set(state.usedWords);
    const candidates =
      state.config.language === 'vi'
        ? findChainCandidates(state.requiredPrefix, used)
        : findEnglishChainCandidates(state.requiredPrefix, used);

    if (candidates.length === 0 || (level === 'easy' && rng() < 0.15)) {
      return { type: 'give_up' };
    }
    return { type: 'submit', word: candidates[Math.floor(rng() * candidates.length)] };
  },
};

function acceptWord(state: NoiTuState, playerId: string, norm: string): NoiTuState {
  const nextPrefix = extractNextPrefix(norm, state.config);
  return {
    ...state,
    scores: { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + 1 },
    usedWords: [...state.usedWords, norm],
    history: [...state.history, { word: norm, playerId }],
    requiredPrefix: nextPrefix,
    voteRequestsLeft: 2,
    pendingVote: null,
    bonusMs: 0,
    currentTurnIndex: nextAliveIndex(state.playerIds, state.eliminated, state.currentTurnIndex),
    lastActionText: `Đã nối "${norm}" → tiếng tiếp theo: "${nextPrefix}".`,
  };
}

function resolveVote(state: NoiTuState): NoiTuState {
  const pv = state.pendingVote!;
  const yes = Object.values(pv.votes).filter(Boolean).length;
  const no = Object.values(pv.votes).filter((v) => !v).length;
  if (yes > no) {
    return acceptWord(state, pv.proposerId, pv.word);
  }
  return {
    ...state,
    rejectedWords: [...state.rejectedWords, pv.word],
    pendingVote: null,
    bonusMs: 3000,
    lastActionText: `Từ "${pv.word}" bị bác! Người xin được +3 giây tìm từ khác.`,
  };
}

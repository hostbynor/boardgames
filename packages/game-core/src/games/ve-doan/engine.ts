import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { DRAW_PROMPTS, type DrawPrompt } from '../../data/partyPacks.js';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export interface DrawStroke {
  points: { x: number; y: number }[];
}

export interface VeDoanConfig extends Record<string, unknown> {
  rounds: number;
}

export type VeDoanMove =
  | { type: 'pick_word'; word: string }
  | { type: 'stroke'; stroke: DrawStroke }
  | { type: 'clear' }
  | { type: 'guess'; text: string }
  | { type: 'report_drawing' }
  | { type: 'finish_turn' };

export interface VeDoanState {
  playerIds: string[];
  drawerIndex: number;
  round: number;
  wordOptions: DrawPrompt[];
  secretWord: string | null;
  strokes: DrawStroke[];
  guessedPlayers: string[];
  guessAttempts: number;
  reportedBy: string[];
  scores: Record<string, number>;
  finished: boolean;
  lastActionText: string;
  seedStep: number;
  config: VeDoanConfig;
}

function normalizeGuess(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

function stripDiacritics(input: string): string {
  return normalizeGuess(input).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function pickThreePrompts(rng: () => number): DrawPrompt[] {
  const easy = shuffleWithRng(DRAW_PROMPTS.filter((p) => p.difficulty === 'easy'), rng)[0];
  const med = shuffleWithRng(DRAW_PROMPTS.filter((p) => p.difficulty === 'medium'), rng)[0];
  const hard = shuffleWithRng(DRAW_PROMPTS.filter((p) => p.difficulty === 'hard'), rng)[0];
  return [easy, med, hard].filter(Boolean) as DrawPrompt[];
}

function maskWithProgressiveHint(word: string, guessAttempts: number): string {
  const chars = [...word];
  const revealCount = Math.min(Math.floor(guessAttempts / 3), Math.max(0, chars.length - 2));
  let revealed = 0;
  return chars
    .map((ch, idx) => {
      if (ch === ' ') return ' ';
      if (idx > 0 && idx % 3 === 1 && revealed < revealCount) {
        revealed++;
        return ch;
      }
      return '_';
    })
    .join('');
}

export const veDoanPlugin: GamePlugin<VeDoanState, VeDoanMove, VeDoanConfig> = {
  id: 've-doan',
  slug: 've-doan',
  name: 'Họa Thánh',
  shortDescription: 'Chọn từ dễ/vừa/khó, vẽ thời gian thực và đoán chính xác dấu tiếng Việt.',
  category: 'other',
  primitiveGroup: 'party-deduction',
  minPlayers: 2,
  maxPlayers: 12,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: true,
  turnTimeSeconds: 45,
  clockMode: 'phase-window',
  defaultConfig: { rounds: 2 },
  configSchema: [
    {
      key: 'rounds',
      label: 'Số vòng chơi',
      type: 'select',
      options: [
        { value: 1, label: '1 vòng (Nhanh)' },
        { value: 2, label: '2 vòng (Chuẩn)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: VeDoanConfig, seed: number): VeDoanState {
    const rng = createRng(seed);
    const options = pickThreePrompts(rng);
    const scores: Record<string, number> = {};
    for (const p of players) scores[p.id] = 0;

    return {
      playerIds: players.map((p) => p.id),
      drawerIndex: 0,
      round: 1,
      wordOptions: options,
      secretWord: null,
      strokes: [],
      guessedPlayers: [],
      guessAttempts: 0,
      reportedBy: [],
      scores,
      finished: false,
      lastActionText: 'Người vẽ có 10s chọn 1 trong 3 từ (Dễ / Vừa / Khó)!',
      seedStep: seed + 1,
      config: { rounds: config.rounds === 1 ? 1 : 2 },
    };
  },

  getActiveWindow(state: VeDoanState): ActiveWindow | null {
    if (state.finished) return null;
    const drawerId = state.playerIds[state.drawerIndex];
    if (!state.secretWord) {
      return {
        windowId: `vd-pick-${state.round}-${state.drawerIndex}`,
        kind: 'turn',
        eligibleActorIds: [drawerId],
        publicActiveActorIds: [drawerId],
        durationMs: 10_000,
      };
    }
    const guessers = state.playerIds.filter((id) => id !== drawerId && !state.guessedPlayers.includes(id));
    return {
      windowId: `vd-draw-${state.round}-${state.drawerIndex}`,
      kind: 'simultaneous',
      eligibleActorIds: [drawerId, ...guessers],
      publicActiveActorIds: [drawerId, ...guessers],
      durationMs: 45_000,
      resetTimerOnMove: false,
    };
  },

  getCurrentPlayerId(state: VeDoanState): string | null {
    if (state.finished) return null;
    const drawerId = state.playerIds[state.drawerIndex];
    if (!state.secretWord || state.strokes.length === 0) return drawerId;
    const nextGuesser = state.playerIds.find((id) => id !== drawerId && !state.guessedPlayers.includes(id));
    return nextGuesser ?? drawerId;
  },

  validateMove(state: VeDoanState, playerId: string, move: VeDoanMove) {
    if (state.finished) return { valid: false, reason: 'Trò chơi đã kết thúc.' };
    const drawerId = state.playerIds[state.drawerIndex];
    if (move.type === 'pick_word') {
      if (playerId !== drawerId || state.secretWord) return { valid: false, reason: 'Không ở bước chọn từ.' };
      return state.wordOptions.some((o) => o.word === move.word)
        ? { valid: true }
        : { valid: false, reason: 'Từ chọn không hợp lệ.' };
    }
    if (move.type === 'stroke' || move.type === 'clear' || move.type === 'finish_turn') {
      return playerId === drawerId && state.secretWord
        ? { valid: true }
        : { valid: false, reason: 'Chỉ người vẽ hiện tại được vẽ.' };
    }
    if (playerId === drawerId) return { valid: false, reason: 'Người vẽ không được tự đoán hoặc báo cáo.' };
    if (move.type === 'report_drawing') {
      return state.reportedBy.includes(playerId) ? { valid: false, reason: 'Bạn đã báo cáo rồi.' } : { valid: true };
    }
    if (state.guessedPlayers.includes(playerId)) return { valid: false, reason: 'Bạn đã đoán đúng rồi.' };
    return { valid: true };
  },

  applyMove(state: VeDoanState, playerId: string, move: VeDoanMove): VeDoanState {
    const drawerId = state.playerIds[state.drawerIndex];
    const scores = { ...state.scores };

    if (move.type === 'pick_word') {
      return {
        ...state,
        secretWord: move.word,
        lastActionText: 'Người vẽ đang vẽ — cả bàn hãy đoán nhanh!',
      };
    }

    if (move.type === 'stroke') {
      const nextStrokes = [...state.strokes.slice(-60), move.stroke];
      return { ...state, strokes: nextStrokes };
    }

    if (move.type === 'clear') {
      return { ...state, strokes: [] };
    }

    if (move.type === 'report_drawing') {
      const reportedBy = [...state.reportedBy, playerId];
      const guesserCount = Math.max(1, state.playerIds.length - 1);
      if (reportedBy.length > guesserCount / 2) {
        return advanceTurn({ ...state, reportedBy }, 'Hình vẽ bị báo cáo quá 50% — chuyển lượt!');
      }
      return {
        ...state,
        reportedBy,
        lastActionText: `Có người báo cáo hình vẽ (${reportedBy.length}/${guesserCount}).`,
      };
    }

    if (move.type === 'guess') {
      const target = state.secretWord ?? '';
      const exact = normalizeGuess(move.text) === normalizeGuess(target);
      const near = !exact && stripDiacritics(move.text) === stripDiacritics(target);
      const guessAttempts = state.guessAttempts + 1;

      if (exact) {
        const guessedPlayers = [...state.guessedPlayers, playerId];
        const decayPts = Math.max(40, 100 - guessedPlayers.length * 15 - Math.floor(guessAttempts * 2));
        scores[playerId] = (scores[playerId] ?? 0) + decayPts;
        scores[drawerId] = (scores[drawerId] ?? 0) + 25;

        const allGuessed = guessedPlayers.length >= state.playerIds.length - 1;
        if (allGuessed) {
          return advanceTurn(
            { ...state, scores, guessedPlayers, guessAttempts },
            'Tất cả đã đoán chính xác! Sang lượt vẽ tiếp theo.',
          );
        }
        return {
          ...state,
          scores,
          guessedPlayers,
          guessAttempts,
          lastActionText: `Đoán chính xác (+${decayPts}đ)!`,
        };
      }

      return {
        ...state,
        guessAttempts,
        lastActionText: near ? 'Gần đúng! Chú ý dấu tiếng Việt.' : 'Chưa đúng — thử lại!',
      };
    }

    return advanceTurn(state, 'Kết thúc lượt vẽ.');
  },

  onWindowTimeout(state: VeDoanState): VeDoanState {
    if (state.finished) return state;
    if (!state.secretWord) {
      return this.applyMove(state, state.playerIds[state.drawerIndex], {
        type: 'pick_word',
        word: state.wordOptions[0].word,
      });
    }
    return advanceTurn(state, 'Hết giờ vẽ — sang lượt tiếp theo!');
  },

  getResult(state: VeDoanState) {
    if (!state.finished) return { finished: false, winnerIds: [], isDraw: false };
    const maxScore = Math.max(...Object.values(state.scores));
    const winners = Object.entries(state.scores).filter(([, s]) => s === maxScore).map(([id]) => id);
    return {
      finished: true,
      winnerIds: winners,
      isDraw: winners.length > 1,
      scores: state.scores,
      reason: `Tổng điểm cao nhất: ${maxScore}`,
    };
  },

  computeBotMove(state: VeDoanState, botId: string, level: BotLevel, rng: () => number): VeDoanMove | null {
    const drawerId = state.playerIds[state.drawerIndex];
    if (botId === drawerId) {
      if (!state.secretWord) {
        return { type: 'pick_word', word: state.wordOptions[0].word };
      }
      if (state.strokes.length === 0) {
        const prompt = DRAW_PROMPTS.find((p) => p.word === state.secretWord) ?? DRAW_PROMPTS[0];
        return { type: 'stroke', stroke: { points: prompt.botStrokes[0] } };
      }
      return { type: 'finish_turn' };
    }

    if (state.secretWord && rng() < (level === 'easy' ? 0.35 : 0.75)) {
      return { type: 'guess', text: state.secretWord };
    }
    return { type: 'guess', text: 'không biết' };
  },

  sanitizeStateForPlayer(state: VeDoanState, viewerId: string): VeDoanState {
    const drawerId = state.playerIds[state.drawerIndex];
    if (state.finished || viewerId === drawerId || state.guessedPlayers.includes(viewerId)) {
      return state;
    }
    return {
      ...state,
      wordOptions: [],
      secretWord: state.secretWord ? maskWithProgressiveHint(state.secretWord, state.guessAttempts) : null,
    };
  },
};

function advanceTurn(state: VeDoanState, text: string): VeDoanState {
  const nextDrawer = (state.drawerIndex + 1) % state.playerIds.length;
  const nextRound = nextDrawer === 0 ? state.round + 1 : state.round;
  if (nextRound > state.config.rounds) {
    return { ...state, finished: true, lastActionText: text };
  }
  const rng = createRng(state.seedStep);
  const options = pickThreePrompts(rng);
  return {
    ...state,
    drawerIndex: nextDrawer,
    round: nextRound,
    wordOptions: options,
    secretWord: null,
    strokes: [],
    guessedPlayers: [],
    guessAttempts: 0,
    reportedBy: [],
    seedStep: state.seedStep + 1,
    lastActionText: text,
  };
}

import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { stepPhysics2D, type Body2D } from '../../primitives/physics2d.js';
import type { GamePlugin } from '../../types.js';

export interface BowlingConfig extends Record<string, unknown> {
  frames: number;
}

export interface BowlingMove {
  offsetX: number;
  angle: number;
  spin?: number; // -1..1 curve
  power: number;
}

export interface BowlingPin {
  id: number;
  x: number;
  y: number;
  standing: boolean;
}

export interface BowlingState {
  playerIds: string[];
  rolls: Record<string, number[]>;
  scores: Record<string, number>;
  frame: number;
  throwInFrame: 1 | 2 | 3;
  currentTurnIndex: number;
  pins: BowlingPin[];
  lastKnocked: number;
  finished: boolean;
  lastActionText: string;
  config: BowlingConfig;
}

const LANE_WIDTH = 240;
const LANE_HEIGHT = 440;

function createTrianglePins(): BowlingPin[] {
  const pins: BowlingPin[] = [];
  const startX = LANE_WIDTH / 2;
  const startY = 120;
  const spacing = 28;
  let id = 1;
  for (let row = 0; row < 4; row++) {
    const y = startY - row * (spacing * 0.86);
    const rowWidth = row * spacing;
    for (let col = 0; col <= row; col++) {
      pins.push({ id: id++, x: startX - rowWidth / 2 + col * spacing, y, standing: true });
    }
  }
  return pins;
}

function scoreTenPinRolls(rolls: number[], maxFrames: number): number {
  let score = 0;
  let idx = 0;
  for (let f = 1; f <= maxFrames && idx < rolls.length; f++) {
    const first = rolls[idx] ?? 0;
    if (first === 10) {
      score += 10 + (rolls[idx + 1] ?? 0) + (rolls[idx + 2] ?? 0);
      idx += 1;
    } else {
      const second = rolls[idx + 1] ?? 0;
      if (first + second === 10) {
        score += 10 + (rolls[idx + 2] ?? 0);
      } else {
        score += first + second;
      }
      idx += 2;
    }
  }
  return score;
}

export const bowlingPlugin: GamePlugin<BowlingState, BowlingMove, BowlingConfig> = {
  id: 'bowling',
  slug: 'bowling',
  name: 'Bowling',
  shortDescription: 'Căn hướng, lực và độ xoáy; tính điểm Strike, Spare và bóng thưởng frame cuối.',
  category: 'other',
  primitiveGroup: 'physics-2d',
  minPlayers: 1,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: true,
  hasHiddenInfo: false,
  turnTimeSeconds: 25,
  defaultConfig: { frames: 5 },
  configSchema: [
    {
      key: 'frames',
      label: 'Số lượt (Frames)',
      type: 'select',
      options: [
        { value: 3, label: '3 lượt (Nhanh)' },
        { value: 5, label: '5 lượt (Chuẩn)' },
        { value: 10, label: '10 lượt (Full)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: BowlingConfig): BowlingState {
    const rolls: Record<string, number[]> = {};
    const scores: Record<string, number> = {};
    for (const p of players) {
      rolls[p.id] = [];
      scores[p.id] = 0;
    }
    const frames = config.frames === 3 || config.frames === 10 ? config.frames : 5;
    return {
      playerIds: players.map((p) => p.id),
      rolls,
      scores,
      frame: 1,
      throwInFrame: 1,
      currentTurnIndex: 0,
      pins: createTrianglePins(),
      lastKnocked: 0,
      finished: false,
      lastActionText: 'Chỉnh góc, độ xoáy và lực để ném bóng!',
      config: { frames },
    };
  },

  getCurrentPlayerId(state: BowlingState): string | null {
    if (state.finished) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: BowlingState, playerId: string, move: BowlingMove) {
    if (state.finished) return { valid: false, reason: 'Trận đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (move.power < 0.2 || move.power > 1) return { valid: false, reason: 'Lực ném không hợp lệ.' };
    return { valid: true };
  },

  applyMove(state: BowlingState, playerId: string, move: BowlingMove): BowlingState {
    const clampOffset = Math.max(-1, Math.min(1, move.offsetX));
    const clampAngle = Math.max(-0.45, Math.min(0.45, move.angle + (move.spin ?? 0) * 0.14));
    const speed = 360 + Math.max(0.2, Math.min(1, move.power)) * 420;

    const ball: Body2D = {
      id: 'ball',
      x: LANE_WIDTH / 2 + clampOffset * 70,
      y: LANE_HEIGHT - 44,
      vx: Math.sin(clampAngle) * speed,
      vy: -Math.cos(clampAngle) * speed,
      radius: 14,
      mass: 4.5,
      active: true,
    };

    const pinBodies: Body2D[] = state.pins
      .filter((p) => p.standing)
      .map((p) => ({ id: `pin-${p.id}`, x: p.x, y: p.y, vx: 0, vy: 0, radius: 9, mass: 1, active: true }));

    const simulated = stepPhysics2D([ball, ...pinBodies], {
      width: LANE_WIDTH,
      height: LANE_HEIGHT,
      friction: 0.985,
      restitution: 0.78,
    });

    let knocked = 0;
    const nextPins = state.pins.map((pin) => {
      if (!pin.standing) return pin;
      const body = simulated.find((b) => b.id === `pin-${pin.id}`);
      if (body && Math.hypot(body.x - pin.x, body.y - pin.y) > 8) {
        knocked++;
        return { ...pin, standing: false };
      }
      return pin;
    });

    const rolls = { ...state.rolls, [playerId]: [...(state.rolls[playerId] ?? []), knocked] };
    const scores = { ...state.scores, [playerId]: scoreTenPinRolls(rolls[playerId], state.config.frames) };
    const isFinalFrame = state.frame === state.config.frames;
    const allDown = nextPins.every((p) => !p.standing);

    let nextThrow: 1 | 2 | 3 = 1;
    let resetPins = nextPins;
    let advancePlayer = false;

    if (isFinalFrame) {
      if (state.throwInFrame === 1) {
        nextThrow = 2;
        if (allDown) resetPins = createTrianglePins();
      } else if (state.throwInFrame === 2) {
        const firstInFrame = rolls[playerId][rolls[playerId].length - 2] ?? 0;
        if (firstInFrame === 10 || firstInFrame + knocked === 10) {
          nextThrow = 3;
          if (allDown) resetPins = createTrianglePins();
        } else {
          advancePlayer = true;
        }
      } else {
        advancePlayer = true;
      }
    } else {
      if (state.throwInFrame === 1 && !allDown) {
        nextThrow = 2;
      } else {
        advancePlayer = true;
      }
    }

    let nextTurn = state.currentTurnIndex;
    let nextFrame = state.frame;
    let finished = false;
    if (advancePlayer) {
      resetPins = createTrianglePins();
      nextThrow = 1;
      if (state.currentTurnIndex + 1 < state.playerIds.length) {
        nextTurn = state.currentTurnIndex + 1;
      } else {
        nextTurn = 0;
        if (state.frame >= state.config.frames) finished = true;
        else nextFrame += 1;
      }
    }

    return {
      ...state,
      rolls,
      scores,
      frame: nextFrame,
      throwInFrame: nextThrow,
      currentTurnIndex: nextTurn,
      pins: resetPins,
      lastKnocked: knocked,
      finished,
      lastActionText:
        state.throwInFrame === 1 && allDown
          ? 'STRIKE! Đổ 10 chai (+thưởng 2 bóng sau)!'
          : state.throwInFrame === 2 && allDown
            ? 'SPARE! Đổ sạch (+thưởng 1 bóng sau)!'
            : `Hạ ${knocked} chai.`,
    };
  },

  getResult(state: BowlingState) {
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

  computeBotMove(_state: BowlingState, _botId: string, level: BotLevel, rng: () => number): BowlingMove | null {
    const spread = level === 'easy' ? 0.35 : level === 'medium' ? 0.14 : 0.04;
    return {
      offsetX: (rng() - 0.5) * spread,
      angle: (rng() - 0.5) * spread * 0.5,
      spin: 0,
      power: 0.72 + rng() * 0.25,
    };
  },
};

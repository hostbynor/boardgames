import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { stepPhysics2D, type Body2D } from '../../primitives/physics2d.js';
import type { GamePlugin } from '../../types.js';

export interface BiAConfig extends Record<string, unknown> {
  targetBalls: number;
}

export type BiAMove =
  | { type: 'shot'; angle: number; power: number; spin?: number }
  | { type: 'place_cue'; x: number; y: number };

export interface PoolBall {
  id: string;
  number: number; // 0 = cue, 1..7 = solid, 8 = black, 9..15 = stripe
  x: number;
  y: number;
  pocketed: boolean;
}

export interface BiAState {
  playerIds: string[];
  balls: PoolBall[];
  groups: Record<string, 'solid' | 'stripe' | null>;
  ballInHand: boolean;
  isBreakShot: boolean;
  currentTurnIndex: number;
  winnerId: string | null;
  lastActionText: string;
  config: BiAConfig;
}

const TABLE_W = 360;
const TABLE_H = 220;
const POCKETS: [number, number][] = [
  [10, 10],
  [TABLE_W / 2, 8],
  [TABLE_W - 10, 10],
  [10, TABLE_H - 10],
  [TABLE_W / 2, TABLE_H - 8],
  [TABLE_W - 10, TABLE_H - 10],
];

function createFull15Rack(): PoolBall[] {
  const balls: PoolBall[] = [{ id: 'cue', number: 0, x: 90, y: TABLE_H / 2, pocketed: false }];
  // Standard 5-row triangle (15 object balls, 8-ball in center of row 3)
  const order = [
    1,
    9, 2,
    10, 8, 3,
    11, 4, 12, 5,
    13, 6, 14, 7, 15,
  ];
  let idx = 0;
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row <= col; row++) {
      const num = order[idx++];
      balls.push({
        id: `b-${num}`,
        number: num,
        x: 238 + col * 17,
        y: TABLE_H / 2 + (row - col / 2) * 19.5,
        pocketed: false,
      });
    }
  }
  return balls;
}

/**
 * Steps 2D pool physics 1 sub-step at a time and checks pocket entry DURING motion
 * so fast shots sink cleanly instead of bouncing off pocket walls.
 */
function simulatePoolShot(balls: PoolBall[], angle: number, power: number, spin: number) {
  const speed = 240 + power * 540;
  let bodies: Body2D[] = balls
    .filter((b) => !b.pocketed)
    .map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      vx: b.number === 0 ? Math.cos(angle) * speed : 0,
      vy: b.number === 0 ? Math.sin(angle) * speed : 0,
      radius: 9,
      mass: 1,
      active: true,
    }));

  const pocketedNow: number[] = [];
  for (let step = 0; step < 260; step++) {
    bodies = stepPhysics2D(
      bodies,
      { width: TABLE_W, height: TABLE_H, friction: 0.982, restitution: 0.88 },
      1 / 60,
      1,
    );
    // Apply slight English spin curve on cue ball
    const cueBody = bodies.find((b) => b.id === 'cue');
    if (cueBody && cueBody.active && spin !== 0) {
      cueBody.vx += -cueBody.vy * spin * 0.008;
      cueBody.vy += cueBody.vx * spin * 0.008;
    }

    for (const b of bodies) {
      if (!b.active) continue;
      if (POCKETS.some(([px, py]) => Math.hypot(b.x - px, b.y - py) < 16)) {
        b.active = false;
        b.vx = 0;
        b.vy = 0;
        const num = b.id === 'cue' ? 0 : Number(b.id.replace('b-', ''));
        pocketedNow.push(num);
      }
    }

    if (!bodies.some((b) => b.active && Math.hypot(b.vx, b.vy) >= 4)) break;
  }

  return { bodies, pocketedNow };
}

export const biAPlugin: GamePlugin<BiAState, BiAMove, BiAConfig> = {
  id: 'bi-a',
  slug: 'bi-a',
  name: 'Bi-a lỗ',
  shortDescription: 'Bi-a 8 bi chuẩn 15 bi mục tiêu, đặt bi cái khi phạm lỗi và lực xoáy.',
  category: 'other',
  primitiveGroup: 'physics-2d',
  minPlayers: 2,
  maxPlayers: 2,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 30,
  defaultConfig: { targetBalls: 15 },
  configSchema: [],

  createInitialState(players: PlayerSlot[], config: BiAConfig): BiAState {
    const pIds = players.slice(0, 2).map((p) => p.id);
    return {
      playerIds: pIds,
      balls: createFull15Rack(),
      groups: { [pIds[0]]: null, [pIds[1]]: null },
      ballInHand: false,
      isBreakShot: true,
      currentTurnIndex: 0,
      winnerId: null,
      lastActionText: 'Cú đánh khai cuộc (Break)! Chỉnh góc và lực để phá bi.',
      config: { targetBalls: config.targetBalls || 15 },
    };
  },

  getCurrentPlayerId(state: BiAState): string | null {
    if (state.winnerId) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: BiAState, playerId: string, move: BiAMove) {
    if (state.winnerId) return { valid: false, reason: 'Trận đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    if (move.type === 'place_cue') {
      if (!state.ballInHand) return { valid: false, reason: 'Không được đặt bi tự do lúc này.' };
      if (move.x < 18 || move.x > TABLE_W - 18 || move.y < 18 || move.y > TABLE_H - 18) {
        return { valid: false, reason: 'Vị trí bi cái ngoài bàn.' };
      }
      return { valid: true };
    }
    if (move.power < 0.2 || move.power > 1) return { valid: false, reason: 'Lực đánh không hợp lệ.' };
    return { valid: true };
  },

  applyMove(state: BiAState, playerId: string, move: BiAMove): BiAState {
    if (move.type === 'place_cue') {
      const nextBalls = state.balls.map((b) =>
        b.number === 0 ? { ...b, x: move.x, y: move.y, pocketed: false } : b,
      );
      return {
        ...state,
        balls: nextBalls,
        ballInHand: false,
        lastActionText: 'Đã đặt bi cái. Hãy ngắm bắn!',
      };
    }

    const oppId = state.playerIds.find((id) => id !== playerId)!;
    const { bodies, pocketedNow } = simulatePoolShot(state.balls, move.angle, move.power, move.spin ?? 0);

    const nextBalls = state.balls.map((b) => {
      if (b.pocketed) return b;
      if (pocketedNow.includes(b.number)) {
        if (b.number === 0) return { ...b, x: 90, y: TABLE_H / 2, pocketed: false };
        return { ...b, pocketed: true };
      }
      const sim = bodies.find((fb) => fb.id === b.id);
      return sim ? { ...b, x: sim.x, y: sim.y } : b;
    });

    const groups = { ...state.groups };
    if (!state.isBreakShot && !groups[playerId]) {
      const firstObj = pocketedNow.find((n) => n !== 0 && n !== 8);
      if (firstObj !== undefined) {
        const g = firstObj <= 7 ? 'solid' : 'stripe';
        groups[playerId] = g;
        groups[oppId] = g === 'solid' ? 'stripe' : 'solid';
      }
    }

    const eightPocketed = pocketedNow.includes(8);
    const cueScratched = pocketedNow.includes(0);
    let winnerId: string | null = null;

    if (eightPocketed) {
      const myGroup = groups[playerId];
      const ownLeft =
        !myGroup ||
        nextBalls.some(
          (b) => !b.pocketed && b.number !== 0 && b.number !== 8 && (myGroup === 'solid' ? b.number <= 7 : b.number >= 9),
        );
      winnerId = cueScratched || ownLeft ? oppId : playerId;
    }

    const myGroup = groups[playerId];
    const pocketedOwn = pocketedNow.some(
      (n) => n !== 0 && n !== 8 && (!myGroup || (myGroup === 'solid' ? n <= 7 : n >= 9)),
    );
    const keepTurn = !cueScratched && pocketedOwn;

    return {
      ...state,
      balls: nextBalls,
      groups,
      ballInHand: cueScratched && !winnerId,
      isBreakShot: false,
      winnerId,
      currentTurnIndex: winnerId || keepTurn ? state.currentTurnIndex : (state.currentTurnIndex + 1) % 2,
      lastActionText: winnerId
        ? 'Vào bi số 8!'
        : cueScratched
          ? 'Lỗi rơi bi cái! Đối thủ được đặt bi tự do.'
          : keepTurn
            ? `Vào bi hợp lệ! Đánh tiếp.`
            : 'Đổi lượt.',
    };
  },

  getResult(state: BiAState) {
    if (state.winnerId) {
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, reason: 'Kết thúc ván 8 bi' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: BiAState, botId: string, level: BotLevel, rng: () => number): BiAMove | null {
    if (state.ballInHand) {
      return { type: 'place_cue', x: 90, y: TABLE_H / 2 };
    }
    const cue = state.balls.find((b) => b.number === 0)!;
    const myGroup = state.groups[botId];
    const targets = state.balls.filter(
      (b) =>
        !b.pocketed &&
        b.number !== 0 &&
        b.number !== 8 &&
        (!myGroup || (myGroup === 'solid' ? b.number <= 7 : b.number >= 9)),
    );
    const target = targets[0] ?? state.balls.find((b) => !b.pocketed && b.number === 8) ?? cue;
    const baseAngle = Math.atan2(target.y - cue.y, target.x - cue.x);
    const jitter = (rng() - 0.5) * (level === 'easy' ? 0.35 : level === 'medium' ? 0.14 : 0.04);
    return { type: 'shot', angle: baseAngle + jitter, power: 0.72 + rng() * 0.24, spin: 0 };
  },
};

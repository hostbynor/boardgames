import { randomInt } from '../prng.js';

export function rollDice(rng: () => number, count = 1, sides = 6): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    out.push(randomInt(rng, 1, sides));
  }
  return out;
}

export function advanceTrackIndex(current: number, steps: number, trackLength: number): number {
  return ((current + steps) % trackLength + trackLength) % trackLength;
}

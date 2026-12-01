import { shuffleWithRng } from '../prng.js';

/**
 * Normalizes Vietnamese phrase input for Nối Từ / word games:
 * trims, collapses spaces, lowercases, and preserves tone marks.
 */
export function normalizeVietnamesePhrase(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function splitSyllables(phrase: string): string[] {
  const normalized = normalizeVietnamesePhrase(phrase);
  return normalized ? normalized.split(' ') : [];
}

/**
 * Assigns secret roles to player IDs deterministically using the room RNG.
 */
export function assignSecretRoles<TRole extends string>(
  playerIds: readonly string[],
  roles: readonly TRole[],
  rng: () => number,
): Record<string, TRole> {
  const shuffled = shuffleWithRng(roles, rng);
  const map: Record<string, TRole> = {};
  playerIds.forEach((id, idx) => {
    map[id] = shuffled[idx % shuffled.length];
  });
  return map;
}

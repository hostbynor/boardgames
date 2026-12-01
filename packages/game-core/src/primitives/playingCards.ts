import { shuffleWithRng } from '../prng.js';

export type PlayingSuit = 'spades' | 'clubs' | 'diamonds' | 'hearts';

export interface PlayingCard {
  id: string;
  /** 2..14 (11=J, 12=Q, 13=K, 14=A) */
  rank: number;
  suit: PlayingSuit;
}

const SUITS: readonly PlayingSuit[] = ['spades', 'clubs', 'diamonds', 'hearts'];

export function createStandardDeck(rng: () => number): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ id: `${rank}-${suit}`, rank, suit });
    }
  }
  return shuffleWithRng(deck, rng);
}

export function formatRank(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

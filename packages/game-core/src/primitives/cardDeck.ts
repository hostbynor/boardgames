import { shuffleWithRng } from '../prng.js';

export interface DrawResult<T> {
  drawn: T[];
  deck: T[];
  discardPile: T[];
}

/**
 * Draws `count` cards from `deck`, recycling `discardPile` (keeping the top card)
 * automatically when `deck` runs empty.
 */
export function drawCards<T>(
  deck: readonly T[],
  discardPile: readonly T[],
  count: number,
  rng: () => number,
): DrawResult<T> {
  let currentDeck = [...deck];
  let currentDiscard = [...discardPile];
  const drawn: T[] = [];

  for (let i = 0; i < count; i++) {
    if (currentDeck.length === 0) {
      if (currentDiscard.length <= 1) break;
      const topCard = currentDiscard[currentDiscard.length - 1];
      const recyclable = currentDiscard.slice(0, -1);
      currentDeck = shuffleWithRng(recyclable, rng);
      currentDiscard = [topCard];
    }
    const next = currentDeck.pop();
    if (next !== undefined) {
      drawn.push(next);
    }
  }

  return { drawn, deck: currentDeck, discardPile: currentDiscard };
}

/**
 * Redacts other players' hands in state snapshots sent over WebSocket.
 */
export function redactHands<TCard, TMasked>(
  hands: Record<string, TCard[]>,
  viewerId: string,
  maskFn: (card: TCard, index: number) => TMasked,
): Record<string, (TCard | TMasked)[]> {
  const out: Record<string, (TCard | TMasked)[]> = {};
  for (const [playerId, cards] of Object.entries(hands)) {
    out[playerId] = playerId === viewerId ? [...cards] : cards.map(maskFn);
  }
  return out;
}

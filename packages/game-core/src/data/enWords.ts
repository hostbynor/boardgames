export const EN_WORDS: readonly string[] = [
  'apple', 'elephant', 'tiger', 'rabbit', 'turtle', 'eagle', 'energy', 'yellow', 'window', 'water',
  'river', 'rocket', 'train', 'night', 'table', 'earth', 'house', 'engine', 'emerald', 'dragon',
  'network', 'knight', 'tower', 'robot', 'thunder', 'rain', 'nature', 'emerald', 'desert', 'temple',
  'island', 'dream', 'mirror', 'radio', 'orange', 'garden', 'north', 'heart', 'tree', 'east',
  'star', 'ring', 'gold', 'door', 'road', 'dance', 'echo', 'ocean', 'north', 'hammer',
  'arrow', 'wolf', 'forest', 'stone', 'eagle', 'ember', 'river', 'reed', 'dawn', 'neon',
  'notebook', 'king', 'grape', 'ember', 'radar', 'raven', 'nova', 'anchor', 'ribbon', 'nectar',
  'leaf', 'flame', 'eclipse', 'shadow', 'wind', 'diamond', 'dune', 'emperor', 'relic', 'castle',
  'leaf', 'frost', 'torch', 'horizon', 'nest', 'thunder', 'realm', 'moon', 'nectar', 'ripple',
];

const EN_SET = new Set(EN_WORDS);

export function isKnownEnglishWord(word: string): boolean {
  return EN_SET.has(word.trim().toLowerCase());
}

export function findEnglishChainCandidates(tail: string, used: ReadonlySet<string>): string[] {
  const t = tail.toLowerCase();
  return EN_WORDS.filter((w) => !used.has(w) && w.startsWith(t) && w.length >= 3);
}

import type { BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import type { GamePlugin } from '../../types.js';

export type EdgeType = 'road' | 'city' | 'field';

export interface TileTemplate {
  edges: [EdgeType, EdgeType, EdgeType, EdgeType]; // Top, Right, Bottom, Left
  monastery: boolean;
  shield?: boolean;
}

export interface PlacedTile {
  x: number;
  y: number;
  edges: [EdgeType, EdgeType, EdgeType, EdgeType];
  monastery: boolean;
  shield?: boolean;
  ownerId: string | null;
  meepleFeature: 'city' | 'road' | 'monastery' | 'field' | null;
}

export interface LanhDiaConfig extends Record<string, unknown> {
  deckSize: number;
}

export interface LanhDiaMove {
  x: number;
  y: number;
  rotation: number; // 0..3 clockwise 90deg steps
  placeMeeple: 'none' | 'city' | 'road' | 'monastery' | 'field';
}

export interface LanhDiaState {
  playerIds: string[];
  tiles: PlacedTile[];
  deck: TileTemplate[];
  currentTile: TileTemplate | null;
  scores: Record<string, number>;
  meeplesLeft: Record<string, number>;
  currentTurnIndex: number;
  finished: boolean;
  lastActionText: string;
  config: LanhDiaConfig;
}

const BASE_TEMPLATES: TileTemplate[] = [
  { edges: ['city', 'road', 'field', 'road'], monastery: false },
  { edges: ['road', 'field', 'road', 'field'], monastery: false },
  { edges: ['field', 'road', 'road', 'field'], monastery: false },
  { edges: ['city', 'field', 'field', 'field'], monastery: false },
  { edges: ['city', 'city', 'field', 'field'], monastery: false },
  { edges: ['city', 'city', 'field', 'field'], monastery: false, shield: true },
  { edges: ['city', 'city', 'city', 'city'], monastery: false, shield: true },
  { edges: ['field', 'field', 'field', 'field'], monastery: true },
  { edges: ['field', 'field', 'road', 'field'], monastery: true },
  { edges: ['city', 'road', 'road', 'city'], monastery: false },
  { edges: ['city', 'road', 'road', 'city'], monastery: false, shield: true },
  { edges: ['road', 'road', 'road', 'road'], monastery: false },
  { edges: ['city', 'field', 'city', 'field'], monastery: false },
  { edges: ['city', 'city', 'city', 'field'], monastery: false, shield: true },
  { edges: ['city', 'road', 'road', 'field'], monastery: false },
  { edges: ['city', 'field', 'road', 'road'], monastery: false },
  { edges: ['road', 'road', 'road', 'field'], monastery: false },
  { edges: ['city', 'city', 'road', 'road'], monastery: false },
];

export function rotateEdges(edges: [EdgeType, EdgeType, EdgeType, EdgeType], rot: number): [EdgeType, EdgeType, EdgeType, EdgeType] {
  const r = ((rot % 4) + 4) % 4;
  return [
    edges[(4 - r) % 4],
    edges[(5 - r) % 4],
    edges[(6 - r) % 4],
    edges[(7 - r) % 4],
  ];
}

const NEIGHBORS: [number, number, number, number][] = [
  [0, -1, 0, 2], // Top checks neighbor's Bottom
  [1, 0, 1, 3],  // Right checks neighbor's Left
  [0, 1, 2, 0],  // Bottom checks neighbor's Top
  [-1, 0, 3, 1], // Left checks neighbor's Right
];

export function getValidTilePlacements(tiles: PlacedTile[], tile: TileTemplate): { x: number; y: number; rotation: number }[] {
  const map = new Map(tiles.map((t) => [`${t.x},${t.y}`, t]));
  const candidates = new Set<string>();
  for (const t of tiles) {
    for (const [dx, dy] of NEIGHBORS) {
      const k = `${t.x + dx},${t.y + dy}`;
      if (!map.has(k)) candidates.add(k);
    }
  }

  const valid: { x: number; y: number; rotation: number }[] = [];
  for (const key of candidates) {
    const [xs, ys] = key.split(',');
    const x = Number(xs);
    const y = Number(ys);
    for (let rot = 0; rot < 4; rot++) {
      const edges = rotateEdges(tile.edges, rot);
      let ok = true;
      for (const [dx, dy, myEdge, oppEdge] of NEIGHBORS) {
        const n = map.get(`${x + dx},${y + dy}`);
        if (n && n.edges[oppEdge] !== edges[myEdge]) {
          ok = false;
          break;
        }
      }
      if (ok) valid.push({ x, y, rotation: rot });
    }
  }
  return valid;
}

interface ComponentResult {
  tiles: PlacedTile[];
  closed: boolean;
  meepleTiles: PlacedTile[];
  shields: number;
}

function traceComponent(tiles: PlacedTile[], startX: number, startY: number, feature: 'city' | 'road'): ComponentResult {
  const map = new Map(tiles.map((t) => [`${t.x},${t.y}`, t]));
  const start = map.get(`${startX},${startY}`);
  if (!start) return { tiles: [], closed: false, meepleTiles: [], shields: 0 };

  const visited = new Set<string>();
  const queue: PlacedTile[] = [start];
  visited.add(`${start.x},${start.y}`);
  const comp: PlacedTile[] = [];
  let closed = true;
  let shields = 0;

  while (queue.length > 0) {
    const cur = queue.shift()!;
    comp.push(cur);
    if (feature === 'city' && cur.shield) shields += 1;

    for (const [dx, dy, myEdge, oppEdge] of NEIGHBORS) {
      if (cur.edges[myEdge] !== feature) continue;
      const nk = `${cur.x + dx},${cur.y + dy}`;
      const nb = map.get(nk);
      if (!nb) {
        closed = false;
      } else if (!visited.has(nk) && nb.edges[oppEdge] === feature) {
        visited.add(nk);
        queue.push(nb);
      }
    }
  }

  const meepleTiles = comp.filter((t) => t.ownerId && t.meepleFeature === feature);
  return { tiles: comp, closed, meepleTiles, shields };
}

function awardMeeples(
  meepleTiles: PlacedTile[],
  points: number,
  scores: Record<string, number>,
  meeplesLeft: Record<string, number>,
) {
  if (meepleTiles.length === 0) return;
  const counts: Record<string, number> = {};
  for (const t of meepleTiles) {
    if (t.ownerId) {
      counts[t.ownerId] = (counts[t.ownerId] ?? 0) + 1;
      meeplesLeft[t.ownerId] = (meeplesLeft[t.ownerId] ?? 0) + 1;
      t.ownerId = null;
      t.meepleFeature = null;
    }
  }
  const maxC = Math.max(...Object.values(counts));
  for (const [id, c] of Object.entries(counts)) {
    if (c === maxC) scores[id] = (scores[id] ?? 0) + points;
  }
}

export const lanhDiaPlugin: GamePlugin<LanhDiaState, LanhDiaMove, LanhDiaConfig> = {
  id: 'lanh-dia',
  slug: 'lanh-dia',
  name: 'Lãnh Địa (Carcassonne)',
  shortDescription: 'Ghép thẻ bản đồ thành đường, thành trì, tu viện và đặt dân làng ghi điểm.',
  category: 'board',
  primitiveGroup: 'grid-board',
  minPlayers: 2,
  maxPlayers: 5,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 30,
  defaultConfig: { deckSize: 28 },
  configSchema: [
    {
      key: 'deckSize',
      label: 'Số lượng thẻ bản đồ',
      type: 'select',
      options: [
        { value: 20, label: '20 thẻ (Nhanh)' },
        { value: 28, label: '28 thẻ (Chuẩn)' },
        { value: 40, label: '40 thẻ (Đầy đủ)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: LanhDiaConfig, seed: number): LanhDiaState {
    const rng = createRng(seed);
    const size = config.deckSize === 20 ? 20 : config.deckSize === 40 ? 40 : 28;
    const pool: TileTemplate[] = [];
    for (let i = 0; i < size; i++) {
      pool.push(BASE_TEMPLATES[i % BASE_TEMPLATES.length]);
    }
    const deck = shuffleWithRng(pool, rng);
    const first = deck.pop()!;

    const scores: Record<string, number> = {};
    const meeplesLeft: Record<string, number> = {};
    for (const p of players) {
      scores[p.id] = 0;
      meeplesLeft[p.id] = 7;
    }

    return {
      playerIds: players.map((p) => p.id),
      tiles: [
        {
          x: 0,
          y: 0,
          edges: ['city', 'road', 'field', 'road'],
          monastery: false,
          ownerId: null,
          meepleFeature: null,
        },
      ],
      deck,
      currentTile: first,
      scores,
      meeplesLeft,
      currentTurnIndex: 0,
      finished: false,
      lastActionText: 'Xoay thẻ bản đồ rồi đặt khớp cạnh liền kề.',
      config: { deckSize: size },
    };
  },

  getCurrentPlayerId(state: LanhDiaState): string | null {
    if (state.finished) return null;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: LanhDiaState, playerId: string, move: LanhDiaMove) {
    if (state.finished || !state.currentTile) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    const valid = getValidTilePlacements(state.tiles, state.currentTile);
    const rot = ((move.rotation % 4) + 4) % 4;
    const match = valid.some((v) => v.x === move.x && v.y === move.y && v.rotation === rot);
    if (!match) return { valid: false, reason: 'Vị trí hoặc hướng xoay không khớp cạnh.' };

    if (move.placeMeeple !== 'none') {
      if ((state.meeplesLeft[playerId] ?? 0) <= 0) {
        return { valid: false, reason: 'Bạn đã hết dân làng.' };
      }
      const edges = rotateEdges(state.currentTile.edges, rot);
      if (move.placeMeeple === 'monastery' && !state.currentTile.monastery) {
        return { valid: false, reason: 'Thẻ này không có Tu viện.' };
      }
      if ((move.placeMeeple === 'city' || move.placeMeeple === 'road') && !edges.includes(move.placeMeeple)) {
        return { valid: false, reason: `Thẻ này không có ${move.placeMeeple === 'city' ? 'Thành trì' : 'Đường'}.` };
      }
      if (move.placeMeeple === 'city' || move.placeMeeple === 'road') {
        const tempTile: PlacedTile = {
          x: move.x,
          y: move.y,
          edges,
          monastery: state.currentTile.monastery,
          shield: state.currentTile.shield,
          ownerId: null,
          meepleFeature: null,
        };
        const comp = traceComponent([...state.tiles, tempTile], move.x, move.y, move.placeMeeple);
        if (comp.meepleTiles.length > 0) {
          return { valid: false, reason: 'Công trình nối liền đã có dân làng của người chơi khác!' };
        }
      }
    }
    return { valid: true };
  },

  applyMove(state: LanhDiaState, playerId: string, move: LanhDiaMove): LanhDiaState {
    const tile = state.currentTile!;
    const rot = ((move.rotation % 4) + 4) % 4;
    const edges = rotateEdges(tile.edges, rot);

    const nextTiles = state.tiles.map((t) => ({ ...t }));
    const placed: PlacedTile = {
      x: move.x,
      y: move.y,
      edges,
      monastery: tile.monastery,
      shield: tile.shield,
      ownerId: move.placeMeeple === 'none' ? null : playerId,
      meepleFeature: move.placeMeeple === 'none' ? null : move.placeMeeple,
    };
    nextTiles.push(placed);

    const scores = { ...state.scores };
    const meeplesLeft = { ...state.meeplesLeft };
    if (move.placeMeeple !== 'none') {
      meeplesLeft[playerId] = Math.max(0, (meeplesLeft[playerId] ?? 0) - 1);
    }

    const beforeScore = scores[playerId] ?? 0;

    // Check completed city/road components touching placed tile
    if (edges.includes('city')) {
      const comp = traceComponent(nextTiles, placed.x, placed.y, 'city');
      if (comp.closed && comp.meepleTiles.length > 0) {
        const pts = comp.tiles.length * 2 + comp.shields * 2;
        awardMeeples(comp.meepleTiles, pts, scores, meeplesLeft);
      }
    }
    if (edges.includes('road')) {
      const comp = traceComponent(nextTiles, placed.x, placed.y, 'road');
      if (comp.closed && comp.meepleTiles.length > 0) {
        awardMeeples(comp.meepleTiles, comp.tiles.length, scores, meeplesLeft);
      }
    }

    // Check monasteries (placed or neighbors) for 8 surrounding tiles
    const map = new Map(nextTiles.map((t) => [`${t.x},${t.y}`, t]));
    for (const t of nextTiles) {
      if (t.monastery && t.ownerId && t.meepleFeature === 'monastery') {
        let count = 0;
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            if (map.has(`${t.x + dx},${t.y + dy}`)) count++;
          }
        }
        if (count === 9) {
          scores[t.ownerId] = (scores[t.ownerId] ?? 0) + 9;
          meeplesLeft[t.ownerId] = (meeplesLeft[t.ownerId] ?? 0) + 1;
          t.ownerId = null;
          t.meepleFeature = null;
        }
      }
    }

    const nextDeck = [...state.deck];
    let nextTile: TileTemplate | null = nextDeck.pop() ?? null;
    while (nextTile && getValidTilePlacements(nextTiles, nextTile).length === 0) {
      nextTile = nextDeck.pop() ?? null;
    }

    const finished = nextTile === null;
    if (finished) {
      // End-game incomplete scoring
      for (const t of nextTiles) {
        if (!t.ownerId || !t.meepleFeature) continue;
        if (t.meepleFeature === 'monastery') {
          let count = 0;
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
              if (map.has(`${t.x + dx},${t.y + dy}`)) count++;
            }
          }
          scores[t.ownerId] = (scores[t.ownerId] ?? 0) + count;
          t.ownerId = null;
        } else if (t.meepleFeature === 'city') {
          const comp = traceComponent(nextTiles, t.x, t.y, 'city');
          const pts = comp.tiles.length + comp.shields;
          awardMeeples(comp.meepleTiles, pts, scores, meeplesLeft);
        } else if (t.meepleFeature === 'road') {
          const comp = traceComponent(nextTiles, t.x, t.y, 'road');
          awardMeeples(comp.meepleTiles, comp.tiles.length, scores, meeplesLeft);
        } else if (t.meepleFeature === 'field') {
          // Farmer scores 3 points per adjacent city tile
          let adjCities = 0;
          for (const [dx, dy] of NEIGHBORS) {
            const nb = map.get(`${t.x + dx},${t.y + dy}`);
            if (nb && nb.edges.includes('city')) adjCities++;
          }
          scores[t.ownerId] = (scores[t.ownerId] ?? 0) + adjCities * 3;
          t.ownerId = null;
        }
      }
    }

    const gained = (scores[playerId] ?? 0) - beforeScore;
    return {
      ...state,
      tiles: nextTiles,
      deck: nextDeck,
      currentTile: nextTile,
      scores,
      meeplesLeft,
      currentTurnIndex: finished ? state.currentTurnIndex : (state.currentTurnIndex + 1) % state.playerIds.length,
      finished,
      lastActionText: finished
        ? 'Hết thẻ — tổng kết công trình hoàn thành & dở dang!'
        : gained > 0
          ? `Đặt thẻ tại (${move.x}, ${move.y}) — hoàn thành công trình (+${gained} điểm)!`
          : `Đặt thẻ tại (${move.x}, ${move.y}).`,
    };
  },

  getResult(state: LanhDiaState) {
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

  computeBotMove(state: LanhDiaState, botId: string, level: BotLevel, rng: () => number): LanhDiaMove | null {
    if (!state.currentTile) return null;
    const valid = getValidTilePlacements(state.tiles, state.currentTile);
    if (valid.length === 0) return null;

    const pick = valid[Math.floor(rng() * valid.length)];
    const hasMeeple = (state.meeplesLeft[botId] ?? 0) > 0;
    const edges = rotateEdges(state.currentTile.edges, pick.rotation);
    let placeMeeple: LanhDiaMove['placeMeeple'] = 'none';
    if (hasMeeple && level !== 'easy') {
      const tryFeature = (feat: 'monastery' | 'city' | 'road') =>
        this.validateMove(state, botId, { ...pick, placeMeeple: feat }).valid;
      if (state.currentTile.monastery && tryFeature('monastery')) placeMeeple = 'monastery';
      else if (edges.includes('city') && tryFeature('city')) placeMeeple = 'city';
      else if (edges.includes('road') && rng() < 0.4 && tryFeature('road')) placeMeeple = 'road';
    }
    return { ...pick, placeMeeple };
  },
};

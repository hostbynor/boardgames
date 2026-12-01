import type { ActiveWindow, BotLevel, PlayerSlot } from '@boardgames/protocol';
import { createRng, shuffleWithRng } from '../../prng.js';
import { rollDice } from '../../primitives/diceBoard.js';
import type { GamePlugin } from '../../types.js';

export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';
export type DevCardType = 'knight' | 'vp' | 'road_building' | 'monopoly' | 'year_of_plenty';

export interface HexTile {
  id: number;
  resource: ResourceType | 'desert';
  numberToken: number;
  q: number;
  r: number;
}

export interface VertexNode {
  id: string;
  x: number;
  y: number;
  hexIds: number[];
  neighbors: string[];
  port?: ResourceType | 'any';
}

export interface EdgeLink {
  id: string;
  v1: string;
  v2: string;
}

export interface KhaiHoangConfig extends Record<string, unknown> {
  targetPoints: number;
}

export type KhaiHoangMove =
  | { type: 'roll' }
  | { type: 'build_road'; edgeId?: string }
  | { type: 'build_settlement'; vertexId?: string; hexId?: number }
  | { type: 'upgrade_city'; vertexId?: string; hexId?: number }
  | { type: 'buy_dev_card' }
  | { type: 'play_dev_card'; cardType: DevCardType; resource?: ResourceType; resource2?: ResourceType }
  | { type: 'bank_trade'; give: ResourceType; get: ResourceType }
  | { type: 'offer_trade'; toId: string; give: ResourceType; giveAmt: number; get: ResourceType; getAmt: number }
  | { type: 'respond_trade'; accept: boolean }
  | { type: 'move_robber'; hexId: number; stealFromId?: string }
  | { type: 'end_turn' };

export interface SettlementSpot {
  vertexId: string;
  hexId: number;
  ownerId: string;
  isCity: boolean;
}

export interface KhaiHoangState {
  playerIds: string[];
  hexes: HexTile[];
  vertices: VertexNode[];
  edges: EdgeLink[];
  settlements: SettlementSpot[];
  builtEdges: Record<string, string>; // edgeId -> ownerId
  roads: Record<string, number>;
  resources: Record<string, Record<ResourceType, number>>;
  devCards: Record<string, DevCardType[]>;
  devDeck: DevCardType[];
  knightsPlayed: Record<string, number>;
  robberHexId: number;
  tradeOffer: { windowId: string; fromId: string; toId: string; give: ResourceType; giveAmt: number; get: ResourceType; getAmt: number } | null;
  phase: 'roll' | 'robber' | 'build' | 'trade';
  lastDice: [number, number] | null;
  currentTurnIndex: number;
  turnCount: number;
  winnerId: string | null;
  lastActionText: string;
  seedStep: number;
  config: KhaiHoangConfig;
}

const HEX_COORDS: [number, number][] = [
  [0, -2], [1, -2], [2, -2],
  [-1, -1], [0, -1], [1, -1], [2, -1],
  [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0],
  [-2, 1], [-1, 1], [0, 1], [1, 1],
  [-2, 2], [-1, 2], [0, 2],
];

const RESOURCE_POOL: (ResourceType | 'desert')[] = [
  'wood', 'wood', 'wood', 'wood',
  'wheat', 'wheat', 'wheat', 'wheat',
  'sheep', 'sheep', 'sheep', 'sheep',
  'brick', 'brick', 'brick',
  'ore', 'ore', 'ore',
  'desert',
];

const NUMBER_TOKENS = [5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11];

function emptyRes(): Record<ResourceType, number> {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

function buildTopology(hexes: HexTile[]): { vertices: VertexNode[]; edges: EdgeLink[] } {
  const vMap = new Map<string, VertexNode>();
  const eMap = new Map<string, EdgeLink>();

  const keyFor = (x: number, y: number) => `${Math.round(x * 10)}_${Math.round(y * 10)}`;

  for (const hex of hexes) {
    const cx = 30 * (Math.sqrt(3) * hex.q + (Math.sqrt(3) / 2) * hex.r);
    const cy = 30 * (1.5 * hex.r);
    const cornerKeys: string[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = ((60 * i - 30) * Math.PI) / 180;
      const x = cx + 30 * Math.cos(ang);
      const y = cy + 30 * Math.sin(ang);
      const k = keyFor(x, y);
      cornerKeys.push(k);
      const existing = vMap.get(k);
      if (existing) {
        if (!existing.hexIds.includes(hex.id)) existing.hexIds.push(hex.id);
      } else {
        vMap.set(k, { id: k, x, y, hexIds: [hex.id], neighbors: [] });
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = cornerKeys[i];
      const b = cornerKeys[(i + 1) % 6];
      const edgeId = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!eMap.has(edgeId)) {
        eMap.set(edgeId, { id: edgeId, v1: a, v2: b });
      }
      const va = vMap.get(a)!;
      const vb = vMap.get(b)!;
      if (!va.neighbors.includes(b)) va.neighbors.push(b);
      if (!vb.neighbors.includes(a)) vb.neighbors.push(a);
    }
  }

  const vertices = Array.from(vMap.values());
  // Assign 9 coastal ports on boundary vertices (hexIds.length <= 2)
  const coastal = vertices.filter((v) => v.hexIds.length <= 2);
  const portTypes: (ResourceType | 'any')[] = ['any', 'wood', 'any', 'brick', 'any', 'sheep', 'any', 'wheat', 'ore'];
  portTypes.forEach((pt, idx) => {
    const target = coastal[(idx * 3) % coastal.length];
    if (target) target.port = pt;
  });

  return { vertices, edges: Array.from(eMap.values()) };
}

function tradeRatio(state: KhaiHoangState, playerId: string, res: ResourceType): number {
  let ratio = 4;
  for (const s of state.settlements) {
    if (s.ownerId !== playerId) continue;
    const v = state.vertices.find((vn) => vn.id === s.vertexId);
    if (v?.port === res) return 2;
    if (v?.port === 'any') ratio = Math.min(ratio, 3);
  }
  return ratio;
}

export function getPlayerPoints(state: KhaiHoangState, playerId: string): number {
  let pts = 0;
  for (const s of state.settlements) {
    if (s.ownerId === playerId) pts += s.isCity ? 2 : 1;
  }
  if ((state.roads[playerId] ?? 0) >= 5) {
    const maxRoads = Math.max(...Object.values(state.roads));
    if (state.roads[playerId] === maxRoads) pts += 2;
  }
  if ((state.knightsPlayed?.[playerId] ?? 0) >= 3) {
    const maxK = Math.max(...Object.values(state.knightsPlayed));
    if (state.knightsPlayed[playerId] === maxK) pts += 2;
  }
  pts += (state.devCards?.[playerId] ?? []).filter((c) => c === 'vp').length;
  return pts;
}

function canBuildSettlementAt(state: KhaiHoangState, vId: string, playerId: string): boolean {
  if (state.settlements.some((s) => s.vertexId === vId)) return false;
  const v = state.vertices.find((vn) => vn.id === vId);
  if (!v) return false;
  // Distance rule: no adjacent settlement
  if (v.neighbors.some((nb) => state.settlements.some((s) => s.vertexId === nb))) return false;
  // Must connect to own road
  return state.edges.some(
    (e) => state.builtEdges[e.id] === playerId && (e.v1 === vId || e.v2 === vId),
  );
}

export const khaiHoangPlugin: GamePlugin<KhaiHoangState, KhaiHoangMove, KhaiHoangConfig> = {
  id: 'khai-hoang',
  slug: 'khai-hoang',
  name: 'Khai Hoang (Catan)',
  shortDescription: 'Thu thập Gỗ, Gạch, Len, Lúa, Quặng để lập làng, xây thành phố, thẻ phát triển đạt 10 điểm.',
  category: 'board',
  primitiveGroup: 'dice-board',
  minPlayers: 3,
  maxPlayers: 4,
  supportsOfflineBot: true,
  supportsPassAndPlay: true,
  supportsSolo: false,
  hasHiddenInfo: false,
  turnTimeSeconds: 35,
  clockMode: 'phase-window',
  defaultConfig: { targetPoints: 10 },
  configSchema: [
    {
      key: 'targetPoints',
      label: 'Điểm chiến thắng',
      type: 'select',
      options: [
        { value: 8, label: '8 điểm (Nhanh)' },
        { value: 10, label: '10 điểm (Chuẩn)' },
      ],
    },
  ],

  createInitialState(players: PlayerSlot[], config: KhaiHoangConfig, seed: number): KhaiHoangState {
    const rng = createRng(seed);
    const shuffledRes = shuffleWithRng(RESOURCE_POOL, rng);
    const tokens = shuffleWithRng(NUMBER_TOKENS, rng);
    let tIdx = 0;

    const hexes: HexTile[] = HEX_COORDS.map(([q, r], id) => {
      const resource = shuffledRes[id];
      const numberToken = resource === 'desert' ? 7 : tokens[tIdx++];
      return { id, resource, numberToken, q, r };
    });

    const { vertices, edges } = buildTopology(hexes);
    const desertHex = hexes.find((h) => h.resource === 'desert') ?? hexes[9];

    const settlements: SettlementSpot[] = [];
    const builtEdges: Record<string, string> = {};
    const roads: Record<string, number> = {};
    const resources: Record<string, Record<ResourceType, number>> = {};
    const devCards: Record<string, DevCardType[]> = {};
    const knightsPlayed: Record<string, number> = {};

    // Snake setup across valid non-adjacent vertices
    const snakeOrder = [...players, ...[...players].reverse()];
    for (const p of players) {
      roads[p.id] = 0;
      resources[p.id] = emptyRes();
      devCards[p.id] = [];
      knightsPlayed[p.id] = 0;
    }

    const usedVertices = new Set<string>();
    const candidateVertices = shuffleWithRng(
      vertices.filter((v) => v.hexIds.length >= 2),
      rng,
    );

    snakeOrder.forEach((p, stepIdx) => {
      const pick = candidateVertices.find(
        (v) =>
          !usedVertices.has(v.id) &&
          !v.neighbors.some((nb) => usedVertices.has(nb)),
      );
      if (pick) {
        usedVertices.add(pick.id);
        settlements.push({
          vertexId: pick.id,
          hexId: pick.hexIds[0],
          ownerId: p.id,
          isCity: false,
        });
        const edge = edges.find((e) => (e.v1 === pick.id || e.v2 === pick.id) && !builtEdges[e.id]);
        if (edge) {
          builtEdges[edge.id] = p.id;
          roads[p.id] += 1;
        }
        // Second settlement grants starting resources
        if (stepIdx >= players.length) {
          for (const hId of pick.hexIds) {
            const hx = hexes[hId];
            if (hx && hx.resource !== 'desert') resources[p.id][hx.resource] += 1;
          }
        }
      }
    });

    const devDeck = shuffleWithRng<DevCardType>(
      [
        ...Array(14).fill('knight' as DevCardType),
        ...Array(5).fill('vp' as DevCardType),
        ...Array(2).fill('road_building' as DevCardType),
        ...Array(2).fill('monopoly' as DevCardType),
        ...Array(2).fill('year_of_plenty' as DevCardType),
      ],
      rng,
    );

    return {
      playerIds: players.map((p) => p.id),
      hexes,
      vertices,
      edges,
      settlements,
      builtEdges,
      roads,
      resources,
      devCards,
      devDeck,
      knightsPlayed,
      robberHexId: desertHex.id,
      tradeOffer: null,
      phase: 'roll',
      lastDice: null,
      currentTurnIndex: 0,
      turnCount: 0,
      winnerId: null,
      lastActionText: 'Tung xúc xắc để thu hoạch tài nguyên!',
      seedStep: seed + 1,
      config: { targetPoints: config.targetPoints || 10 },
    };
  },

  getActiveWindow(state: KhaiHoangState): ActiveWindow | null {
    if (state.winnerId) return null;
    if (state.phase === 'trade' && state.tradeOffer) {
      return {
        windowId: state.tradeOffer.windowId,
        kind: 'reaction-window',
        eligibleActorIds: [state.tradeOffer.toId],
        publicActiveActorIds: [state.tradeOffer.toId],
        durationMs: 15_000,
      };
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return null;
    return {
      windowId: `kh-${state.turnCount}-${state.phase}`,
      kind: 'turn',
      eligibleActorIds: [cur],
      publicActiveActorIds: [cur],
      durationMs: 35_000,
    };
  },

  getCurrentPlayerId(state: KhaiHoangState): string | null {
    if (state.winnerId) return null;
    if (state.phase === 'trade' && state.tradeOffer) return state.tradeOffer.toId;
    return state.playerIds[state.currentTurnIndex] ?? null;
  },

  validateMove(state: KhaiHoangState, playerId: string, move: KhaiHoangMove) {
    if (state.winnerId) return { valid: false, reason: 'Ván đấu đã kết thúc.' };
    if (state.phase === 'trade' && state.tradeOffer) {
      if (playerId !== state.tradeOffer.toId || move.type !== 'respond_trade') {
        return { valid: false, reason: 'Đang chờ phản hồi trao đổi.' };
      }
      return { valid: true };
    }
    if (state.playerIds[state.currentTurnIndex] !== playerId) return { valid: false, reason: 'Chưa tới lượt bạn.' };
    const r = state.resources[playerId];
    if (move.type === 'roll') return state.phase === 'roll' ? { valid: true } : { valid: false, reason: 'Bạn đã đổ xúc xắc rồi.' };
    if (move.type === 'move_robber') return state.phase === 'robber' ? { valid: true } : { valid: false, reason: 'Không ở bước dời tên cướp.' };
    if (state.phase !== 'build') return { valid: false, reason: 'Cần tung xúc xắc hoặc dời cướp trước.' };

    if (move.type === 'build_road') {
      return r.wood >= 1 && r.brick >= 1 ? { valid: true } : { valid: false, reason: 'Cần 1 Gỗ + 1 Gạch.' };
    }
    if (move.type === 'build_settlement') {
      if (r.wood < 1 || r.brick < 1 || r.sheep < 1 || r.wheat < 1) {
        return { valid: false, reason: 'Cần 1 Gỗ + 1 Gạch + 1 Len + 1 Lúa.' };
      }
      if (move.vertexId && !canBuildSettlementAt(state, move.vertexId, playerId)) {
        return { valid: false, reason: 'Vị trí xây làng không hợp lệ (cần nối đường và cách làng khác 2 cạnh).' };
      }
      return { valid: true };
    }
    if (move.type === 'upgrade_city') {
      const hasVillage = state.settlements.some(
        (s) => (move.vertexId ? s.vertexId === move.vertexId : s.hexId === move.hexId) && s.ownerId === playerId && !s.isCity,
      );
      if (!hasVillage) return { valid: false, reason: 'Cần có làng của bạn ở ô này.' };
      return r.wheat >= 2 && r.ore >= 3 ? { valid: true } : { valid: false, reason: 'Cần 2 Lúa + 3 Quặng.' };
    }
    if (move.type === 'buy_dev_card') {
      if (state.devDeck.length === 0) return { valid: false, reason: 'Hết thẻ phát triển.' };
      return r.sheep >= 1 && r.wheat >= 1 && r.ore >= 1 ? { valid: true } : { valid: false, reason: 'Cần 1 Len + 1 Lúa + 1 Quặng.' };
    }
    if (move.type === 'play_dev_card') {
      if (!(state.devCards[playerId] ?? []).includes(move.cardType) || move.cardType === 'vp') {
        return { valid: false, reason: 'Không có thẻ phát triển này để dùng.' };
      }
      return { valid: true };
    }
    if (move.type === 'bank_trade') {
      const ratio = tradeRatio(state, playerId, move.give);
      return r[move.give] >= ratio ? { valid: true } : { valid: false, reason: `Cần ${ratio} ${move.give} để đổi.` };
    }
    if (move.type === 'offer_trade') {
      return r[move.give] >= move.giveAmt ? { valid: true } : { valid: false, reason: 'Không đủ tài nguyên đề nghị.' };
    }
    return { valid: true };
  },

  applyMove(state: KhaiHoangState, playerId: string, move: KhaiHoangMove): KhaiHoangState {
    const rng = createRng(state.seedStep);
    const resources: Record<string, Record<ResourceType, number>> = {};
    for (const [id, r] of Object.entries(state.resources)) resources[id] = { ...r };
    const settlements = state.settlements.map((s) => ({ ...s }));
    const builtEdges = { ...state.builtEdges };
    const roads = { ...state.roads };
    const devCards: Record<string, DevCardType[]> = {};
    for (const [id, dc] of Object.entries(state.devCards)) devCards[id] = [...dc];
    const devDeck = [...state.devDeck];
    const knightsPlayed = { ...state.knightsPlayed };

    if (move.type === 'respond_trade' && state.tradeOffer) {
      const t = state.tradeOffer;
      if (move.accept && resources[t.fromId][t.give] >= t.giveAmt && resources[t.toId][t.get] >= t.getAmt) {
        resources[t.fromId][t.give] -= t.giveAmt;
        resources[t.toId][t.give] += t.giveAmt;
        resources[t.toId][t.get] -= t.getAmt;
        resources[t.fromId][t.get] += t.getAmt;
        return { ...state, resources, tradeOffer: null, phase: 'build', lastActionText: 'Trao đổi thành công!' };
      }
      return { ...state, tradeOffer: null, phase: 'build', lastActionText: 'Trao đổi bị từ chối.' };
    }

    if (move.type === 'offer_trade') {
      return {
        ...state,
        phase: 'trade',
        tradeOffer: {
          windowId: `kh-trade-${state.turnCount}`,
          fromId: playerId,
          toId: move.toId,
          give: move.give,
          giveAmt: move.giveAmt,
          get: move.get,
          getAmt: move.getAmt,
        },
        lastActionText: 'Đang gửi đề nghị trao đổi...',
      };
    }

    if (move.type === 'roll') {
      const [d1, d2] = rollDice(rng, 2, 6) as [number, number];
      const total = d1 + d2;
      if (total === 7) {
        let discardedAny = false;
        for (const id of state.playerIds) {
          const sum = Object.values(resources[id]).reduce((a, b) => a + b, 0);
          if (sum > 7) {
            let toDrop = Math.floor(sum / 2);
            const keys = Object.keys(resources[id]) as ResourceType[];
            while (toDrop > 0) {
              const nonZero = keys.filter((k) => resources[id][k] > 0);
              if (nonZero.length === 0) break;
              const pick = nonZero[Math.floor(rng() * nonZero.length)];
              resources[id][pick] -= 1;
              toDrop--;
              discardedAny = true;
            }
          }
        }
        return {
          ...state,
          resources,
          lastDice: [d1, d2],
          phase: 'robber',
          seedStep: state.seedStep + 1,
          lastActionText: `Ra số 7!${discardedAny ? ' Người giữ >7 lá bị bỏ một nửa.' : ''} Chọn ô dời Tên Cướp.`,
        };
      }
      for (const hex of state.hexes) {
        if (hex.numberToken === total && hex.id !== state.robberHexId && hex.resource !== 'desert') {
          for (const s of settlements) {
            const v = state.vertices.find((vn) => vn.id === s.vertexId);
            if (v ? v.hexIds.includes(hex.id) : s.hexId === hex.id) {
              resources[s.ownerId][hex.resource] += s.isCity ? 2 : 1;
            }
          }
        }
      }
      return {
        ...state,
        resources,
        lastDice: [d1, d2],
        phase: 'build',
        seedStep: state.seedStep + 1,
        lastActionText: `Đổ ${d1}+${d2} = ${total}. Thu hoạch tài nguyên!`,
      };
    }

    if (move.type === 'move_robber') {
      // Steal 1 random card from an adjacent owner
      const victims = Array.from(
        new Set(
          settlements
            .filter((s) => {
              const v = state.vertices.find((vn) => vn.id === s.vertexId);
              return s.ownerId !== playerId && (v ? v.hexIds.includes(move.hexId) : s.hexId === move.hexId);
            })
            .map((s) => s.ownerId),
        ),
      );
      const victimId = move.stealFromId && victims.includes(move.stealFromId) ? move.stealFromId : victims[0];
      let stealText = '';
      if (victimId) {
        const avail = (Object.keys(resources[victimId]) as ResourceType[]).filter((k) => resources[victimId][k] > 0);
        if (avail.length > 0) {
          const stolen = avail[Math.floor(rng() * avail.length)];
          resources[victimId][stolen] -= 1;
          resources[playerId][stolen] += 1;
          stealText = ` Cướp được 1 ${stolen}!`;
        }
      }
      return {
        ...state,
        resources,
        robberHexId: move.hexId,
        phase: 'build',
        seedStep: state.seedStep + 1,
        lastActionText: `Đã dời Tên Cướp tới ô #${move.hexId + 1}.${stealText}`,
      };
    }

    if (move.type === 'end_turn') {
      return {
        ...state,
        phase: 'roll',
        turnCount: state.turnCount + 1,
        currentTurnIndex: (state.currentTurnIndex + 1) % state.playerIds.length,
        lastActionText: 'Kết thúc lượt.',
      };
    }

    let text = '';
    if (move.type === 'build_road') {
      resources[playerId].wood -= 1;
      resources[playerId].brick -= 1;
      const edge =
        (move.edgeId && !builtEdges[move.edgeId] ? state.edges.find((e) => e.id === move.edgeId) : null) ??
        state.edges.find(
          (e) =>
            !builtEdges[e.id] &&
            (settlements.some((s) => s.ownerId === playerId && (s.vertexId === e.v1 || s.vertexId === e.v2)) ||
              state.edges.some(
                (oe) => builtEdges[oe.id] === playerId && (oe.v1 === e.v1 || oe.v2 === e.v1 || oe.v1 === e.v2 || oe.v2 === e.v2),
              )),
        );
      if (edge) builtEdges[edge.id] = playerId;
      roads[playerId] = (roads[playerId] ?? 0) + 1;
      text = `Xây thêm 1 con đường (tổng ${roads[playerId]}).`;
    } else if (move.type === 'build_settlement') {
      resources[playerId].wood -= 1;
      resources[playerId].brick -= 1;
      resources[playerId].sheep -= 1;
      resources[playerId].wheat -= 1;
      const v =
        (move.vertexId ? state.vertices.find((vn) => vn.id === move.vertexId) : null) ??
        state.vertices.find((vn) => canBuildSettlementAt(state, vn.id, playerId)) ??
        state.vertices.find((vn) => !settlements.some((s) => s.vertexId === vn.id));
      if (v) {
        settlements.push({ vertexId: v.id, hexId: move.hexId ?? v.hexIds[0], ownerId: playerId, isCity: false });
      }
      text = 'Lập Làng mới (+1 điểm)!';
    } else if (move.type === 'upgrade_city') {
      resources[playerId].wheat -= 2;
      resources[playerId].ore -= 3;
      const spot = settlements.find(
        (s) => (move.vertexId ? s.vertexId === move.vertexId : s.hexId === move.hexId) && s.ownerId === playerId && !s.isCity,
      );
      if (spot) spot.isCity = true;
      text = 'Nâng cấp Thành phố (+1 điểm)!';
    } else if (move.type === 'buy_dev_card') {
      resources[playerId].sheep -= 1;
      resources[playerId].wheat -= 1;
      resources[playerId].ore -= 1;
      const drawn = devDeck.pop();
      if (drawn) {
        devCards[playerId].push(drawn);
        text = `Mua thẻ phát triển: ${drawn.toUpperCase()}.`;
      }
    } else if (move.type === 'play_dev_card') {
      const idx = devCards[playerId].indexOf(move.cardType);
      if (idx >= 0) devCards[playerId].splice(idx, 1);
      if (move.cardType === 'knight') {
        knightsPlayed[playerId] = (knightsPlayed[playerId] ?? 0) + 1;
        return {
          ...state,
          devCards,
          knightsPlayed,
          phase: 'robber',
          lastActionText: 'Dùng Kỵ Sĩ — chọn ô để dời Tên Cướp!',
        };
      } else if (move.cardType === 'road_building') {
        roads[playerId] += 2;
        text = 'Xây dựng đường (+2 đường)!';
      } else if (move.cardType === 'year_of_plenty') {
        const r1 = move.resource ?? 'wood';
        const r2 = move.resource2 ?? 'wheat';
        resources[playerId][r1] += 1;
        resources[playerId][r2] += 1;
        text = `Mùa màng bội thu (+1 ${r1}, +1 ${r2})!`;
      } else if (move.cardType === 'monopoly') {
        const targetRes = move.resource ?? 'ore';
        let gained = 0;
        for (const id of state.playerIds) {
          if (id === playerId) continue;
          gained += resources[id][targetRes];
          resources[id][targetRes] = 0;
        }
        resources[playerId][targetRes] += gained;
        text = `Độc quyền ${targetRes}: thu về ${gained}!`;
      }
    } else if (move.type === 'bank_trade') {
      const ratio = tradeRatio(state, playerId, move.give);
      resources[playerId][move.give] -= ratio;
      resources[playerId][move.get] += 1;
      text = `Đổi ${ratio} ${move.give} lấy 1 ${move.get}.`;
    }

    const nextState: KhaiHoangState = {
      ...state,
      resources,
      settlements,
      builtEdges,
      roads,
      devCards,
      devDeck,
      knightsPlayed,
      lastActionText: text,
    };
    const pts = getPlayerPoints(nextState, playerId);
    const won = pts >= state.config.targetPoints;
    return {
      ...nextState,
      winnerId: won ? playerId : null,
      lastActionText: won ? `Đạt ${pts} điểm! Chiến thắng!` : text,
    };
  },

  onWindowTimeout(state: KhaiHoangState, _windowId: string, rng: () => number): KhaiHoangState {
    if (state.winnerId) return state;
    if (state.phase === 'trade' && state.tradeOffer) {
      return this.applyMove(state, state.tradeOffer.toId, { type: 'respond_trade', accept: false });
    }
    const cur = state.playerIds[state.currentTurnIndex];
    if (!cur) return state;
    if (state.phase === 'roll') return this.applyMove(state, cur, { type: 'roll' });
    if (state.phase === 'robber') {
      const other = state.hexes.filter((h) => h.id !== state.robberHexId);
      const pick = other[Math.floor(rng() * other.length)] ?? state.hexes[0];
      return this.applyMove(state, cur, { type: 'move_robber', hexId: pick.id });
    }
    return this.applyMove(state, cur, { type: 'end_turn' });
  },

  getResult(state: KhaiHoangState) {
    if (state.winnerId) {
      const scores: Record<string, number> = {};
      for (const id of state.playerIds) scores[id] = getPlayerPoints(state, id);
      return { finished: true, winnerIds: [state.winnerId], isDraw: false, scores, reason: 'Đạt mục tiêu điểm khai hoang' };
    }
    return { finished: false, winnerIds: [], isDraw: false };
  },

  computeBotMove(state: KhaiHoangState, botId: string, _level: BotLevel, rng: () => number): KhaiHoangMove | null {
    if (state.phase === 'trade' && state.tradeOffer?.toId === botId) {
      return { type: 'respond_trade', accept: state.tradeOffer.getAmt <= state.tradeOffer.giveAmt };
    }
    if (state.phase === 'roll') return { type: 'roll' };
    if (state.phase === 'robber') {
      const other = state.hexes.filter((h) => h.id !== state.robberHexId);
      const pick = other[Math.floor(rng() * other.length)];
      return { type: 'move_robber', hexId: pick.id };
    }

    const r = state.resources[botId];
    const myVillage = state.settlements.find((s) => s.ownerId === botId && !s.isCity);
    if (myVillage && r.wheat >= 2 && r.ore >= 3) {
      return { type: 'upgrade_city', vertexId: myVillage.vertexId, hexId: myVillage.hexId };
    }
    const validV = state.vertices.find((v) => canBuildSettlementAt(state, v.id, botId));
    if (validV && r.wood >= 1 && r.brick >= 1 && r.sheep >= 1 && r.wheat >= 1) {
      return { type: 'build_settlement', vertexId: validV.id, hexId: validV.hexIds[0] };
    }
    if (r.sheep >= 1 && r.wheat >= 1 && r.ore >= 1 && state.devDeck.length > 0 && rng() < 0.4) {
      return { type: 'buy_dev_card' };
    }
    if (r.wood >= 1 && r.brick >= 1 && rng() < 0.65) {
      return { type: 'build_road' };
    }
    return { type: 'end_turn' };
  },
};

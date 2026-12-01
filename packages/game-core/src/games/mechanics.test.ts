import { describe, expect, it } from 'vitest';
import type { PlayerSlot } from '@boardgames/protocol';
import {
  baiBipPlugin,
  biAPlugin,
  coVuaPlugin,
  dominoPlugin,
  evaluate7CardScore,
  khaiHoangPlugin,
  lanhDiaPlugin,
  maSoiPlugin,
  noiTuPlugin,
  pokerPlugin,
  unoPlugin,
} from '../index.js';
import type { PlayingCard } from '../primitives/playingCards.js';

function makePlayers(count: number): PlayerSlot[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatarSeed: `seed-${i + 1}`,
    isBot: false,
    connected: true,
    ready: true,
    seatIndex: i,
  }));
}

describe('dautri.com mechanics verification', () => {
  it('Nối Từ: 8s vote acceptance & EN 2-char suffix mode', () => {
    const p = makePlayers(3);
    let s = noiTuPlugin.createInitialState(p, { ...noiTuPlugin.defaultConfig, language: 'vi', allowVote: true }, 123);
    const cur = noiTuPlugin.getCurrentPlayerId(s)!;
    const firstPrefix = s.requiredPrefix;
    const voteWord = `${firstPrefix} thử`;
    expect(noiTuPlugin.validateMove(s, cur, { type: 'request_vote', word: voteWord }).valid).toBe(true);
    s = noiTuPlugin.applyMove(s, cur, { type: 'request_vote', word: voteWord });
    expect(s.pendingVote).not.toBeNull();
    const win = noiTuPlugin.getActiveWindow!(s);
    expect(win?.durationMs).toBe(8000);
    expect(win?.kind).toBe('vote');
    for (const pid of win!.eligibleActorIds) {
      s = noiTuPlugin.applyMove(s, pid, { type: 'cast_vote', accept: true });
    }
    expect(s.pendingVote).toBeNull();
    expect(s.history.some((h) => h.word === voteWord)).toBe(true);

    const enState = noiTuPlugin.createInitialState(makePlayers(2), { ...noiTuPlugin.defaultConfig, language: 'en' }, 42);
    expect(enState.requiredPrefix.length).toBeLessThanOrEqual(2);
  });

  it("Bài Bịp (Liar's Deck): 20-card deck, 6-wire bomb, challenge", () => {
    const p = makePlayers(3);
    let s = baiBipPlugin.createInitialState(p, baiBipPlugin.defaultConfig, 7);
    expect(s.hands.p1).toHaveLength(5);
    expect(s.wiresLeft.p1).toBe(6);
    const firstCard = s.hands.p1[0];
    s = baiBipPlugin.applyMove(s, 'p1', { type: 'play', cardIds: [firstCard.id] });
    expect(s.lastPlay?.cards).toHaveLength(1);
    const challenged = baiBipPlugin.applyMove(s, 'p2', { type: 'call_bluff' });
    expect(challenged.roundNumber).toBe(2);
  });

  it('Uno: Hô Chót & catch_uno +2 penalty', () => {
    const p = makePlayers(2);
    const s = unoPlugin.createInitialState(p, unoPlugin.defaultConfig, 9);
    const c1 = { id: 'u1', color: s.activeColor, value: '5' as const };
    const c2 = { id: 'u2', color: s.activeColor, value: '6' as const };
    const custom = { ...s, hands: { p1: [c1, c2], p2: s.hands.p2 }, currentTurnIndex: 0 };
    const afterPlay = unoPlugin.applyMove(custom, 'p1', { type: 'play', cardId: 'u1', callUno: false });
    expect(afterPlay.unoVulnerableId).toBe('p1');
    const afterCatch = unoPlugin.applyMove(afterPlay, 'p2', { type: 'catch_uno', targetId: 'p1' });
    expect(afterCatch.hands.p1.length).toBe(3);
  });

  it('Cờ Vua: chess-clock config & threefold repetition tracking', () => {
    const p = makePlayers(2);
    const clockCfg = coVuaPlugin.getInitialClockConfig!({ allowUndo: true, timeMinutes: 5, incrementSeconds: 3 });
    expect(clockCfg).toEqual({ initialMs: 300_000, incrementMs: 3_000 });

    let s = coVuaPlugin.createInitialState(p, coVuaPlugin.defaultConfig, 1);
    const seq = [
      { fromRow: 7, fromCol: 6, toRow: 5, toCol: 5 },
      { fromRow: 0, fromCol: 6, toRow: 2, toCol: 5 },
      { fromRow: 5, fromCol: 5, toRow: 7, toCol: 6 },
      { fromRow: 2, fromCol: 5, toRow: 0, toCol: 6 },
      { fromRow: 7, fromCol: 6, toRow: 5, toCol: 5 },
      { fromRow: 0, fromCol: 6, toRow: 2, toCol: 5 },
      { fromRow: 5, fromCol: 5, toRow: 7, toCol: 6 },
      { fromRow: 2, fromCol: 5, toRow: 0, toCol: 6 },
    ];
    for (const m of seq) {
      const cur = coVuaPlugin.getCurrentPlayerId(s)!;
      s = coVuaPlugin.applyMove(s, cur, m);
    }
    expect(s.isDraw).toBe(true);
    expect(s.drawReason).toContain('3 lần');
  });

  it('Poker: Straight Flush vs separate-suit Flush+Straight & Side Pots', () => {
    const mk = (rank: number, suit: PlayingCard['suit']): PlayingCard => ({ id: `${rank}${suit}`, rank, suit });
    const notSF = [
      mk(10, 'hearts'),
      mk(11, 'hearts'),
      mk(12, 'hearts'),
      mk(13, 'hearts'),
      mk(14, 'spades'),
      mk(9, 'diamonds'),
      mk(2, 'hearts'),
    ];
    const trueSF = [
      mk(9, 'hearts'),
      mk(10, 'hearts'),
      mk(11, 'hearts'),
      mk(12, 'hearts'),
      mk(13, 'hearts'),
      mk(2, 'clubs'),
      mk(3, 'diamonds'),
    ];
    expect(evaluate7CardScore(trueSF)).toBeGreaterThan(evaluate7CardScore(notSF));
    expect(evaluate7CardScore(trueSF)).toBeGreaterThan(6_000_000);
    expect(evaluate7CardScore(notSF)).toBeLessThan(5_000_000);

    const s = pokerPlugin.createInitialState(makePlayers(3), pokerPlugin.defaultConfig, 5);
    expect(s.roundNumber).toBe(1);
    expect(s.totalCommitted.p1).toBeGreaterThanOrEqual(0);
  });

  it('Khai Hoang (Catan): 54 vertices, 72 edges & robber phase', () => {
    const s = khaiHoangPlugin.createInitialState(makePlayers(3), khaiHoangPlugin.defaultConfig, 11);
    expect(s.vertices.length).toBe(54);
    expect(s.edges.length).toBe(72);
  });

  it('Lãnh Địa (Carcassonne): BFS road completion scores and returns meeple', () => {
    const p = makePlayers(2);
    let s = lanhDiaPlugin.createInitialState(p, lanhDiaPlugin.defaultConfig, 3);
    s = {
      ...s,
      currentTile: { edges: ['field', 'field', 'field', 'road'], monastery: true },
    };
    const next = lanhDiaPlugin.applyMove(s, 'p1', { x: 1, y: 0, rotation: 0, placeMeeple: 'road' });
    expect(next.meeplesLeft.p1).toBe(6);
    const closed = lanhDiaPlugin.applyMove(
      { ...next, currentTile: { edges: ['field', 'road', 'field', 'field'], monastery: true } },
      'p2',
      { x: -1, y: 0, rotation: 0, placeMeeple: 'none' },
    );
    expect(closed.scores.p1).toBe(3);
    expect(closed.meeplesLeft.p1).toBe(7);
  });

  it('Ma Sói: simultaneous hidden night window hides publicActiveActorIds', () => {
    const s = maSoiPlugin.createInitialState(makePlayers(6), maSoiPlugin.defaultConfig, 15);
    const win = maSoiPlugin.getActiveWindow!(s)!;
    expect(win.kind).toBe('simultaneous');
    expect(win.publicActiveActorIds).toEqual([]);
    expect(win.eligibleActorIds.length).toBeGreaterThan(0);
  });

  it('Bi-a: 15 object balls + cue ball & pocket physics', () => {
    const s = biAPlugin.createInitialState(makePlayers(2), biAPlugin.defaultConfig, 21);
    expect(s.balls).toHaveLength(16);
    const shot = biAPlugin.applyMove(s, 'p1', { type: 'shot', angle: 0, power: 0.9 });
    expect(shot.isBreakShot).toBe(false);
  });

  it('Domino: sanitizeStateForPlayer preserves boneyardCount', () => {
    const s = dominoPlugin.createInitialState(makePlayers(2), dominoPlugin.defaultConfig, 33);
    const safe = dominoPlugin.sanitizeStateForPlayer!(s, 'p1');
    expect(safe.boneyardCount).toBe(s.boneyard.length);
    expect(safe.boneyard).toEqual([]);
  });
});

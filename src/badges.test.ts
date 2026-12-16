import { describe, expect, it } from 'vitest';
import { BADGES, NO_STATS, addGame, closestBadges, newlyEarned, nextStreakTarget, runOfDays } from './badges';
import { type Board, DAILY_LENGTHS, type Result } from './game';

const b = (word: string, solved: boolean, guesses = 3, extra: Partial<Board> = {}): Board => ({ word, solved, guesses, ...extra });
const race = (boards: Board[], extra: Partial<Result> = {}): Result => ({ kind: 'race', seed: 's', minutes: 3, boards, powers: [], ...extra });
const ctx = { otherDailyDone: false, raceHistory: {} };
const progress = (stats = NO_STATS, solved = 0, best = {}, bestStreak = 0) => ({ stats, solved, best, bestStreak });

describe('addGame', () => {
  it('counts skill moments from the boards', () => {
    const s = addGame(NO_STATS, {
      ...ctx,
      result: race([b('crane', true, 1, { ms: 8000, at: 8000 }), b('moist', true, 7, { ms: 40000, at: 48000 }), b('fuzzy', false, 6)]),
    });
    expect(s.holeInOnes).toBe(1);
    expect(s.clutches).toBe(1); // 7 guesses on a five-letter word means Extra was used
    expect(s.fastest).toBe(8000);
    expect(s.quickStart).toBe(1);
    expect(s.longest).toBe(5);
    expect(s.dist.slice(1, 8)).toEqual([1, 0, 0, 0, 0, 0, 1]);
  });

  it('only counts timed solves as fast', () => {
    const tower = { kind: 'tower' as const, seed: 't', minutes: null, daily: 3, powers: [], boards: [b('cat', true, 1, { ms: 2000 })] };
    expect(addGame(NO_STATS, { ...ctx, result: tower }).fastest).toBe(0);
  });

  it('scores a daily tower climbed to the top, flawless or not', () => {
    const boards = DAILY_LENGTHS.map((n) => b('x'.repeat(n), true));
    const flawless = addGame(NO_STATS, { ...ctx, result: { kind: 'tower', seed: 't', minutes: null, daily: 3, powers: [], boards } });
    expect([flawless.topOuts, flawless.flawless, flawless.longest]).toEqual([1, 1, 9]);
    const helped = addGame(NO_STATS, { ...ctx, result: { kind: 'tower', seed: 't', minutes: null, daily: 3, powers: ['letter'], boards } });
    expect([helped.topOuts, helped.flawless]).toEqual([1, 0]);
  });

  it('counts a head-to-head win only when you beat the score', () => {
    const result = race([b('crane', true, 3), b('moist', true, 3)]);
    expect(addGame(NO_STATS, { ...ctx, result, challenge: { solved: 1, guesses: 2 } }).wins).toBe(1);
    expect(addGame(NO_STATS, { ...ctx, result, challenge: { solved: 2, guesses: 6 } }).wins).toBe(0);
    expect(addGame(NO_STATS, { ...ctx, result, challenge: { solved: 2, guesses: 7 } }).wins).toBe(1);
  });

  it('counts a daily double and a daily race streak', () => {
    const s = addGame(NO_STATS, { result: race([], { daily: 5 }), otherDailyDone: true, raceHistory: { 3: 4, 4: 2, 5: 6 } });
    expect(s.doubles).toBe(1);
    expect(s.raceStreak).toBe(3);
  });
});

describe('badges', () => {
  it('have unique ids and sensible targets', () => {
    expect(new Set(BADGES.map((x) => x.id)).size).toBe(BADGES.length);
    for (const x of BADGES) expect(x.target).toBeGreaterThan(0);
  });

  it('unlock once their number reaches the target, and only once', () => {
    const p = progress({ ...NO_STATS, wins: 10 }, 120);
    const ids = newlyEarned(p, {}).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['first-win', 'wins-10', 'first-floor', 'words-100']));
    expect(ids).not.toContain('wins-25');
    expect(newlyEarned(p, { 'first-win': 1, 'wins-10': 1, 'first-floor': 1, 'words-100': 1 })).toEqual([]);
  });

  it('read best timed scores and streaks', () => {
    const ids = newlyEarned(progress(NO_STATS, 0, { 'race-3': { solved: 8, guesses: 30 } }, 7), {}).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['fast-lane', 'streak-3', 'streak-7']));
    expect(ids).not.toContain('sky-high');
  });

  it('count anytime tops and tower challenge wins', () => {
    const boards = DAILY_LENGTHS.map((n) => b('x'.repeat(n), true));
    const anytime = { kind: 'tower' as const, seed: 't', minutes: null, powers: [], boards };
    const s = addGame(NO_STATS, { ...ctx, result: anytime, challenge: { solved: 5, guesses: 20 } });
    expect([s.anytimeTops, s.towerWins, s.topOuts]).toEqual([1, 1, 0]);
    const ids = newlyEarned(progress(s), {}).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['sky-high', 'level-two']));
  });
});

describe('closest badges', () => {
  it('picks the locked badge nearest to done, skipping untouched and earned ones', () => {
    const p = progress({ ...NO_STATS, wins: 9 }, 60, { 'race-3': { solved: 4, guesses: 20 } });
    expect(closestBadges(p, { 'first-win': 1, 'first-floor': 1 }, 2).map((x) => x.id)).toEqual(['wins-10', 'words-100']);
    expect(closestBadges(progress(), {})).toEqual([]);
  });
});

describe('streak targets', () => {
  it('names the next milestone and the day it lands on', () => {
    expect(nextStreakTarget(0, 20, false)).toEqual({ target: 3, day: 22 });
    expect(nextStreakTarget(4, 20, true)).toEqual({ target: 7, day: 23 });
    expect(nextStreakTarget(4, 20, false)).toEqual({ target: 7, day: 22 });
    expect(nextStreakTarget(30, 20, true).target).toBe(50);
  });

  it('finds the longest run of days', () => {
    expect(runOfDays({ 1: 0, 2: 0, 4: 0, 5: 0, 6: 0 })).toBe(3);
    expect(runOfDays({})).toBe(0);
  });
});

describe('Tower City badges', () => {
  it('count stars, levels cleared and the best hot streak', () => {
    const p = { ...progress(), city: { stars: 52, cleared: 26, bosses: 1, hotBest: 5 } };
    const ids = newlyEarned(p, {}).map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['city-stars', 'hot-5', 'city-boss']));
    expect(ids).not.toContain('city-100');
    expect(newlyEarned(progress(), {}).map((x) => x.id)).not.toContain('hot-5');
  });
});

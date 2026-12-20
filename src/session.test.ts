import { describe, expect, it } from 'vitest';
import { NO_BOOST, type Result, streakOf } from './game';
import { load, type AnytimeTower } from './store';
import { arrive, nextTower, replayLabel } from './session';
import { settleGame } from './settlement';
import { LEVEL_COUNT } from './campaign';

const win = { top: true, floors: 7, powers: 0 };
const boards = ['sun', 'moon', 'stars', 'comets', 'planets', 'asteroid', 'satellite'].map(word => ({ word, solved: true, guesses: 3 }));
const daily: Result = { kind: 'tower', daily: 5, seed: 'tower5', boards, powers: [], minutes: null };
const held: AnytimeTower = {
  seed: 'sam123', boards: boards.slice(0, 3), guesses: ['planet'], powers: [], boost: NO_BOOST,
  challenge: { name: 'Sam', solved: 5, guesses: 15, kind: 'tower', minutes: null, seed: 'sam123' },
};
const previous = { ...load(), lastSeen: 3, history: { 2: win, 3: win }, shields: 1 };

describe('coming back to a tower', () => {
  it('resumes the exact friend challenge after a Daily and preserves guesses', () => {
    const { updated } = settleGame({ ...previous, anytimeTower: held }, daily, null, 5, 0);
    expect(updated.anytimeTower).toEqual(held);
    expect(replayLabel(daily, updated.anytimeTower, false, 3)).toBe('Resume floor 4');
    expect(nextTower(updated.anytimeTower, () => { throw Error('must not reroll'); }))
      .toEqual({ resumed: true, seed: held.seed, challenge: held.challenge });
  });

  it('starts fresh only without a held game', () => {
    expect(nextTower(null, () => 'fresh1')).toEqual({ resumed: false, seed: 'fresh1', challenge: null });
    expect(replayLabel({ ...daily, daily: undefined, past: 2 }, held, true, 3)).toBe('Past towers');
    expect(replayLabel({ ...daily, kind: 'race' }, held, false, 5)).toBe('5-min race');
  });

  it('uses a shield once, even with repeated foreground events', () => {
    const resumed = arrive(previous, 5);
    expect(arrive(resumed, 5)).toBe(resumed);
    expect(resumed.shields).toBe(0);
    expect(resumed.history[4].shielded).toBe(true);
    expect(streakOf(settleGame(resumed, daily, null, 5, 0).updated.history, 5)).toBe(3);
    expect(previous.shields).toBe(1);
  });

  it('settles a fall across midnight against the starting day, without a second charge', () => {
    const { updated } = settleGame(previous, { ...daily, daily: 4, boards: [] }, null, 5, 0);
    expect(updated.history[4].shielded).toBe(true);
    expect(arrive(updated, 5).shields).toBe(0);
    expect(streakOf(updated.history, 5)).toBe(2);
  });

  it('leaves a gap alone when it is too long to shield', () => {
    const resumed = arrive(previous, 7);
    expect(resumed.shields).toBe(1);
    expect(resumed.welcomeGift).toBeGreaterThan(0);
    expect(arrive(resumed, 7)).toBe(resumed);
  });

  it('ends Tower City with Sky Climb and still allows a retry after a fall', () => {
    const final = { ...daily, daily: undefined, level: LEVEL_COUNT };
    expect(replayLabel(final, null, false, 3)).toBe('Sky Climb');
    expect(replayLabel({ ...final, boards: [] }, null, false, 3)).toBe('Try again');
  });
});

describe('finishing a game', () => {
  it('awards matching summary totals and leaves the previous save intact', () => {
    const before = arrive(previous, 5);
    const untouched = structuredClone(before);
    const { updated, summary } = settleGame(before, daily, null, 5, 0);
    expect(before).toEqual(untouched);
    expect(updated.games).toBe(before.games + 1);
    expect(updated.coins - before.coins).toBe(summary.coins.total);
    expect(updated.xp - before.xp).toBe(summary.xp.total);
    expect(summary.streakPrize?.days).toBe(3);
    expect(updated.dailyTower?.done).toBe(true);
    expect(updated.solved).toBe(7);
  });

  it('keeps the highest star rating and refunds only spent lives', () => {
    const before = { ...load(), city: { stars: { 1: 3 }, lives: 3, nextAt: 999, stake: 2 } };
    const result = { ...daily, daily: undefined, boards: boards.slice(0, 3), level: 1, stars: 1, floors: [3,4,5] };
    const { updated } = settleGame(before, result, null, 5, 10);
    expect(updated.city).toMatchObject({ stars: {1: 3}, lives: 4, streak: 3 });
    expect(settleGame(before, result, null, 5, 10, true).updated.city.lives).toBe(3);
  });

  it('keeps past towers separate from the streak and Anytime save', () => {
    const { updated } = settleGame({ ...previous, anytimeTower: held }, { ...daily, daily: undefined, past: 1 }, null, 5, 10);
    expect(updated.past[1].top).toBe(true);
    expect(updated.history).toEqual(previous.history);
    expect(updated.anytimeTower).toEqual(held);
  });

  it('records the right best for a race or a Sky Climb', () => {
    const race = { ...daily, daily: undefined, kind: 'race' as const, minutes: 3 as const };
    const { updated } = settleGame(load(), race, null, 5, 10);
    const sky = { ...daily, daily: undefined, endless: true };
    const { updated: after } = settleGame(updated, sky, null, 5, 10);
    expect(after.best.climb.solved).toBe(7);
    expect(after.best['race-3'].solved).toBe(7);
  });
});

import { describe, expect, it } from 'vitest';
import {
  LEVEL_COUNT,
  LIFE_REFILL_MS,
  MAX_LIVES,
  addLife,
  headStart,
  hotTier,
  levelCoins,
  levelFor,
  livesNow,
  settleStreak,
  spendLife,
  stakeStreak,
  starsFor,
  toNextTier,
  UNLIMITED_MS,
  unlimitedAfterBuy,
  unlimitedLives,
  STAR_CHEST,
  HEAD_START_SWEEP,
  sweepFor,
  starChest,
  starChestPrize,
} from './campaign';
import { ANSWERS } from './words/answers';

const b = (word: string, guesses: number, solved = true) => ({ word, solved, guesses });

describe('levels', () => {
  it('start small and grow to seven floors, never past 9 letters', () => {
    expect(levelFor(1).lengths).toEqual([3, 4, 5]);
    expect(levelFor(11).lengths.length).toBe(4);
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const l = levelFor(n);
      expect(l.lengths.length).toBeGreaterThanOrEqual(3);
      expect(l.lengths.length).toBeLessThanOrEqual(7);
      for (const len of l.lengths) {
        expect(len).toBeGreaterThanOrEqual(3);
        expect(len).toBeLessThanOrEqual(9);
        expect(ANSWERS[len].length).toBeGreaterThan(100);
      }
    }
  });

  it('end each district with a boss (the first one gentler) and add twists from level 10', () => {
    expect(levelFor(25).lengths).toEqual([3, 4, 5, 6, 7, 8]);
    expect(levelFor(50).lengths).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(levelFor(50).twist).toBe('none');
    expect(levelFor(3).twist).toBe('none');
    expect(['tight', 'pure', 'hard']).toContain(levelFor(10).twist);
    expect(levelFor(5).twist).toBe('none'); // too early for twists
  });
});

describe('difficulty curve', () => {
  it('has short breathers with no twist every fifth level after 40', () => {
    for (const n of [43, 48, 103, 248, 498]) {
      const l = levelFor(n);
      expect(l.lengths.length).toBeLessThanOrEqual(4);
      expect(Math.max(...l.lengths)).toBeLessThanOrEqual(7);
      expect(l.twist).toBe('none');
    }
  });

  it('keeps words to 8 letters until level 75, and reaches 8+ late on', () => {
    for (let n = 41; n <= 75; n++) expect(Math.max(...levelFor(n).lengths)).toBeLessThanOrEqual(n === 50 || n === 75 ? 9 : 8);
    for (let n = 151; n <= 500; n++) {
      const l = levelFor(n);
      if (n % 5 !== 3 && n % 25 !== 0) expect(Math.max(...l.lengths)).toBeGreaterThanOrEqual(8);
      expect(Math.min(...l.lengths)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('stars and coins', () => {
  it('score guesses per floor, minus a star for power-ups', () => {
    expect(starsFor([b('cat', 2), b('word', 3), b('crane', 4)], 0)).toBe(3);
    expect(starsFor([b('cat', 4), b('word', 5), b('crane', 4)], 0)).toBe(2);
    expect(starsFor([b('cat', 6), b('word', 6), b('crane', 5)], 0)).toBe(1);
    expect(starsFor([b('cat', 2), b('word', 3), b('crane', 4)], 1)).toBe(2);
    expect(starsFor([b('cat', 6), b('word', 6), b('crane', 5)], 2)).toBe(1);
    expect(starsFor([b('cat', 2), { ...b('dog', 6, false), forgiven: true }, b('word', 3), b('crane', 4)], 0)).toBe(2);
  });

  it('pay a first-clear bonus and only for new stars', () => {
    expect(levelCoins(3, 2, 0)).toBe(40);
    expect(levelCoins(3, 3, 2)).toBe(10);
    expect(levelCoins(3, 2, 3)).toBe(0);
    expect(levelCoins(25, 1, 0)).toBe(130); // boss bonus
  });
});

describe('lives', () => {
  const t0 = 1_000_000;
  it('refill one every 20 minutes up to the cap', () => {
    const s = spendLife({ lives: MAX_LIVES, nextAt: 0 }, t0)!;
    expect(s).toEqual({ lives: 4, nextAt: t0 + LIFE_REFILL_MS });
    expect(livesNow(s, t0 + LIFE_REFILL_MS - 1).lives).toBe(4);
    expect(livesNow(s, t0 + LIFE_REFILL_MS)).toEqual({ lives: 5, nextAt: 0 });
    const empty = { lives: 0, nextAt: t0 + 1000 };
    expect(spendLife(empty, t0)).toBeNull();
    expect(livesNow(empty, t0 + 1000 + 2 * LIFE_REFILL_MS).lives).toBe(3);
  });

  it('give lives back without going over the cap', () => {
    expect(addLife({ lives: 4, nextAt: t0 + 5 }, t0)).toEqual({ lives: 5, nextAt: 0 });
    expect(addLife({ lives: 1, nextAt: t0 + 5 }, t0, 2)).toEqual({ lives: 3, nextAt: t0 + 5 });
  });
});

describe('hot streak', () => {
  it('climbs through three tiers of head start', () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(hotTier)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect([0, 1, 2, 3, 5, 9].map(headStart)).toEqual([0, 2, 2, 3, 4, 4]);
    expect([0, 1, 2, 4, 5, 9].map(toNextTier)).toEqual([1, 2, 1, 1, 0, 0]);
  });

  it('is held at stake while a level is played', () => {
    const playing = stakeStreak(4);
    expect(playing).toEqual({ streak: 0, stake: 4 });
    expect(settleStreak(playing.stake, true)).toEqual({ streak: 5, stake: 0 });
    expect(settleStreak(playing.stake, false)).toEqual({ streak: 0, stake: 0 });
  });
});

describe('unlimited lives', () => {
  it('run for an hour, and stack when bought again', () => {
    const now = 1_000_000;
    const until = unlimitedAfterBuy(undefined, now);
    expect(until).toBe(now + UNLIMITED_MS);
    expect(unlimitedLives({ unlimitedUntil: until }, now + UNLIMITED_MS - 1)).toBe(true);
    expect(unlimitedLives({ unlimitedUntil: until }, now + UNLIMITED_MS)).toBe(false);
    expect(unlimitedAfterBuy(until, now + 60_000)).toBe(now + 2 * UNLIMITED_MS);
    expect(unlimitedAfterBuy(until - 5, until + 10)).toBe(until + 10 + UNLIMITED_MS);
    expect(unlimitedLives({}, now)).toBe(false);
  });
});

describe('star chest', () => {
  it('fills every STAR_CHEST stars and waits until opened', () => {
    expect(starChest(0, 0)).toEqual({ stars: 0, ready: 0 });
    expect(starChest(STAR_CHEST - 1, 0)).toEqual({ stars: STAR_CHEST - 1, ready: 0 });
    expect(starChest(STAR_CHEST, 0)).toEqual({ stars: STAR_CHEST, ready: 1 });
    expect(starChest(STAR_CHEST + 3, 1)).toEqual({ stars: 3, ready: 0 });
    // Two full chests waiting (an old save): open one, the next is still full.
    expect(starChest(2 * STAR_CHEST + 5, 0)).toEqual({ stars: STAR_CHEST, ready: 2 });
    expect(starChest(2 * STAR_CHEST + 5, 1)).toEqual({ stars: STAR_CHEST, ready: 1 });
    expect(starChest(2 * STAR_CHEST + 5, 2)).toEqual({ stars: 5, ready: 0 });
  });

  it('always pays coins, and unlimited lives every other chest', () => {
    for (let k = 0; k < 8; k++) {
      const p = starChestPrize(k);
      expect(p.coins).toBeGreaterThanOrEqual(100);
      expect(p.unlimitedMin).toBe(k % 2 ? 30 : 0);
    }
  });
});

describe('head start', () => {
  it('adds its sweep to the hot streak', () => {
    expect(sweepFor(0, false)).toBe(0);
    expect(sweepFor(0, true)).toBe(HEAD_START_SWEEP);
    expect(sweepFor(5, false)).toBe(headStart(5));
    expect(sweepFor(5, true)).toBe(headStart(5) + HEAD_START_SWEEP);
  });
});

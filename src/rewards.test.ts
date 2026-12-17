import { describe, expect, it } from 'vitest';
import { DAILY_LENGTHS, type Result } from './game';
import { openMystery, bonusFloorFor, coinsForBoard, coinsForGame, withExtras, comboFor, nearMiss, nextComboAt, rollChest, spinBonusFor, spinWheel, streakSaveOffer, STREAK_AD_GAP_DAYS, WHEEL } from './rewards';

const b = (word: string, solved: boolean, extra: object = {}) => ({ word, solved, guesses: 3, ...extra });
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('combo', () => {
  it('climbs with the run of solves', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 12].map(comboFor)).toEqual([1, 1, 1.5, 1.5, 2, 2, 3, 3, 4, 4]);
    expect([0, 2, 5, 8].map(nextComboAt)).toEqual([2, 4, 6, null]);
  });
});

describe('coins', () => {
  it('pay a coin a letter, times the combo', () => {
    expect(coinsForBoard(b('crane', true))).toBe(5);
    expect(coinsForBoard(b('crane', true, { combo: 3 }))).toBe(15);
    expect(coinsForBoard(b('crane', false))).toBe(0);
    expect(coinsForBoard(b('crane', true, { combo: 2, frenzy: true }))).toBe(20);
  });

  it('put the bonus floor somewhere other than the first, varying by day', () => {
    const floors = Array.from({ length: 30 }, (_, d) => bonusFloorFor(d + 1));
    for (const f of floors) expect(f).toBeGreaterThanOrEqual(1), expect(f).toBeLessThan(DAILY_LENGTHS.length);
    expect(new Set(floors).size).toBeGreaterThan(3);
  });

  it('add chests and bonuses for the game', () => {
    const boards = DAILY_LENGTHS.map((n) => b('x'.repeat(n), true));
    boards[2] = { ...boards[2], chest: 40 } as typeof boards[2];
    const tower: Result = { kind: 'tower', seed: 't', minutes: null, daily: 1, powers: [], boards };
    const gain = coinsForGame(tower, false);
    expect(gain.parts.map((p) => p.label)).toEqual(['Floors', 'Lucky chests', 'Top of the tower', 'Flawless']);
    expect(gain.total).toBe(42 + 40 + 50 + 25);
  });
});

describe('extras', () => {
  it('pay for each level reached and each new badge', () => {
    const gain = withExtras({ total: 10, parts: [{ label: 'Words', coins: 10 }] }, [3, 4], 2);
    expect(gain.parts.map((p) => [p.label, p.coins])).toEqual([['Words', 10], ['Level up', 70], ['New badges', 40]]);
    expect(gain.total).toBe(120);
    expect(withExtras({ total: 0, parts: [] }, [], 0)).toEqual({ total: 0, parts: [] });
  });
});

describe('lucky chests', () => {
  it('drop sometimes, always on a first-guess solve', () => {
    expect(rollChest(seq(0.5))).toBeNull();
    expect(rollChest(seq(0.1, 0.0, 0.5))).toEqual({ rarity: 'common', coins: 18 });
    expect(rollChest(seq(0.995, 0), true)).toEqual({ rarity: 'jackpot', coins: 500 }); // no chance roll first
  });
});

describe('daily spin', () => {
  it('lands on a slice by weight and pays more on a streak', () => {
    expect(spinWheel(() => 0)).toBe(0);
    expect(spinWheel(() => 0.9999)).toBe(WHEEL.length - 1);
    expect([1, 2, 3, 5, 9].map(spinBonusFor)).toEqual([1, 1.25, 1.5, 2, 2]);
  });
});

describe('near miss', () => {
  it('spots a last guess one letter off', () => {
    expect(nearMiss('crane', 'crate')).toBe(true);
    expect(nearMiss('crane', 'crane')).toBe(false);
    expect(nearMiss('crane', 'brave')).toBe(false);
    expect(nearMiss('crane', undefined)).toBe(false);
  });
});

describe('mystery chest', () => {
  const seq = (...xs: number[]) => {
    let i = 0;
    return () => xs[i++ % xs.length];
  };
  const opts = { shieldsFull: false, unownedThemes: ['candy', 'gold'] };
  it('gives coins, a shield or a theme, with fallbacks', () => {
    expect(openMystery(seq(0.1, 0.5), opts)).toEqual({ kind: 'coins', amount: 80 });
    expect(openMystery(seq(0.6, 0.5), opts)).toEqual({ kind: 'coins', amount: 300 });
    expect(openMystery(seq(0.8), opts)).toEqual({ kind: 'shield' });
    expect(openMystery(seq(0.8), { ...opts, shieldsFull: true })).toEqual({ kind: 'coins', amount: 200 });
    expect(openMystery(seq(0.95, 0.9), opts)).toEqual({ kind: 'theme', id: 'gold' });
    expect(openMystery(seq(0.95), { ...opts, unownedThemes: [] })).toEqual({ kind: 'coins', amount: 300 });
  });
  it('can give a tower style too', () => {
    const both = { ...opts, unownedStyles: ['tower-brick'] };
    expect(openMystery(seq(0.95, 0.9), both)).toEqual({ kind: 'style', id: 'tower-brick' });
    expect(openMystery(seq(0.95, 0.1), both)).toEqual({ kind: 'theme', id: 'candy' });
    expect(openMystery(seq(0.95, 0.5), { ...both, unownedThemes: [] })).toEqual({ kind: 'style', id: 'tower-brick' });
    expect(openMystery(seq(0.95), { ...both, unownedThemes: [], unownedStyles: [] })).toEqual({ kind: 'coins', amount: 300 });
  });
});

describe('saving a fallen streak', () => {
  const base = { lost: 5, shields: 0, coins: 400, price: 300, today: 40, lastAdDay: 0 };
  it('uses a shield bought since the fall, for free', () => {
    expect(streakSaveOffer({ ...base, shields: 1 })).toEqual({ via: 'shield' });
  });
  it('costs a shield in coins when you have them', () => {
    expect(streakSaveOffer(base)).toEqual({ via: 'coins', cost: 300 });
  });
  it('offers an ad when coins are short, at most once a week', () => {
    expect(streakSaveOffer({ ...base, coins: 100 })).toEqual({ via: 'ad' });
    expect(streakSaveOffer({ ...base, coins: 100, lastAdDay: 40 - STREAK_AD_GAP_DAYS + 1 })).toBeNull();
    expect(streakSaveOffer({ ...base, coins: 100, lastAdDay: 40 - STREAK_AD_GAP_DAYS })).toEqual({ via: 'ad' });
  });
  it('is not offered for a streak of one day or none', () => {
    expect(streakSaveOffer({ ...base, lost: 1 })).toBeNull();
    expect(streakSaveOffer({ ...base, lost: 0 })).toBeNull();
  });
});

describe('streak prizes', () => {
  it('pays at each milestone, and every 100 days after a year', async () => {
    const { streakPrizeFor, nextStreakPrize } = await import('./rewards');
    expect(streakPrizeFor(2)).toBeNull();
    expect(streakPrizeFor(3)).toEqual({ days: 3, coins: 50, shields: 0 });
    expect(streakPrizeFor(7)?.shields).toBe(1);
    expect(streakPrizeFor(400)).toEqual({ days: 400, coins: 750, shields: 2 });
    expect(streakPrizeFor(450)).toBeNull();
    expect(nextStreakPrize(0).days).toBe(3);
    expect(nextStreakPrize(30).days).toBe(50);
    expect(nextStreakPrize(365).days).toBe(400);
  });
});

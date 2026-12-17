import { describe, expect, it } from 'vitest';
import { dailyNumber } from './game';
import { PAST_PRICE, dayDate, fullMonths, keepBest, monthDays, monthProgress, pastCost, pastOpen, pastToClimb, pastTops, toppedOn } from './past';

const top = { floors: 7, top: true, powers: 0 };
const fell = { floors: 3, top: false, powers: 1 };

describe('past towers', () => {
  it('opens days gone by that are not topped yet', () => {
    expect(pastOpen(5, 10, {}, {})).toBe(true);
    expect(pastOpen(10, 10, {}, {})).toBe(false); // today is the daily, not a catch-up
    expect(pastOpen(0, 10, {}, {})).toBe(false); // before the first daily
    expect(pastOpen(5, 10, { 5: top }, {})).toBe(false);
    expect(pastOpen(5, 10, { 5: fell }, {})).toBe(true); // a fall can be made good later
    expect(pastOpen(5, 10, {}, { 5: { floors: 7, top: true } })).toBe(false);
    expect(pastOpen(5, 10, { 5: { ...fell, shielded: true } }, {})).toBe(true);
  });

  it('lists what is left to climb, newest first', () => {
    expect(pastToClimb(6, { 4: top }, { 2: { floors: 7, top: true }, 3: { floors: 2, top: false } })).toEqual([5, 3, 1]);
    expect(pastToClimb(1, {}, {})).toEqual([]);
  });

  it('gives one free catch-up a day', () => {
    expect(pastCost(0, 12)).toBe(0);
    expect(pastCost(11, 12)).toBe(0);
    expect(pastCost(12, 12)).toBe(PAST_PRICE);
  });

  it('keeps the better climb', () => {
    expect(keepBest(undefined, { floors: 2, top: false })).toEqual({ floors: 2, top: false });
    expect(keepBest({ floors: 4, top: false }, { floors: 2, top: false })).toEqual({ floors: 4, top: false });
    expect(keepBest({ floors: 4, top: false }, { floors: 7, top: true })).toEqual({ floors: 7, top: true });
    expect(keepBest({ floors: 7, top: true }, { floors: 3, top: false })).toEqual({ floors: 7, top: true });
  });

  it('counts tops from either the day or a catch-up', () => {
    expect(toppedOn(3, { 3: top }, {})).toBe(true);
    expect(toppedOn(3, {}, { 3: { floors: 7, top: true } })).toBe(true);
    expect(toppedOn(3, { 3: fell }, { 3: { floors: 5, top: false } })).toBe(false);
    expect(pastTops({ 1: { floors: 7, top: true }, 2: { floors: 1, top: false } })).toBe(1);
  });

  it('knows the days of a month', () => {
    // November 2026 starts with daily #1 on the 16th.
    expect(monthDays(2026, 10)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    const dec = monthDays(2026, 11);
    expect(dec.length).toBe(31);
    expect(dec[0]).toBe(16);
    expect(monthDays(2026, 9)).toEqual([]);
  });

  it('counts full months only once they are over and every day is topped', () => {
    const nov = monthDays(2026, 10);
    const dec = monthDays(2026, 11);
    const allTop = (days: number[]) => Object.fromEntries(days.map((d) => [d, top]));
    const lastOfDec = dailyNumber(new Date(2026, 11, 31));
    expect(fullMonths(allTop(nov), {}, lastOfDec)).toBe(1);
    // Mid-December: December isn't over, so it can't be full yet.
    expect(fullMonths(allTop([...nov, ...dec.slice(0, 10)]), {}, dec[9])).toBe(1);
    // Catch-ups fill the gaps.
    const history = allTop(dec.filter((d) => d % 2 === 0));
    const past = Object.fromEntries(dec.filter((d) => d % 2 === 1).map((d) => [d, { floors: 7, top: true }]));
    expect(fullMonths(history, past, lastOfDec)).toBe(1);
    expect(fullMonths({ ...history, ...allTop(nov) }, past, lastOfDec + 1)).toBe(2);
    // One day short.
    expect(fullMonths(history, {}, lastOfDec)).toBe(0);
  });

  it('reports how full a month is', () => {
    expect(dailyNumber(dayDate(40))).toBe(40);
    const dec3 = dailyNumber(new Date(2026, 11, 3));
    expect(monthProgress(dec3, { [dec3]: top, [dec3 + 1]: fell }, { [dec3 + 2]: { floors: 7, top: true } })).toEqual({ month: 11, year: 2026, days: 31, topped: 2 });
    expect(monthProgress(3, {}, {}).days).toBe(15);
  });
});

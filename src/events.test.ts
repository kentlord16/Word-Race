import { describe, expect, it } from 'vitest';
import { claimable, currentEvent, daysLeft, freshEvent, MILESTONES, pointsFor, THEMES, themeFor, weekOf, trackPos } from './events';
import { type Result } from './game';

const result = (over: Partial<Result> = {}): Result => ({
  kind: 'tower',
  seed: 'x',
  minutes: null,
  powers: [],
  boards: [
    { word: 'cat', solved: true, guesses: 2 },
    { word: 'planets', solved: true, guesses: 5, combo: 2 },
    { word: 'tower', solved: false, guesses: 6 },
  ],
  ...over,
});

describe('weekly events', () => {
  it('runs weeks Monday to Sunday from day 1', () => {
    expect(weekOf(1)).toBe(0);
    expect(weekOf(7)).toBe(0);
    expect(weekOf(8)).toBe(1);
    expect(daysLeft(1)).toBe(7);
    expect(daysLeft(7)).toBe(1);
    expect(daysLeft(8)).toBe(7);
  });

  it('rotates themes', () => {
    expect(themeFor(0)).toBe(THEMES[0]);
    expect(themeFor(THEMES.length)).toBe(THEMES[0]);
    expect(themeFor(1)).toBe(THEMES[1]);
  });

  it('scores solved letters and doubles the theme', () => {
    const lantern = THEMES.find((t) => t.id === 'lantern')!;
    expect(pointsFor(result(), lantern)).toEqual({ points: 3 + 7 + 7, bonus: 7 });
    const storm = THEMES.find((t) => t.id === 'storm')!;
    expect(pointsFor(result(), storm)).toEqual({ points: 3 + 3 + 7, bonus: 3 });
    const candy = THEMES.find((t) => t.id === 'candy')!;
    expect(pointsFor(result(), candy).bonus).toBe(0);
    expect(pointsFor(result({ kind: 'race', minutes: 3 }), candy).bonus).toBe(10);
  });

  it('starts fresh each week and lists claimable milestones', () => {
    const s = { week: 0, points: MILESTONES[1].at, claimed: [0] };
    expect(currentEvent(s, 3)).toBe(s);
    expect(currentEvent(s, 9)).toEqual(freshEvent(1));
    expect(claimable(s)).toEqual([1]);
  });
});

describe('prize track', () => {
  it('spaces prizes evenly and fills between them', () => {
    const n = MILESTONES.length;
    expect(trackPos(0)).toBe(0);
    expect(trackPos(MILESTONES[0].at)).toBeCloseTo(1 / n);
    expect(trackPos(MILESTONES[0].at / 2)).toBeCloseTo(0.5 / n);
    expect(trackPos((MILESTONES[1].at + MILESTONES[2].at) / 2)).toBeCloseTo(2.5 / n);
    expect(trackPos(MILESTONES[n - 1].at)).toBe(1);
    expect(trackPos(MILESTONES[n - 1].at + 500)).toBe(1);
  });
});

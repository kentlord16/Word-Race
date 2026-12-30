import { describe, expect, it } from 'vitest';
import { type Result } from './game';
import { countdownText, raceChart, raceFrame, raceSummary, splitGap } from './raceChart';
import { type RaceOpponent, racePace } from './racePace';

const race: Result = {
  kind: 'race', seed: 'day42', minutes: 3, daily: 42, powers: [],
  boards: [
    { word: 'peach', guesses: 3, solved: true, at: 14_700, ms: 14_700 },
    { word: 'apple', guesses: 1, solved: false, at: 19_000, ms: 2_500 },
    { word: 'lemon', guesses: 2, solved: true, at: 32_000, ms: 9_820 },
  ],
};
const friend: RaceOpponent = { label: 'Sam', source: 'friend', solved: 3, splits: [9500, 42_000, 125_000] };

describe('Race chart and share picture', () => {
  it('shows every lead change at the actual solve time, even after a skip', () => {
    const chart = raceChart(race, friend);
    expect(chart.fastest).toBe('9.8s');
    expect(chart.pace).toBe('0.7 words/min');
    expect(raceFrame(chart, -1)).toMatchObject({ you: 0, rival: 0, clock: '0:00' });
    expect(raceFrame(chart, 14_699)).toMatchObject({ you: 0, rival: 1 });
    expect(raceFrame(chart, 14_700)).toMatchObject({ you: 1, rival: 1 });
    expect(raceFrame(chart, 19_001)).toMatchObject({ you: 1, rival: 1 });
    expect(raceFrame(chart, 32_000)).toMatchObject({ you: 2, rival: 1 });
    expect(raceFrame(chart, 42_000)).toMatchObject({ you: 2, rival: 2 });
    expect(raceFrame(chart, Infinity)).toMatchObject({ you: 2, rival: 3, clock: '3:00' });
  });

  it('uses the actual race clock for early exits and omits speed when unknown', () => {
    const early = { ...race, endedEarly: true };
    expect(raceSummary({ ...early, elapsedMs: 75_000 }, friend)).toContain('Stopped at 1:15 · 1.6 words/min');
    expect(raceSummary(early, friend)).toContain('Ended early');
    expect(raceSummary(early, friend)).not.toContain('words/min');
    expect(raceChart(early).splits).toBeUndefined();
    expect(raceChart({ ...race, minutes: 5 }).pace).toBe('0.4 words/min');
    expect(raceChart({ ...race, boards: [] }).fastest).toBe('');
  });

  it('falls back to a score, never a made-up trace, if timing is absent or invalid', () => {
    const old = { ...race, boards: race.boards.map(b => ({ ...b, at: undefined })) };
    expect(raceChart(old).splits).toBeUndefined();
    expect(raceChart({ ...old, boards: [old.boards[0], { ...old.boards[2], ms: undefined }] }).fastest).toBe('');
    for (const splits of [undefined, [1], [1, 3, 2], [0, 1, 2], [1, 1, 2], [1, 2, NaN], [1, 2, 180_001]]) {
      const chart = raceChart(race, { ...friend, splits });
      expect(chart.other).toBeUndefined();
      expect(raceFrame(chart, 0).rival).toBe(3);
    }
  });

  it('labels the real pace opponent consistently and shares no nickname or answers', () => {
    expect(raceChart(race).rival).toEqual(racePace(3, race.seed));
    expect(raceSummary(race)).toContain('pace car');
    expect(raceSummary(race, friend)).not.toMatch(/Sam|peach|apple|lemon/);
    expect(raceChart(race, friend).publicName).toBe('Friend');
  });

  it('limits rank claims to a supplied Daily field and distinguishes a lone submission', () => {
    expect(raceChart(race, friend).rank).toBe('');
    expect(raceChart(race, friend, { rank: 1, total: 1 }).rank).toBe('First score posted');
    expect(raceChart(race, friend, { rank: 2, total: 1 }).rank).toBe('');
    expect(raceChart(race, friend, { rank: 0, total: 3 }).rank).toBe('');
    expect(raceChart({ ...race, endedEarly: true }, friend, { rank: 1, total: 2 }).rank).toBe('');
    expect(raceChart(race, friend, { rank: 1, total: 1540 }).rank).toBe('#1 of 1,540 posted scores');
    expect(raceChart({ ...race, daily: undefined }, friend, { rank: 1, total: 3 }).rank).toBe('');
  });
});

describe('split comparison', () => {
  it('shows the same remaining time before and after resuming', () => {
    expect(countdownText(60001)).toBe('1:01');
    expect(countdownText(12000)).toBe('0:12');
    expect(countdownText(1)).toBe('0:01');
    expect(countdownText(-1)).toBe('0:00');
  });

  it('keeps a zero score distinct from missing time data', () => {
    expect(splitGap(raceChart({ ...race, boards: [] }, friend))).toBe('3 words behind');
    expect(splitGap(raceChart(race, { ...friend, solved: 0 }))).toBe('2 words ahead');
    expect(splitGap(raceChart({ ...race, boards: [] }, { ...friend, solved: 0 }))).toBe('');
  });

  it('updates the lead immediately and compares times only at equal word counts', () => {
    const chart = raceChart(race, friend);
    expect(splitGap(chart, 9000)).toBe('');
    expect(splitGap(chart, 11000)).toBe('1 word behind');
    expect(splitGap(chart, 17000)).toBe('Solve 1 · 5.2s later');
    expect(splitGap(chart, 41999)).toBe('1 word ahead');
    expect(splitGap(chart, 42000)).toBe('Solve 2 · 10.0s earlier');
    expect(splitGap(chart)).toBe('1 word behind');
    expect(splitGap(raceChart(race, { ...friend, splits: undefined }))).toBe('');
  });
});

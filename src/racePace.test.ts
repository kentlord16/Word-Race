import { describe, expect, it } from 'vitest';
import type { Result } from './game';
import { paceAt, racePace, raceSplits, type RaceOpponent } from './racePace';

const replay: RaceOpponent = { label: 'Sam', source: 'friend', solved: 3, splits: [15000, 45000, 60000] };
const result: Result = {
  kind: 'race', minutes: 3, seed: 'sam', powers: [],
  boards: [
    { solved: true, word: 'candy', guesses: 1, at: 12000 },
    { solved: false, word: 'plain', guesses: 3, at: 28000 },
    { solved: true, word: 'crane', guesses: 2, at: 37000 },
  ],
};

describe('race pace', () => {
  it('uses actual solve times including time spent on skipped or missed boards', () => {
    expect(raceSplits(result)).toEqual([12000, 37000]);
    expect(raceSplits({ ...result, elapsedMs: 37000 })).toEqual([12000, 37000]);
  });

  it('keeps old or incomplete runs score-only', () => {
    for (const at of [undefined, 0, NaN, 11999, 180001]) {
      expect(raceSplits({ ...result, boards: [result.boards[0], { ...result.boards[2], at }] })).toEqual([]);
    }
    expect(raceSplits({ ...result, elapsedMs: 35000 })).toEqual([]);
    expect(raceSplits({ ...result, kind: 'tower', minutes: null })).toEqual([]);
    for (const splits of [undefined, [0], [500, 450, 3500], [500, NaN, 3500], [500, 1200, 180001]]) {
      expect(paceAt({ ...replay, splits }, 1000, 180000)).toBe(3);
    }
  });

  it('crosses each word at the recorded instant and holds the finishing position', () => {
    const car = (ms: number) => paceAt(replay, ms, 180000);
    expect(car(-1)).toBe(0);
    expect(car(7500)).toBe(0.5);
    expect(Math.floor(car(14999))).toBe(0);
    expect(car(15000)).toBe(1);
    expect(car(30000)).toBe(1.5);
    expect(car(45000)).toBe(2);
    expect(car(60000)).toBe(3);
    expect(car(300000)).toBe(3);
  });

  it('gives everyone on the same course an identical, beatable pace car', () => {
    for (const minutes of [3, 5] as const) {
      const total = minutes * 60000;
      const opponent = racePace(minutes, 'day22');
      expect(opponent.source).toBe('pace');
      expect(racePace(minutes, 'day22')).toEqual(opponent);
      expect(racePace(minutes, 'day23')).not.toEqual(opponent);
      expect(opponent.splits).toHaveLength(opponent.solved);
      opponent.splits!.forEach((at, i) => {
        expect(at).toBeGreaterThan(opponent.splits![i - 1] ?? 0);
        expect(at).toBeLessThan(total);
        expect(paceAt(opponent, at, total)).toBe(i + 1);
      });
    }
  });
});

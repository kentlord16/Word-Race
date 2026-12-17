import { describe, expect, it } from 'vitest';
import { CLIMB_LENGTHS, TIER_FLOORS, type Result, decodeChallenge, encodeChallenge, goalOf, nextWord, shareText, tierOf } from './game';
import { TIER_COINS, coinsForGame } from './rewards';
import { addGame } from './badges';
import { NO_STATS } from './badges';

const climb = (solved: number, fellOn = true): Result => ({
  kind: 'tower',
  seed: 'abc123',
  minutes: null,
  endless: true,
  powers: [],
  boards: [
    ...Array.from({ length: solved }, (_, i) => ({ word: 'x'.repeat(CLIMB_LENGTHS[i]), solved: true, guesses: 3 })),
    ...(fellOn ? [{ word: 'crane', solved: false, guesses: 6 }] : []),
  ],
});

describe('Sky Climb', () => {
  it('runs 3 to 9 letters a tier, then starts over', () => {
    expect(CLIMB_LENGTHS.slice(0, 8)).toEqual([3, 4, 5, 6, 7, 8, 9, 3]);
    expect(TIER_FLOORS).toBe(7);
    expect([1, 7, 8, 14, 15].map(tierOf)).toEqual([1, 1, 2, 2, 3]);
  });

  it('has no top', () => {
    expect(goalOf(climb(40))).toBe(Infinity);
    expect(goalOf({})).toBe(7);
  });

  it('deals fresh words floor after floor', () => {
    const boards: Result['boards'] = [];
    for (let i = 0; i < 16; i++) boards.push({ word: nextWord('tower', 'seed1', boards, CLIMB_LENGTHS), solved: true, guesses: 2 });
    expect(boards.map((b) => b.word.length)).toEqual([...CLIMB_LENGTHS.slice(0, 16)]);
    // The second 3-letter floor isn't the first one again.
    expect(boards[7].word).not.toBe(boards[0].word);
  });

  it('pays for each full tier', () => {
    const parts = (n: number) => coinsForGame(climb(n), false).parts.find((p) => p.label.startsWith('Sky Climb'))?.coins ?? 0;
    expect(parts(6)).toBe(0);
    expect(parts(7)).toBe(TIER_COINS);
    expect(parts(15)).toBe(2 * TIER_COINS);
  });

  it("doesn't count as reaching the top of an anytime tower", () => {
    const stats = addGame(NO_STATS, { result: climb(9), otherDailyDone: false, raceHistory: {} });
    expect(stats.anytimeTops).toBe(0);
  });

  it('brags about the height', () => {
    const text = shareText(climb(9));
    expect(text).toContain('Sky Climb');
    expect(text).toContain('9 floors high');
    expect(text).toContain('How high can you go?');
  });

  it('sends a Sky Climb as a challenge, and old tower links stay towers', () => {
    const c = { kind: 'tower' as const, seed: 'abc123', minutes: null, solved: 23, guesses: 61, name: 'Sam', endless: true };
    const back = decodeChallenge(encodeChallenge(c));
    expect(back).toEqual(c);
    const tower = decodeChallenge(encodeChallenge({ ...c, endless: undefined }));
    expect(tower?.endless).toBeUndefined();
    expect(tower?.kind).toBe('tower');
  });
});

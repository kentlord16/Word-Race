import { describe, expect, it } from 'vitest';
import { NO_BOOST, type Board, type Result } from './game';
import { gemProgress, gemSolve, GEM_REWARD } from './gems';
import { settleGame } from './settlement';
import { load } from './store';

const round = (words: string[], race = false): Result => ({
  kind: race ? 'race' : 'tower', seed: 'round', minutes: race ? 3 : null, powers: [],
  boards: words.map(word => ({ word, solved: true, guesses: 3, gem: true })),
});
const settle = (s: ReturnType<typeof load>, r: Result, day = 42) => settleGame(s, r, null, day, 500000);
describe('Daily gems', () => {
  it('checks the actual power-ups on this word and the three-guess boundary', () => {
    expect(gemSolve(3, NO_BOOST)).toBe(true);
    expect(gemSolve(4, NO_BOOST)).toBe(false);
    for (const boost of [{ extra: true }, { swept: ['a'] }, { revealed: [0] }])
      expect(gemSolve(1, { ...NO_BOOST, ...boost })).toBe(false);
    const b = round(['win']).boards[0];
    for (const patch of [{ guesses: 4 }, { solved: false }, { gem: undefined }]) {
      expect(gemProgress(null, 42, [{ ...b, ...patch } as Board]).count).toBe(0);
    }
  });
  it('carries across modes, excludes duplicate words, and credits the purse only once', () => {
    const first = settle(load(), round(['cat','boat']));
    const before = first.updated;
    expect(before.rally?.gems).toEqual(['cat', 'boat']);
    const result = round(['ocean', 'ocean', 'apple'], true);
    expect(gemProgress(before.rally, 42, result.boards).justFound).toBe(false);
    const { updated, summary } = settle(before, result);
    expect(updated.rally?.gems).toEqual(['cat','boat','ocean']);
    expect(summary.coins.parts.filter(p => p.label === 'Daily gems')).toEqual([{ label: 'Daily gems', coins: GEM_REWARD }]);
    expect(updated.coins - before.coins).toEqual(summary.coins.total);
    expect(settle(updated, result).summary.coins.parts.some(p => p.label === 'Daily gems')).toBe(false);
    expect(settle(updated, result, 43).updated.rally?.gems).toEqual(['ocean','apple']);
  });
  it('does not bank previews from abandoned rounds or replay old unmarked boards', () => {
    for (const flags of [{ gaveUp: true }, { endedEarly: true }]) {
      expect(settle(load(), { ...round(['cat','boat','horse']), ...flags }).updated.rally?.gems).toEqual([]);
    }
    expect(gemProgress(null, 42, [{ word:'cat', guesses: 1, solved:true }]).count).toEqual(0);
    expect(gemProgress(null, 42, round(['cat','cat']).boards)).toMatchObject({ count:1, justFound:false });
  });
});

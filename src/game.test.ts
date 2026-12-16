import { describe, expect, it } from 'vitest';
import {
  DAILY_LENGTHS,
  TOWER_LENGTHS,
  compareScores,
  dailyNumber,
  decodeChallenge,
  encodeChallenge,
  lengthFor,
  letterMarks,
  NO_BOOST,
  bestStreakOf,
  guessesAllowed,
  praiseFor,
  letterToReveal,
  lettersToSweep,
  nextWord,
  runOf,
  scoreGuess,
  hardModeProblem,
  shieldMissedDays,
  shareText,
  streakOf,
  wordsForSeed,
} from './game';
import { ANSWERS } from './words/answers';

const allowed = Object.fromEntries(
  await Promise.all(TOWER_LENGTHS.map(async (n) => [n, (await import(`./words/allowed/${n}.ts`)).default as Set<string>])),
);

const board = (word: string, solved: boolean, guesses = 3) => ({ word, solved, guesses });

describe('scoreGuess', () => {
  it('marks hits, nears and misses', () => {
    expect(scoreGuess('crane', 'crane')).toEqual(['hit', 'hit', 'hit', 'hit', 'hit']);
    expect(scoreGuess('nacre', 'crane')).toEqual(['near', 'near', 'near', 'near', 'hit']);
    expect(scoreGuess('fuzzy', 'crane')).toEqual(['miss', 'miss', 'miss', 'miss', 'miss']);
  });

  it('only credits a repeated letter as often as the answer has it', () => {
    expect(scoreGuess('geese', 'elder')).toEqual(['miss', 'near', 'near', 'miss', 'miss']);
    expect(scoreGuess('sassy', 'glass')).toEqual(['near', 'near', 'miss', 'hit', 'miss']);
    expect(scoreGuess('llama', 'alley')).toEqual(['near', 'hit', 'near', 'miss', 'miss']);
  });

  it('works for any length', () => {
    expect(scoreGuess('tac', 'cat')).toEqual(['near', 'hit', 'near']);
    expect(scoreGuess('notebook', 'textbook')).toEqual(['miss', 'miss', 'near', 'near', 'hit', 'hit', 'hit', 'hit']);
  });
});

describe('hard mode', () => {
  it('requires revealed letters to be used', () => {
    expect(hardModeProblem('craft', ['crane'], 'craft')).toBeNull();
    expect(hardModeProblem('track', ['crane'], 'craft')).toBe('1st letter must be C');
    expect(hardModeProblem('cramp', ['crane'], 'craft')).toBeNull(); // N and E were misses: dropping them is fine
    expect(hardModeProblem('shaft', ['react'], 'craft')).toBe('Guess must contain R'); // A and T in place, R and C must appear
    expect(hardModeProblem('stomp', ['react'], 'craft')).toBe('3rd letter must be A');
    expect(hardModeProblem('anything', [], 'whatever')).toBeNull();
  });
});

describe('letterMarks', () => {
  it('keeps the best mark for each letter', () => {
    expect(letterMarks(['nacre', 'crane'], 'crane').get('c')).toBe('hit');
    expect(letterMarks(['fuzzy'], 'crane').get('z')).toBe('miss');
  });
});

describe('words', () => {
  it('has answers at every tower length, all of which players can type', () => {
    for (const n of TOWER_LENGTHS) {
      expect(ANSWERS[n].length).toBeGreaterThan(200);
      for (const word of ANSWERS[n]) {
        expect(word).toMatch(new RegExp(`^[a-z]{${n}}$`));
        expect(allowed[n].has(word)).toBe(true);
      }
    }
  });

  it('gives the same order for the same seed and a different one otherwise', () => {
    expect(wordsForSeed('abc123')).toEqual(wordsForSeed('abc123'));
    expect(wordsForSeed('abc123').slice(0, 10)).not.toEqual(wordsForSeed('abc124').slice(0, 10));
    expect([...wordsForSeed('abc123', 7)].sort()).toEqual([...ANSWERS[7]].sort());
  });
});

describe('tower', () => {
  it('climbs 3 → 10 letters, then starts over', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => lengthFor('tower', n))).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 3]);
    expect(lengthFor('race', 4)).toBe(5);
  });

  it('stays on the same length after a miss, with a fresh word', () => {
    const first = nextWord('tower', 's1', []);
    expect(first).toHaveLength(3);
    const afterMiss = nextWord('tower', 's1', [board(first, false)]);
    expect(afterMiss).toHaveLength(3);
    expect(afterMiss).not.toBe(first);
    expect(nextWord('tower', 's1', [board(first, true)])).toHaveLength(4);
  });
});

describe('guesses', () => {
  it('gives 9- and 10-letter words a seventh guess, plus one more with ➕', () => {
    expect([3, 8, 9, 10].map((n) => guessesAllowed(n, NO_BOOST))).toEqual([6, 6, 7, 7]);
    expect(guessesAllowed(10, { ...NO_BOOST, extra: true })).toBe(8);
  });

  it('cheers relative to the guesses the word allows', () => {
    expect(praiseFor(2, 5)).toBe('Genius!');
    expect(praiseFor(6, 5)).toBe('Phew!');
    expect(praiseFor(6, 9)).toBe('Nice!');
    expect(praiseFor(7, 9)).toBe('Phew!');
    expect(praiseFor(7, 5)).toBe('Clutch!');
    expect(praiseFor(8, 10)).toBe('Clutch!');
  });
});

describe('power-ups', () => {
  it('💡 reveals a spot the player has not found', () => {
    // c and a already found by the guess "cab"; only position 2 is left.
    expect(letterToReveal('cat', ['cab'], [])).toBe(2);
    expect(letterToReveal('cat', ['cab'], [2])).toBeNull();
    const spot = letterToReveal('crane', [], [0, 1], () => 0);
    expect(spot).toBe(2);
  });

  it('🧹 sweeps common letters that are not in the word and not yet tried', () => {
    expect(lettersToSweep('crane', [], [])).toEqual(['t', 'o', 'i', 's', 'h']);
    expect(lettersToSweep('crane', ['moist'], [])).toEqual(['h', 'l', 'd', 'u', 'f']);
    expect(lettersToSweep('crane', [], ['t', 'o'], 2)).toEqual(['i', 's']);
  });
});

describe('daily streaks', () => {
  const top = { floors: 8, top: true, powers: 0 };
  const fell = { floors: 5, top: false, powers: 3 };

  it('counts days in a row at the top, through today or yesterday', () => {
    expect(streakOf({}, 10)).toBe(0);
    expect(streakOf({ 8: top, 9: top, 10: top }, 10)).toBe(3);
    expect(streakOf({ 8: top, 9: top }, 10)).toBe(2); // today not played yet
    expect(streakOf({ 8: top, 9: top, 10: fell }, 10)).toBe(0);
    expect(streakOf({ 7: top, 9: top }, 10)).toBe(1);
  });

  it('carries a streak through shielded days without counting them', () => {
    const shielded = { floors: 3, top: false, powers: 0, shielded: true };
    expect(streakOf({ 8: top, 9: shielded, 10: top }, 10)).toBe(2);
    expect(streakOf({ 8: top, 9: top, 10: shielded }, 10)).toBe(2);
    expect(bestStreakOf({ 1: top, 2: shielded, 3: top, 4: fell })).toBe(2);
  });

  it('spends shields on missed days only when they can save the streak', () => {
    expect(shieldMissedDays({ 8: top }, 10, 1)).toEqual([{ 8: top, 9: { floors: 0, top: false, powers: 0, shielded: true } }, 0]);
    expect(shieldMissedDays({ 7: top }, 10, 1)[1]).toBe(1); // two days missed, one shield: not enough
    expect(shieldMissedDays({ 8: fell }, 10, 2)[1]).toBe(2); // no streak to save
    expect(shieldMissedDays({ 9: top }, 10, 2)[1]).toBe(2); // nothing missed
    expect(shieldMissedDays({}, 10, 2)[1]).toBe(2);
    expect(shieldMissedDays({ 8: top, 10: top }, 10, 1)[1]).toBe(1); // today already played: the gap stays
  });

  it('remembers the best run', () => {
    expect(bestStreakOf({ 1: top, 2: top, 3: top, 4: fell, 5: top })).toBe(3);
    expect(bestStreakOf({})).toBe(0);
  });
});

describe('daily', () => {
  it('numbers days from launch in local time', () => {
    expect(dailyNumber(new Date(2026, 10, 16, 0, 5))).toBe(1);
    expect(dailyNumber(new Date(2026, 10, 16, 23, 55))).toBe(1);
    expect(dailyNumber(new Date(2026, 10, 26, 12))).toBe(11);
    expect(dailyNumber(new Date(2027, 2, 30, 12))).toBe(135);
  });
});

describe('runs and sharing', () => {
  it('counts the run of solves at the end', () => {
    expect(runOf([])).toBe(0);
    expect(runOf([board('a', true), board('b', false), board('c', true), board('d', true)])).toBe(2);
  });

  it('shares a race as one square per word', () => {
    const text = shareText({
      kind: 'race',
      seed: 'day3',
      minutes: 3,
      daily: 3,
      powers: [],
      boards: [board('crane', true), board('moist', false)],
    });
    expect(text).toContain('Word Tower · Daily Race #3');
    expect(text).toContain('I solved 1 word in 3 minutes!');
    expect(text).toContain('🟩⬛');
  });

  it('shares a tower as stacked bricks, top floor first', () => {
    const text = shareText(
      {
        kind: 'tower',
        seed: 'tower3',
        minutes: null,
        daily: 3,
        powers: ['letter'],
        boards: [board('cat', true), board('word', true), board('stone', false)],
      },
      4,
    );
    expect(text).toContain('Word Tower Daily #3');
    expect(text).toContain('I climbed 2/7 floors');
    expect(text).toContain('💡 used · 🔥 4-day streak');
    expect(text.indexOf('🟨🟨🟨🟨')).toBeLessThan(text.indexOf('🟩🟩🟩'));
  });

  it('shares a level with its stars', () => {
    const boards = [3, 4, 5].map((n) => board('x'.repeat(n), true));
    const text = shareText({ kind: 'tower', seed: 'lvl12', minutes: null, level: 12, floors: [3, 4, 5], stars: 2, powers: [], boards });
    expect(text).toContain('Word Tower · Level 12');
    expect(text).toContain('⭐⭐☆ Cleared 3/3 floors!');
    expect(text).not.toContain('in a row');
    const hot = shareText({ kind: 'tower', seed: 'lvl12', minutes: null, level: 12, floors: [3, 4, 5], stars: 2, powers: [], boards }, 0, 4);
    expect(hot).toContain('No power-ups · 🔥 4 levels in a row');
  });

  it('crowns a daily tower climbed to the top', () => {
    const boards = DAILY_LENGTHS.map((n) => board('x'.repeat(n), true));
    const text = shareText({ kind: 'tower', seed: 'tower3', minutes: null, daily: 3, powers: [], boards });
    expect(text).toContain('🏆 I reached the top! 7/7');
    expect(text).toContain('No power-ups');
  });
});

describe('challenges', () => {
  it('round-trips through a link', () => {
    const race = { kind: 'race' as const, seed: 'k3x9aa', minutes: 3 as const, solved: 7, guesses: 29, name: 'Sam & Jo' };
    expect(decodeChallenge('#' + encodeChallenge(race))).toEqual(race);
    const tower = { ...race, kind: 'tower' as const, minutes: null };
    expect(decodeChallenge('#' + encodeChallenge(tower))).toEqual(tower);
    // Links from when towers were timed still open, as untimed towers.
    expect(decodeChallenge('#c=abc&m=3&s=4&g=9&t=tower')?.minutes).toBeNull();
  });

  it('rejects junk', () => {
    expect(decodeChallenge('')).toBeNull();
    expect(decodeChallenge('#c=abc&m=4&s=1&g=3')).toBeNull();
    expect(decodeChallenge('#c=abc&m=3&s=-1&g=3')).toBeNull();
    expect(decodeChallenge('#c=<b>&m=3&s=1&g=3')).toBeNull();
  });

  it('ranks by solves, then by fewer guesses', () => {
    expect(compareScores({ solved: 5, guesses: 30 }, { solved: 4, guesses: 10 })).toBeGreaterThan(0);
    expect(compareScores({ solved: 5, guesses: 20 }, { solved: 5, guesses: 24 })).toBeGreaterThan(0);
    expect(compareScores({ solved: 5, guesses: 20 }, { solved: 5, guesses: 20 })).toBe(0);
  });
});

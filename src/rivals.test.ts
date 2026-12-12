import { describe, expect, it } from 'vitest';
import { MAX_RIVALS, addRival, rivalList, rivalOf } from './rivals';
import { type Challenge } from './game';

const ch = (name: string, solved: number): Challenge => ({ kind: 'race', seed: 'x', minutes: 3, solved, guesses: 20, name });

describe('rivals', () => {
  it('keeps a win/loss record per friend, case-insensitively', () => {
    let r = addRival({}, ch('Sam', 4), { solved: 5, guesses: 20 }, 10);
    r = addRival(r, ch('sam ', 6), { solved: 5, guesses: 20 }, 11);
    r = addRival(r, ch('SAM', 5), { solved: 5, guesses: 20 }, 12);
    expect(Object.keys(r)).toEqual(['sam']);
    expect(r.sam).toMatchObject({ name: 'SAM', wins: 1, losses: 1, ties: 1, last: 12 });
  });

  it('handles names that look like object built-ins', () => {
    const r = addRival({}, ch('Constructor', 1), { solved: 2, guesses: 2 }, 3);
    expect(r.constructor).toMatchObject({ wins: 1, losses: 0 });
    expect(rivalOf({}, 'toString')).toBeUndefined();
  });

  it('skips unnamed challenges and keeps the most recent rivals', () => {
    expect(addRival({}, ch('', 3), { solved: 1, guesses: 3 }, 1)).toEqual({});
    let r = {};
    for (let i = 0; i <= MAX_RIVALS; i++) r = addRival(r, ch(`p${i}`, 1), { solved: 2, guesses: 2 }, i);
    expect(Object.keys(r)).toHaveLength(MAX_RIVALS);
    expect(rivalList(r)[0].name).toBe(`p${MAX_RIVALS}`);
    expect(r).not.toHaveProperty('p0');
  });
});

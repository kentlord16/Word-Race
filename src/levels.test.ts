import { describe, expect, it } from 'vitest';
import { DAILY_LENGTHS, type Result } from './game';
import { levelOf, xpForBoard, xpForGame } from './levels';

const b = (word: string, solved: boolean, guesses = 3) => ({ word, solved, guesses });

describe('xp', () => {
  it('rewards longer words and fewer guesses, nothing for a miss', () => {
    expect(xpForBoard(b('crane', true, 6))).toBe(50);
    expect(xpForBoard(b('crane', true, 1))).toBe(75);
    expect(xpForBoard(b('crane', true, 7))).toBe(50); // Extra guess: no bonus, no penalty
    expect(xpForBoard(b('xxxxxxxxx', true, 7))).toBe(90);
    expect(xpForBoard(b('crane', false, 6))).toBe(0);
    expect(xpForBoard({ ...b('crane', true, 6), combo: 3 })).toBe(100); // ×3 combo counts as ×2 on XP
    expect(xpForBoard({ ...b('crane', true, 6), hard: true })).toBe(63); // hard mode: +25%
  });

  it('adds bonuses for the top, a flawless climb and a challenge win', () => {
    const boards = DAILY_LENGTHS.map((n) => b('x'.repeat(n), true, 6));
    const tower: Result = { kind: 'tower', seed: 't', minutes: null, daily: 3, powers: [], boards };
    const gain = xpForGame(tower, false);
    expect(gain.parts.map((p) => p.label)).toEqual(['Floors', 'Reached the top', 'Flawless']);
    // 10 per letter over 3–9 letters is 420, +5 for the 9-letter floor solved with a guess to spare.
    expect(gain.total).toBe(425 + 100 + 50);
  });

  it('gives the challenge bonus only for a win', () => {
    const race: Result = { kind: 'race', seed: 's', minutes: 3, powers: [], boards: [b('crane', true, 6)] };
    expect(xpForGame(race, true).total).toBe(100);
    expect(xpForGame(race, false).total).toBe(50);
  });
});

describe('levels', () => {
  it('start at Rookie and take more XP each level', () => {
    expect(levelOf(0)).toEqual({ level: 1, title: 'Rookie', into: 0, need: 150 });
    expect(levelOf(149).level).toBe(1);
    expect(levelOf(150)).toEqual({ level: 2, title: 'Rookie', into: 0, need: 225 });
    expect(levelOf(150 + 225 + 10)).toEqual({ level: 3, title: 'Apprentice', into: 10, need: 300 });
  });

  it('hand out titles as you climb', () => {
    const at = (level: number) => Array.from({ length: level - 1 }, (_, i) => 150 + 75 * i).reduce((a, x) => a + x, 0);
    expect(levelOf(at(5)).title).toBe('Builder');
    expect(levelOf(at(20)).title).toBe('Word Legend');
  });
});

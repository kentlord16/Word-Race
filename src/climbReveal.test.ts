import { describe, expect, it } from 'vitest';
import { climbReveal } from './climbReveal';
import type { Board } from './game';

const win: Board = { word: 'cat', solved: true, guesses: 2 };
const miss: Board = { word: 'fish', solved: false, guesses: 6 };
const revived = { ...miss, forgiven: true };

describe('a climb interrupted during a reveal', () => {
  it('only finishes at the real floor count, including a custom City course', () => {
    expect(climbReveal([], 7, true)).toBeNull();
    expect(climbReveal(Array(6).fill(win), 7, true)).toBeNull();
    expect(climbReveal(Array(7).fill(win), 7, true)).toBe('top');
    expect(climbReveal([win, revived, win], 3, true)).toBeNull();
    expect(climbReveal([win, revived, win, win], 3, true)).toBe('top');
  });

  it('restores a fall, but never reopens a forgiven word', () => {
    expect(climbReveal([win, miss], 7, true)).toBe('fell');
    expect(climbReveal([win, revived], 7, true)).toBeNull();
    expect(climbReveal([win, revived, miss], 7, true)).toBe('fell');
    expect(climbReveal([win, miss], 7, false)).toBeNull();
  });

  it('keeps climbing at a Sky Climb tier boundary', () => {
    expect(climbReveal(Array(7).fill(win), undefined, true)).toBeNull();
    expect(climbReveal([win, miss], undefined, true)).toBe('fell');
  });
});

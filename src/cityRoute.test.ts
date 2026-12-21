import { describe, expect, it } from 'vitest';
import { LEVEL_COUNT, STAR_CHEST, starsFor } from './campaign';
import { guessesForStars, starsToChest, suggestedReplay, unlockedLevel } from './cityRoute';

const perfect = (n: number): Record<number, number> => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 3]));

describe('City route', () => {
  it('prioritises the first gap and never suggests an unplayed, locked or perfect level', () => {
    expect(unlockedLevel({})).toBe(1);
    expect(unlockedLevel({ 1: 3, 3: 1 })).toBe(2);
    expect(suggestedReplay({ 1: 3, 3: 1 }, 2)).toBeNull();
    expect(suggestedReplay({}, STAR_CHEST)).toBeNull();
    expect(suggestedReplay(perfect(20), 1)).toBeNull();
  });

  it('can jump to a two-star improvement to finish the chest, even on an older level', () => {
    const stars = { ...perfect(14), 1: 2, 9: 2, 12: 1 };
    expect(suggestedReplay(stars, starsToChest(38, 1))).toBe(12);
    expect(suggestedReplay(stars, 1)).toBe(9);
    expect(suggestedReplay({ ...stars, 10: 1 }, 1)).toBe(9); // 10 has a twist.
    expect(suggestedReplay({ ...stars, 9: 3 }, 1)).toBe(1);
  });

  it('handles multiple full chests and the final available star', () => {
    const last = LEVEL_COUNT * 3;
    const count = last / STAR_CHEST;
    const stars = perfect(LEVEL_COUNT);
    expect(unlockedLevel(stars)).toBe(LEVEL_COUNT);
    expect(starsToChest(last - 1, count - 1)).toBe(1);
    expect(suggestedReplay({ ...stars, [LEVEL_COUNT]: 2 }, 1)).toBe(LEVEL_COUNT);
    expect(starsToChest(last, count - 2)).toBe(0);
    expect(starsToChest(last, count - 1)).toBe(0);
    expect(starsToChest(last, count)).toBeNull();
    expect(suggestedReplay(stars, null)).toBeNull();
  });

  it('gives exact total-guess targets for all climb heights, including odd numbers of floors', () => {
    for (const stars of [2, 3] as const) {
      for (let floors = 3; floors <= 7; floors++) {
        const target = guessesForStars(floors, stars);
        const boards = Array.from({ length: floors }, (_, i) => ({
          word: 'cat',
          guesses: Math.floor(target / floors) + Number(i < target % floors),
          solved: true,
        }));
        expect(starsFor(boards, 0)).toBe(stars);
        boards[floors - 1].guesses++;
        expect(starsFor(boards, 0)).toBe(stars - 1);
      }
    }
  });
});

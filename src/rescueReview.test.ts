import { describe, expect, it } from 'vitest';
import { loadReviews, recordRescue, reviewProgress, reviewWord } from './rescueReview';

describe('spaced review of rescued words', () => {
  it('starts empty, including legacy saves and plays where words were only missed', () => {
    expect(loadReviews(undefined)).toEqual({});
    expect(loadReviews([1, null, 'cat'])).toEqual({});
    expect(reviewProgress({}, ['cat'], 5)).toEqual({ ready: [], total: 0, mastered: 0, next: null });
    expect(recordRescue({}, 'zzqqrr', 7)).toEqual({});
    expect(reviewWord({}, 'cat', true, 7)).toEqual({});
  });

  it('requires three later recalls at widening intervals and rejects repeated taps', () => {
    const rescued = recordRescue({}, 'egg', 10);
    expect(reviewProgress(rescued, [], 10)).toEqual({ ready: [], total: 1, mastered: 0, next: 11 });
    expect(reviewWord(rescued, 'egg', true, 10)).toBe(rescued);
    const one = reviewWord(rescued, 'egg', true, 11);
    expect(one.egg).toEqual({ recalls: 1, due: 14 });
    expect(reviewWord(one, 'egg', true, 11)).toBe(one);
    const two = reviewWord(one, 'egg', true, 14);
    expect(two.egg).toEqual({ recalls: 2, due: 21 });
    const complete = reviewWord(two, 'egg', true, 21);
    expect(reviewProgress(complete, [], 999)).toEqual({ ready: [], total: 1, mastered: 1, next: null });
    expect(reviewWord(complete, 'egg', false, 22)).toBe(complete);
    expect(rescued.egg).toEqual({ recalls: 0, due: 11 });
  });

  it('retains progress after a break or a reveal, spacing from the actual attempt', () => {
    const first = reviewWord(recordRescue({}, 'cat', 1), 'cat', true, 50);
    expect(first.cat).toEqual({ recalls: 1, due: 53 });
    const shown = reviewWord(first, 'cat', false, 78);
    expect(shown.cat).toEqual({ recalls: 1, due: 79 });
    expect(reviewWord(shown, 'cat', true, 78)).toBe(shown);
    expect(reviewWord(shown, 'cat', true, 79).cat).toEqual({ recalls: 2, due: 86 });
  });

  it('orders ready words oldest first, holding a new miss back until rescued', () => {
    const words = recordRescue(recordRescue(recordRescue({}, 'tower', 8), 'apple', 7), 'cat', 1);
    expect(reviewProgress(words, ['cat'], 20).ready).toEqual(['apple', 'tower']);
    const again = recordRescue(words, 'cat', 20);
    expect(reviewProgress(again, [], 20).ready).toEqual(['apple', 'tower']);
    expect(reviewProgress(again, [], 21).ready).toEqual(['apple', 'tower', 'cat']);
    const refresher = recordRescue({ cat: { recalls: 3, due: null } }, 'cat', 20);
    expect(reviewWord(refresher, 'cat', true, 21).cat).toEqual({ recalls: 3, due: null });
  });

  it('retains valid progress from a transfer without importing arbitrary prompts or bad dates', () => {
    const good = { letter: { recalls: 2, due: 45 }, apple: { recalls: 3, due: null } };
    expect(loadReviews({ ...good, qzxxx: { recalls: 0, due: 1 }, cat: { recalls: -1, due: 1 },
      egg: { recalls: 1, due: null }, tower: { recalls: 4, due: null }, book: { recalls: 1, due: 3.2 },
      tree: { recalls: 1, due: 'today' }, banana: null, constructor: { recalls: 2, due: 1 } })).toEqual(good);
  });
});

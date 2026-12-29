import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { recordRescue, reviewWord, type RescueReviews } from '../rescueReview';
import { HomeReview } from './Rescue';

function shortcut(reviews: RescueReviews, today: number, rescue: string[] = []) {
  return renderToStaticMarkup(createElement(HomeReview, { today, reviews, rescue, onReview: () => {} }));
}

it('waits until tomorrow, hides the answer and steps aside after a review', () => {
  const reviews = recordRescue({}, 'apple', 15);
  expect(shortcut(reviews, 15)).toBe('');
  expect(shortcut(reviews, 16)).toContain('Review 1 rescued word');
  expect(shortcut(reviews, 16)).not.toMatch(/apple/i);
  expect(shortcut(reviews, 16, ['apple'])).toBe('');
  const remembered = reviewWord(reviews, 'apple', true, 16);
  expect(shortcut(remembered, 18)).toBe('');
  expect(shortcut(remembered, 19)).toContain('Review 1 rescued word');
});

it('offers at most a single short round even after several missed days', () => {
  const reviews = ['apple', 'tower', 'egg', 'cat'].reduce<RescueReviews>(
    (s, word) => recordRescue(s, word, 10), {},
  );
  expect(shortcut(reviews, 45)).toContain('Review 3 rescued words');
  expect(shortcut(reviews, 45, ['apple', 'egg'])).toContain('Review 2 rescued words');
});

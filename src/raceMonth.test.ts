import { it, expect } from 'vitest';
import { raceMonth } from './raceMonth';

it('keeps tied best scores, completed zeroes and unplayed days distinct', () => {
  const month = raceMonth({ 1:2, 2:7, 4:7, 5:0, 6:16 }, [2,3,4,5,6], 5);
  expect(Array.from(month.scores)).toEqual([[2,7],[4,7],[5,0]]);
  expect(month).toMatchObject({ total:14, best:7, average:'4.7' });
});
it('reports no average for a blank month and ignores bad scores', () => {
  expect(raceMonth({ 1:-1, 2:NaN, 3:2.5 }, [1,2,3], 5).average).toBeNull();
  expect(raceMonth({ 1:0 }, [1,2], 2).average).toBe('0.0');
});

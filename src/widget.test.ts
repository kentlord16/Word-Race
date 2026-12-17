import { describe, expect, it } from 'vitest';
import { widgetState } from './widget';

const top = { floors: 7, top: true, powers: 0 };

describe('widget summary', () => {
  it('shows a streak waiting on today', () => {
    const s = widgetState({ history: { 8: top, 9: top }, shields: 1, dailyTower: null }, 10);
    expect(s).toMatchObject({ day: 10, streak: 2, shields: 1, floors: 0, done: false, top: false, prizeIn: 1 });
    expect(s.week).toEqual([0, 0, 0, 0, 2, 2, 0]);
  });

  it('follows today’s climb as it goes', () => {
    const tower = { day: 10, boards: [{ word: 'cat', solved: true, guesses: 2 }, { word: 'dove', solved: true, guesses: 3 }], guesses: [], powers: [], boost: { swept: [], revealed: [] } as never, done: false };
    const s = widgetState({ history: {}, shields: 0, dailyTower: tower }, 10);
    expect(s).toMatchObject({ floors: 2, done: false, top: false, streak: 0, prizeIn: 3 });
  });

  it('marks a topped day', () => {
    const s = widgetState({ history: { 9: top, 10: top }, shields: 0, dailyTower: null }, 10);
    expect(s).toMatchObject({ streak: 2, done: true, top: true, floors: 7, prizeIn: 1 });
    expect(s.week.slice(-2)).toEqual([2, 2]);
  });
});

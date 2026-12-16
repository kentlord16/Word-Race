import { describe, expect, it } from 'vitest';
import type { Result } from './game';
import { MISSIONS, MISSIONS_PER_DAY, addToMissions, defOf, freshMissions, isDone, missionsFor } from './missions';

const b = (word: string, solved: boolean, extra: object = {}) => ({ word, solved, guesses: 3, ...extra });
const race = (boards: ReturnType<typeof b>[], extra: Partial<Result> = {}): Result => ({ kind: 'race', seed: 's', minutes: 3, powers: [], boards, ...extra });

describe('daily missions', () => {
  it('picks three different missions per day, the same for everyone', () => {
    for (let day = 1; day < 60; day++) {
      const list = missionsFor(day);
      expect(list).toHaveLength(MISSIONS_PER_DAY);
      expect(new Set(list.map((m) => m.id)).size).toBe(MISSIONS_PER_DAY);
      for (const m of list) expect(defOf(m.id).goals).toContain(m.goal);
    }
    expect(missionsFor(5)).toEqual(missionsFor(5));
    const days = new Set(Array.from({ length: 30 }, (_, d) => missionsFor(d).map((m) => m.id).join()));
    expect(days.size).toBeGreaterThan(10);
  });

  it('measures games', () => {
    const r = race([b('crane', true, { combo: 2, chest: 20, guesses: 1 }), b('vintage', true, { guesses: 2 }), b('fuzzy', false)]);
    const m = (id: string) => MISSIONS.find((x) => x.id === id)!.measure(r);
    expect([m('words'), m('combo'), m('long'), m('chests'), m('quick'), m('pure'), m('race'), m('floor'), m('levels')]).toEqual([2, 2, 1, 1, 2, 0, 2, 0, 0]);
  });

  it('counts Tower City levels cleared and three-star clears', () => {
    const boards = [b('cat', true), b('lamp', true), b('crane', true)];
    const level = (extra: Partial<Result>): Result => ({ kind: 'tower', seed: 'lvl4', minutes: null, powers: [], boards, level: 4, floors: [3, 4, 5], ...extra });
    const m = (id: string, r: Result) => MISSIONS.find((x) => x.id === id)!.measure(r);
    expect([m('levels', level({ stars: 3 })), m('three-stars', level({ stars: 3 })), m('three-stars', level({ stars: 2 }))]).toEqual([1, 1, 0]);
    expect(m('levels', level({ floors: [3, 4, 5, 6], stars: 0 }))).toBe(0);
  });

  it('adds progress, caps it at the goal, and reports what a game completed', () => {
    const day = 3;
    const list = missionsFor(day);
    let state = freshMissions(day);
    const big = race(Array.from({ length: 20 }, () => b('xxxxxxx', true, { combo: 3, chest: 10, guesses: 1 })), { kind: 'tower' });
    const [after, completed] = addToMissions(state, big);
    state = after;
    list.forEach((m, i) => expect(state.progress[i]).toBeLessThanOrEqual(m.goal));
    expect(completed.every((i) => isDone(state, i))).toBe(true);
    const [, again] = addToMissions(state, big);
    expect(again).toEqual([]); // already done
  });
});

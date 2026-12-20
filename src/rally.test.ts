import { describe, expect, it } from 'vitest';
import type { Result } from './game';
import { advanceRally, claimRally, rallyProgress, rallyReady, type RallyState } from './rally';
import { load } from './store';

const tower: Result = { kind: 'tower', seed: 'a', minutes: null, boards: [{ word: 'cat', guesses: 3, solved: true }], powers: [] };
const race: Result = { ...tower, kind: 'race', minutes: 3, boards: [{ word: 'ocean', guesses: 4, solved: true }] };
const day = 300;
const after = (...games: Result[]) => games.reduce<RallyState | null>((r, game) => advanceRally(r, game, day), null);
const save = (...games: Result[]) => ({ ...load(), rally: after(...games), coins: 42 });

describe('Daily rally', () => {
  it('counts rounds, not individual boards, and pays the pair in either order', () => {
    const multi = { ...race, boards: [...race.boards, ...race.boards, ...race.boards] };
    expect(rallyProgress(after(multi), day).coins).toBe(10);
    expect(rallyProgress(after(multi, tower), day).coins).toBe(30);
    expect(rallyProgress(after(tower, multi), day).coins).toBe(30);
    expect(rallyProgress(after(race, tower, race), day)).toMatchObject({ complete: true, coins: 65 });
  });

  it('lets players collect in any order, with an idempotent payout', () => {
    const first = claimRally(save(tower), day);
    expect(first.coins).toBe(52);
    const third = claimRally({ ...first, rally: afterClaim(first.rally, tower, tower) }, day);
    expect(third.coins).toBe(87);
    expect(rallyReady(third.rally, day)).toBe(false);
    const both = claimRally({ ...third, rally: advanceRally(third.rally, race, day) }, day);
    expect(both.coins).toBe(107);
    expect(claimRally(both, day)).toBe(both);
    expect(claimRally(save(tower, race, tower), day).coins).toBe(both.coins);
  });

  it('starts clean on old saves, malformed data and a new day', () => {
    const full = save(tower, race, race);
    expect(rallyReady(full.rally, day)).toBe(true);
    expect(claimRally(full, day + 1)).toBe(full);
    expect(advanceRally(full.rally, tower, day + 1)).toEqual({ day: day + 1, race: 0, tower: 1, claimed: [] });
    expect(rallyReady(undefined, day)).toBe(false);
    expect(rallyReady({ day, tower: 1 } as RallyState, day)).toBe(false);
  });

  it('excludes early exits, inactivity and skipped words, including exits after solves', () => {
    const skip = { word: 'ocean', guesses: 2, solved: false };
    const progress = after(
      { ...race, endedEarly: true }, { ...tower, gaveUp: true }, { ...race, boards: [] },
      { ...tower, daily: day, boards: [...tower.boards, { word: 'milk', guesses: 3, solved: false }] },
      { ...race, boards: [skip, skip] }, { ...tower, boards: [{ ...skip, guesses: 0 }] },
    );
    expect(rallyProgress(progress, day).earned).toHaveLength(0);
  });

  it('accepts a real loss, including a level with a reduced guess allowance', () => {
    const miss = { word: 'ocean', guesses: 6, solved: false };
    const progress = after(
      { ...race, boards: [miss] },
      { ...tower, level: 10, boards: [{ ...miss, guesses: 4 }] },
    );
    expect(rallyProgress(progress, day).coins).toBe(30);
  });
});

function afterClaim(rally: RallyState | null, ...games: Result[]) {
  return games.reduce((r, game) => advanceRally(r, game, day), rally);
}

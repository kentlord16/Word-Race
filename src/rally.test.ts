import { describe, expect, it } from 'vitest';
import type { Result } from './game';
import { advanceRally, claimRally, rallyAlbum, rallyProgress, rallyReady, settleRally, type RallyState } from './rally';
import { RALLY_STYLES } from './towerStyles';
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

describe('Weekly rally styles', () => {
  const first = RALLY_STYLES[0];
  const start = () => ({ ...load(), rally: null as RallyState | null, owned: ['tower-sorbet'], towerStyle: 'tower-sorbet' });
  type Player = ReturnType<typeof start>;
  const play = (saved: Player, date: number, ...games: Result[]) =>
    games.reduce((s, result) => ({ ...s, ...settleRally(s, result, date) }), saved);
  const full = (s: Player, date: number) => play(s, date, tower, race, tower);
  const progress = (s: Player, date: number) => rallyAlbum(s.rally, s.owned, date);

  it('counts earned stamps, independently of when or whether coins are claimed', () => {
    const a = play(start(), 1, tower, tower);
    expect(progress(a, 1).stamps).toBe(1);
    const b = claimRally(a, 1);
    expect(progress(b, 1).stamps).toBe(1);
    // A third round in the other mode completes two goals at once.
    const c = play(b, 1, race, race, tower);
    expect(progress(c, 1).stamps).toBe(3);
    expect(rallyProgress(c.rally, 1).coins).toBe(55);
    const d = play(c, 2, { ...tower, gaveUp: true }, { ...race, endedEarly: true }, { ...race, boards: [] });
    expect(progress(d, 2).stamps).toBe(3);
    expect(d.owned).toEqual(a.owned);
  });

  it('lights seven floors across missed days and week boundaries without expiring', () => {
    const firstTwo = full(full(start(), 6), 8);
    expect(progress(firstTwo, 27)).toMatchObject({ stamps: 6, style: first, unlocked: false });
    const won = play(firstTwo, 27, tower);
    expect(progress(won, 27)).toMatchObject({ stamps: 7, style: first, unlocked: true });
    expect(won.owned).toEqual(['tower-sorbet', first.id]);
    expect(won.towerStyle).toBe('tower-sorbet');
    expect(won.coins).toBe(firstTwo.coins);
    expect(rallyProgress(won.rally, 27).coins).toBe(10);
  });

  it('unlocks one permanent style a week, leaves daily coins intact and starts the next on Monday', () => {
    const won = play(full(full(start(), 1), 2), 3, tower);
    let sunday = won;
    for (let date = 4; date <= 7; date++) sunday = full(sunday, date);
    expect(sunday.owned).toEqual(won.owned);
    expect(rallyProgress(sunday.rally, 7).coins).toBe(65);
    expect(progress(sunday, 8)).toMatchObject({ stamps: 0, style: RALLY_STYLES[1], unlocked: false });
    const monday = full(sunday, 8);
    expect(progress(monday, 8).stamps).toBe(3);
    expect(play(full(monday, 9), 10, race).owned).toContain(RALLY_STYLES[1].id);
  });

  it('credits pre-upgrade stamps once and rejects corrupted album progress', () => {
    const old = { ...start(), rally: after(tower, race) };
    expect(progress(old, day).stamps).toBe(2);
    expect(progress(play(old, day + 3, tower), day + 3).stamps).toBe(3);
    expect(progress(play(old, day, tower), day).stamps).toBe(3);
    const corrupt = { ...old, rally: { ...old.rally!, album: { stamps: 500 } } };
    expect(progress(corrupt, day).stamps).toBe(0);
    expect(play(corrupt, day, tower).owned).toEqual(old.owned);
  });

  it('never duplicates a style, even after collecting the entire set', () => {
    let s = start();
    for (let date = 1; date <= RALLY_STYLES.length * 7 + 14; date++) s = full(s, date);
    expect(s.owned).toEqual(['tower-sorbet', ...RALLY_STYLES.map((style) => style.id)]);
    expect(progress(s, 100)).toMatchObject({ unlocked: true, collected: true, stamps: 7 });
  });
});

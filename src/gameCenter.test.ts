import { describe, expect, it } from 'vitest';
import { BADGES, NO_STATS } from './badges';
import { LEADERBOARDS, achievementId, changes, report } from './gameCenter';

const blank = { stats: NO_STATS, solved: 0, best: {}, bestStreak: 0 };

describe('Game Center', () => {
  it('uses IDs Game Center accepts, one per badge and leaderboard', () => {
    const ids = [...Object.values(LEADERBOARDS).map((l) => l.id), ...BADGES.map((b) => achievementId(b.id))];
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9._]+$/);
    expect(new Set(ids).size).toBe(ids.length);
    expect(achievementId('streak-7')).toBe('wordtower.badge.streak_7');
  });

  it('sends nothing for a brand-new player', () => {
    expect(report(blank)).toEqual({ scores: [], achievements: [] });
  });

  it('reports bests and badge progress', () => {
    const r = report({
      ...blank,
      solved: 250,
      bestStreak: 5,
      best: { climb: { solved: 20, guesses: 60 }, 'race-3': { solved: 6, guesses: 20 } },
      city: { stars: 12, cleared: 5, bosses: 0, hotBest: 2 },
    });
    expect(r.scores).toEqual([
      { leaderboard: LEADERBOARDS.climb.id, score: 20 },
      { leaderboard: LEADERBOARDS.streak.id, score: 5 },
      { leaderboard: LEADERBOARDS.race3.id, score: 6 },
      { leaderboard: LEADERBOARDS.stars.id, score: 12 },
      { leaderboard: LEADERBOARDS.words.id, score: 250 },
    ]);
    const pct = Object.fromEntries(r.achievements.map((a) => [a.id, a.percent]));
    expect(pct[achievementId('words-100')]).toBe(100);
    expect(pct[achievementId('words-500')]).toBe(50);
    expect(pct[achievementId('streak-7')]).toBe(71);
    expect(pct[achievementId('climb-14')]).toBe(100);
    expect(pct[achievementId('first-win')]).toBeUndefined();
  });

  it('only sends what went up', () => {
    const now = { scores: [{ leaderboard: 'a', score: 5 }, { leaderboard: 'b', score: 3 }], achievements: [{ id: 'x', percent: 50 }, { id: 'y', percent: 100 }] };
    expect(changes(now, { a: 5, b: 2, x: 50 })).toEqual({ scores: [{ leaderboard: 'b', score: 3 }], achievements: [{ id: 'y', percent: 100 }] });
  });
});

import { describe, expect, it } from 'vitest';
import { summarize } from './screens/CloudRestore';

describe('iCloud restore card', () => {
  it('sums up a save worth bringing back', () => {
    const json = JSON.stringify({ games: 40, xp: 5000, coins: 1234, history: { 10: { floors: 7, top: true, powers: 0 }, 11: { floors: 7, top: true, powers: 1 } } });
    const s = summarize(json)!;
    expect(s.games).toBe(40);
    expect(s.coins).toBe(1234);
    expect(s.streak).toBe(2);
    expect(s.level).toBeGreaterThan(1);
  });
  it('skips saves with nothing in them', () => {
    expect(summarize(JSON.stringify({ games: 0, coins: 100 }))).toBeNull();
    expect(summarize('{}')).toBeNull();
    expect(summarize('nope')).toBeNull();
  });
});

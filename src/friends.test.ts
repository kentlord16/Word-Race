import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Challenge, encodeChallenge } from './game';
import { friendRanks, linkError, pastedScore, readFriends, saveFriend } from './friends';

const c: Challenge = { daily: 42, seed: 'tower42', kind: 'tower', minutes: null, solved: 5, guesses: 19, name: 'Lee' };
let raw: string | null;
beforeEach(() => {
  raw = null;
  vi.stubGlobal('localStorage', { getItem: () => raw, setItem: (_: string, v: string) => { raw = v; } });
});
afterEach(() => vi.unstubAllGlobals());
describe('Today’s friends', () => {
  it('keeps modes apart and starts fresh with the next daily', () => {
    expect(saveFriend(c, 'tower', 42, '')).toBe('');
    expect(saveFriend({ ...c, kind: 'race', minutes: 3, seed: 'day42', splits: [1,2,3,4,5] }, 'race', 42, '')).toBe('');
    expect(readFriends(42).race).toEqual([{ name: 'Lee', solved: 5, guesses: 19, splits: [1,2,3,4,5] }]);
    expect(readFriends(42).tower).toHaveLength(1);
    expect(readFriends(43).tower).toEqual([]);
    expect(raw).not.toContain('seed');
  });
  it('upgrades older final-score links with real timing only, and discards invalid local splits', () => {
    const race = { ...c, kind: 'race', minutes: 3, seed: 'day42' } as const;
    saveFriend(race, 'race', 42, '');
    expect(readFriends(42).race[0].splits).toBeUndefined();
    saveFriend({ ...race, splits: [1,2,3,4,50] }, 'race', 42, '');
    expect(readFriends(42).race[0].splits).toEqual([1,2,3,4,50]);
    raw = raw!.replace('50]', '2]');
    expect(readFriends(42).race[0].splits).toBeUndefined();
  });
  it('excludes unnamed, self, random, different course, expired and invalid links', () => {
    for (const changes of [{ name: '' }, { name: ' me ' }, { random: true }, { endless: true }, { seed: 'abc' }, { daily: 41 }, { solved: 8 }])
      expect(linkError({ ...c, ...changes }, 'tower', 42, 'Me')).toBeTruthy();
    expect(pastedScore('A challenge!\nhttps://example.test/#'+encodeChallenge(c)+'\nTry it!')).toEqual(c);
    expect(pastedScore('not a score')).toBeNull();
  });
  it('only keeps the best for each nickname and shares ranks using the normal tiebreak', () => {
    for (const name of ['Lee', 'lee', 'Jo', 'Sam']) saveFriend({ ...c, name }, 'tower', 42, '');
    saveFriend({ ...c, name: 'JO', guesses: 17 }, 'tower', 42, '');
    saveFriend({ ...c, name: 'Lee', guesses: 25 }, 'tower', 42, '');
    const ranks = friendRanks({ solved: 4, guesses: 4 }, readFriends(42).tower);
    expect(ranks.map(x => x.rank)).toEqual([1,2,2,4]);
    expect(ranks[3].mine).toBe(true);
  });
  it('ignores broken local data and caps the list per mode', () => {
    raw = '{"day":42,"tower":[null,{},{"name":2}]}';
    expect(readFriends(42).tower).toEqual([]);
    for (let i=0; i<30; i++) saveFriend({ ...c, name: 'A'+i }, 'tower', 42, '');
    expect(readFriends(42).tower).toHaveLength(24);
  });
});

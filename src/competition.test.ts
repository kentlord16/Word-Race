import { describe, expect, it, vi, afterEach } from 'vitest';
import { type Challenge, type Result, decodeChallenge, encodeChallenge, NO_BOOST } from './game';
import { eligibleSprint, opponentFor, recordOf } from './competition';
import { load, save } from './store';
import { settleGame } from './settlement';

const sprint: Result = {
  seed: 'abc123', kind: 'race', minutes: 3,
  powers: ['extra'], elapsedMs: 180000,
  boards: [
    { word: 'stone', guesses: 2, solved: true, at: 17000 },
    { word: 'apple', guesses: 3, solved: false, at: 35000 },
    { word: 'plank', guesses: 4, solved: true, at: 90000 },
  ],
};
const day = 35;
const daily = { ...sprint, seed: 'day35', daily: day };
const challenge: Challenge = { name: 'Sam', kind: 'race', ...recordOf(daily), daily: day };

afterEach(() => vi.unstubAllGlobals());

describe('competition', () => {
  it('posts only counts and split times from eligible sprints', () => {
    expect(recordOf(sprint)).toEqual({ seed: 'abc123', minutes: 3, solved: 2, guesses: 6, splits: [17000, 90000] });
    expect(eligibleSprint(sprint)).toBe(true);
    for (const run of [daily, { ...sprint, endedEarly: true }, { ...sprint, minutes: 5 as const },
      { ...sprint, boards: [] }, { ...sprint, boards: sprint.boards.map(b => ({ ...b, at: 190000 })) }])
      expect(eligibleSprint(run)).toBe(false);
  });

  it('links stay small and round-trip actual timings without words or online identity', () => {
    const link = encodeChallenge({ ...challenge, random: true });
    expect(link).not.toMatch(/stone|plank|random/);
    expect(decodeChallenge(link)).toEqual(challenge);
    const plain = 'c=day35&m=3&s=2&g=6';
    expect(decodeChallenge(plain)?.daily).toBe(day);
    for (const end of ['&d=36', '&p=1', '&p=4.1', '&p=2.2', '&p=1.zzzz', '&p=3.%20', '&t=tower'])
      expect(decodeChallenge(plain + end)).toBeNull();
    expect(decodeChallenge('c=abc123&m=3&s=1&g=3&d=35')).toBeNull();
    expect(decodeChallenge('c=tower35&t=climb&s=3&g=12')).toBeNull();
  });

  it('keeps the real best as a ghost even when a later round was weaker', () => {
    const before = load();
    const {updated} = settleGame(before, sprint, null, day, 0);
    const after = settleGame(updated, { ...sprint, boards: sprint.boards.slice(0,1) }, null, day, 0).updated;
    expect(opponentFor(after, 'next12', 3, null)).toMatchObject({ source: 'best', solved: 2, splits: [17000, 90000] });
    expect(opponentFor(after, 'day35', 3, null).source).toBe('pace');
    expect(opponentFor(after, 'day35', 3, challenge).source).toBe('friend');
    expect(opponentFor(after, 'next12', 5, null).source).toBe('pace');
  });

  it('restores a daily race and opponent without keeping a stale checkpoint or replacing a quick sprint', () => {
    let stored = JSON.stringify({dailyRace: {day: 34, solved: 3}});
    vi.stubGlobal('localStorage', { getItem: () => stored, setItem: (_: string, data: string) => { stored = data; } });
    const previous = load();
    expect(previous.dailyRace).toEqual({day: 34, solved: 3});
    expect(previous.rally).toBeNull();
    expect(previous.raceSplits).toEqual({});
    save({ ...previous, lastSprint: sprint, dailyRaceHeld: { day, boards: [], boost: NO_BOOST, guesses: [], powers: [], elapsedMs: 10000, draft: 'so' } });
    expect(load().dailyRaceHeld?.draft).toBe('so');
    const {updated} = settleGame(load(), daily, challenge, day, 0);
    save(updated);
    const saved = load();
    expect(saved.dailyRace?.result).toEqual(daily);
    expect(saved.dailyRace?.opponent?.label).toBe('Sam');
    expect(saved.dailyRaceHeld).toBeNull();
    expect(saved.lastSprint).toEqual(sprint);
    expect(saved.rally?.race).toBe(1);
  });
});

it('preserves the matched run for sharing again and keeps the friend list clean', () => {
  const {updated} = settleGame(load(), sprint, {
    ...challenge, name: 'Rival', daily: undefined, seed: sprint.seed, random: true,
  }, day, 0);
  expect(updated.lastSprintOpponent).toMatchObject({source: 'player', solved: 2, splits: [17000, 90000]});
  expect(updated.rivals).toEqual({});
});

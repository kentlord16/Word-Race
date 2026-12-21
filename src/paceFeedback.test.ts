import { describe, expect, it } from 'vitest';
import { paceFeedback, wordMarkers } from './paceFeedback';
import { racePace, type RaceOpponent } from './racePace';

const replay: RaceOpponent = { label: 'Sam', source: 'friend', solved: 3, splits: [30000, 60000, 90000] };
const view = (solved: number, ms: number, opponent = replay) => paceFeedback(solved, opponent, ms, 180000);

describe('race checkpoints', () => {
  it('uses completed words for the margin, even as the car moves between them', () => {
    expect(view(0, -1).cue).toMatchObject({ caption: 'target', value: '3' });
    expect(view(2, 45000)).toMatchObject({ position: 1.5, other: 1, cue: { caption: 'ahead', value: '1' } });
    expect(view(1, 45000).cue).toMatchObject({ caption: 'to lead', value: '1' });
    expect(view(1, 60000).cue).toMatchObject({ caption: 'to catch', value: '1' });
    expect(view(3, 90000).cue).toMatchObject({ caption: 'to pass', value: '1' });
    expect(view(3, 180001).cue.caption).toBe('level');
  });

  it('counts down only within ten seconds of losing a tie and avoids ticking live announcements', () => {
    for (const source of ['friend', 'best', 'player'] as const) {
      const race = (ms: number, n = 1) => view(n, ms, { ...replay, source });
      expect(race(49999).cue.window).toBeUndefined();
      expect(race(50000).cue).toMatchObject({ value: '10s', window: 1 });
      expect(race(55500).cue).toMatchObject({ value: '5s', window: 0.45 });
      expect(race(59999).cue.value).toBe('1s');
      expect(race(50000).description).toBe(race(59999).description);
      expect(race(60000).cue.window).toBeUndefined();
      for (const n of [0, 2]) expect(race(55000, n).cue.window).toBeUndefined();
    }
  });

  it('uses the seeded practice pace and leaves the final countdown to the race clock', () => {
    for (const minutes of [3, 5] as const) {
      const duration = minutes * 60000;
      const pace = racePace(minutes, 'sam');
      const first = pace.splits![0];
      expect(paceFeedback(0, pace, first - 1000, duration).cue.value).toBe('1s');
      const last = { ...replay, solved: 1, splits: [duration - 100] };
      expect(paceFeedback(0, last, duration - 10000, duration).cue.window).toBeUndefined();
    }
  });

  it('keeps a missing or invalid replay stationary and never invents timing', () => {
    for (const splits of [undefined, [], [30000, 60000], [10000, 5000, 90000]]) {
      const rival = { ...replay, splits };
      expect(view(0, 25000, rival)).toMatchObject({ moving: false, position: 3, cue: { caption: 'target' } });
      expect(view(1, 55000, rival).cue).toMatchObject({ caption: 'to catch', value: '2' });
      expect(view(3, 85000, rival).cue.window).toBeUndefined();
    }
    expect(view(0, 500, { ...replay, solved: 0, splits: [] }).cue.caption).toBe('to pass');
  });

  it('leaves room for the finish flag and limits the markers on long races', () => {
    expect(wordMarkers(0, 5)).toEqual([1, 2, 3, 4]);
    expect(wordMarkers(6, 4)).toEqual([1, 2, 3, 5]);
    expect(wordMarkers(0, 0)).toEqual([]);
    expect(wordMarkers(0, 99)).toHaveLength(8);
  });
});

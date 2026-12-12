import { describe, expect, it } from 'vitest';
import { planReminders } from './reminders';
import { load } from './store';
import { dailyNumber } from './game';

const base = () => ({ ...load(), history: {}, city: { stars: {}, lives: 5, nextAt: 0 } });

describe('reminders', () => {
  it("nudge for today's tower in the evening, or tomorrow's once it's done", () => {
    const morning = new Date(2026, 11, 12, 9, 0).getTime();
    const [r] = planReminders(base(), morning);
    expect(new Date(r.at).getHours()).toBe(18);
    expect(new Date(r.at).getDate()).toBe(12);
    const day = dailyNumber(new Date(morning));
    const done = { ...base(), dailyTower: { day, boards: [], guesses: [], powers: [], boost: { revealed: [], swept: [], extra: false }, done: true } };
    expect(new Date(planReminders(done, morning)[0].at).getDate()).toBe(13);
  });

  it('warn about a streak at risk, and say when lives are full', () => {
    const noon = new Date(2026, 11, 12, 12, 0).getTime();
    const day = dailyNumber(new Date(noon));
    const s = {
      ...base(),
      history: { [day - 1]: { floors: 7, top: true, powers: 0 } },
      city: { stars: {}, lives: 3, nextAt: noon + 60_000 },
    };
    const ids = planReminders(s, noon).map((r) => r.id);
    expect(ids).toEqual([1, 2, 3]);
    const full = planReminders(s, noon).find((r) => r.id === 3)!;
    expect(full.at).toBe(noon + 60_000 + 20 * 60_000);
  });
});

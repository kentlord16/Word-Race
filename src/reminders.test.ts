import { describe, expect, it } from 'vitest';
import { planReminders, reminderAskDue, REMINDER_ASK } from './reminders';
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
    expect(full.body).toContain('Level 1 is ready');
    const hot = planReminders({ ...s, city: { ...s.city, stars: { 1: 3, 2: 2 }, streak: 2 } }, noon).find((r) => r.id === 3)!;
    expect(hot.body).toContain('Level 3 is ready, and your 2-level hot streak');
  });

  it('warns only when skipping tonight really would lose the streak', () => {
    const now = new Date(2026, 11, 12, 12).getTime();
    const day = dailyNumber(new Date(now));
    const win = { floors: 7, top: true, powers: 0 };
    const s = { ...base(), history: { [day - 1]: win } };
    const ids = (shields: number) => planReminders({ ...s, shields }, now).map(r => r.id);
    expect(ids(2)).toEqual([1]);
    expect(ids(1)).toEqual([1]);
    expect(ids(0)).toEqual([1, 2]);
    const done = { ...s, history: { ...s.history, [day]: win }, dailyTower: {
      day, boards: [], guesses: [], powers: [], boost: { revealed: [], swept: [], extra: false }, done: true,
    } };
    expect(planReminders(done, now).map(r => r.id)).toEqual([1]);
    expect(planReminders(done, now)[0].title).toContain('3-day streak prize');
    expect(planReminders(s, new Date(2026, 11, 12, 21).getTime()).map(r => r.id)).toEqual([1]);
  });

  it('does not promise a prize tomorrow that depends on playing tonight', () => {
    const now = new Date(2026, 11, 12, 20).getTime();
    const day = dailyNumber(new Date(now));
    const history = Object.fromEntries([1, 2, 3, 4, 5, 6].map(i => [day - i, { floors: 7, top: true, powers: 0 }]));
    const [daily, risk] = planReminders({ ...base(), history, shields: 0 }, now);
    expect(new Date(daily.at).getDate()).toBe(13);
    expect(daily.title + daily.body).not.toContain('streak');
    expect(risk.body).toContain('7-day prize');
    const protectedPlan = planReminders({ ...base(), history, shields: 1 }, now);
    expect(protectedPlan).toHaveLength(1);
    expect(protectedPlan[0].title).toContain('7-day streak prize');
  });

  it('mention a streak prize one climb away', () => {
    const noon = new Date(2026, 11, 12, 12, 0).getTime();
    const day = dailyNumber(new Date(noon));
    const six = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [day - n, { floors: 7, top: true, powers: 0 }]));
    const [daily, risk] = planReminders({ ...base(), history: six }, noon);
    expect(daily.title).toContain('7-day streak prize');
    expect(daily.body).toContain('100 coins and a streak shield');
    expect(risk.body).toContain('7-day prize');
    const five = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [day - n, { floors: 7, top: true, powers: 0 }]));
    expect(planReminders({ ...base(), history: five }, noon)[0].title).toBe("Today's tower is up 🏗️");
  });
});

describe('asking about reminders', () => {
  const ok = { permission: 'prompt', enabled: true, asks: 0, lastDay: 0, today: 30 };
  it('asks before the system prompt has been used', () => {
    expect(reminderAskDue(ok)).toBe(true);
  });
  it('never asks once the system has an answer, or with reminders off', () => {
    expect(reminderAskDue({ ...ok, permission: 'granted' })).toBe(false);
    expect(reminderAskDue({ ...ok, permission: 'denied' })).toBe(false);
    expect(reminderAskDue({ ...ok, permission: 'unavailable' })).toBe(false);
    expect(reminderAskDue({ ...ok, enabled: false })).toBe(false);
  });
  it('asks again only after a week, and at most twice', () => {
    expect(reminderAskDue({ ...ok, asks: 1, lastDay: 30 - REMINDER_ASK.gapDays + 1 })).toBe(false);
    expect(reminderAskDue({ ...ok, asks: 1, lastDay: 30 - REMINDER_ASK.gapDays })).toBe(true);
    expect(reminderAskDue({ ...ok, asks: REMINDER_ASK.maxAsks })).toBe(false);
  });
});

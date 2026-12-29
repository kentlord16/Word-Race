// Local reminders for the native app: no server needed. Planned fresh from the
// saved state whenever it changes, then handed to the phone's scheduler.
import { LIFE_REFILL_MS, MAX_LIVES, livesNow } from './campaign';
import { dailyNumber, streakOf } from './game';
import { streakPrizeFor } from './rewards';
import type { Saved } from './store';

export interface Reminder {
  id: number;
  at: number;
  title: string;
  body: string;
}

const at = (base: Date, dayOffset: number, hour: number, minute = 0) =>
  new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, minute).getTime();

/**
 * What to remind the player about from `now`:
 * - 6:30pm: today's tower, if it isn't done (tomorrow's if it is);
 * - 9pm: an unprotected streak at risk if today's tower isn't done;
 * - when lives are full again, if Tower City is waiting on them.
 */
export function planReminders(saved: Saved, now: number): Reminder[] {
  const date = new Date(now);
  const today = dailyNumber(date);
  const doneToday = saved.dailyTower?.day === today && saved.dailyTower.done;
  const streak = streakOf(saved.history, today);
  const out: Reminder[] = [];

  // Keep tonight's prize separate from tomorrow's. If the player doesn't
  // return before midnight, only a shield can carry an unfinished day.
  const prize = streak > 0 ? streakPrizeFor(streak + 1) : null;
  const prizeText = prize ? `${prize.coins} coins${prize.shields ? ' and a streak shield' : ''}` : '';

  const tomorrow = doneToday || at(date, 0, 18, 30) <= now;
  const dailyAt = at(date, tomorrow ? 1 : 0, 18, 30);
  const protectedDay = saved.shields > 0;
  const dailyStreak = tomorrow && !doneToday && !protectedDay ? 0 : streak;
  const dailyPrize = dailyStreak ? prize : null;
  out.push({
    id: 1,
    at: dailyAt,
    title: dailyPrize ? `🎁 A ${dailyPrize.days}-day streak prize is waiting` : "Today's tower is up 🏗️",
    body: dailyPrize
      ? `Reach the top today for ${prizeText}.`
      : dailyStreak > 0
        ? `Keep your ${dailyStreak}-day streak going: 7 floors, 3 to 9 letters.`
        : '7 floors, 3 to 9 letters. How high can you climb?',
  });

  const riskAt = at(date, 0, 21, 0);
  if (streak > 0 && !doneToday && !protectedDay && riskAt > now) {
    out.push({
      id: 2,
      at: riskAt,
      title: `🔥 Your ${streak}-day streak ends at midnight`,
      body: prize ? `There's still time: top today's tower for your ${prize.days}-day prize.` : "There's still time to climb today's tower.",
    });
  }

  const { lives, nextAt } = livesNow(saved.city, now);
  if (lives < MAX_LIVES && nextAt) {
    const full = nextAt + (MAX_LIVES - lives - 1) * LIFE_REFILL_MS;
    let next = 1;
    while (saved.city.stars[next]) next++;
    const hot = saved.city.streak ?? 0;
    out.push({
      id: 3,
      at: full,
      title: 'Your lives are full ❤️',
      body: hot > 0 ? `Level ${next} is ready, and your ${hot}-level hot streak is still burning.` : `Tower City is waiting. Level ${next} is ready.`,
    });
  }
  return out;
}

/**
 * The game's own "remind me?" card comes before the system prompt (which can
 * only be shown once): after a daily tower, at most twice, a week apart.
 */
export const REMINDER_ASK = { maxAsks: 2, gapDays: 7 };

export function reminderAskDue(o: { permission: string; enabled: boolean; asks: number; lastDay: number; today: number }): boolean {
  return o.permission === 'prompt' && o.enabled && o.asks < REMINDER_ASK.maxAsks && o.today - o.lastDay >= REMINDER_ASK.gapDays;
}

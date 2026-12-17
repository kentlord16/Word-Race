// Past towers: every daily tower stays playable after its day, from the calendar.
// A catch-up climb never touches the streak (that belongs to the day itself); it
// fills the day in on the calendar, and a month with every day topped is a full month.
import { type DayResult, dailyNumber } from './game';

/** One catch-up a day is free; any more cost this many coins. */
export const PAST_PRICE = 50;

/** The best catch-up climb of a past day. */
export interface PastResult {
  floors: number;
  top: boolean;
}

/** Whether a day's tower has been topped, on the day or later. */
export const toppedOn = (day: number, history: Record<number, DayResult>, past: Record<number, PastResult>) =>
  !!history[day]?.top || !!past[day]?.top;

/** Whether a past day's tower can be climbed now: it's gone by and isn't topped yet. */
export const pastOpen = (day: number, today: number, history: Record<number, DayResult>, past: Record<number, PastResult>) =>
  day >= 1 && day < today && !toppedOn(day, history, past);

/** What starting a catch-up costs: nothing if today's free one is unused. */
export const pastCost = (freeDay: number, today: number) => (freeDay === today ? PAST_PRICE : 0);

/** Past days still to top, newest first. */
export function pastToClimb(today: number, history: Record<number, DayResult>, past: Record<number, PastResult>): number[] {
  const days: number[] = [];
  for (let d = today - 1; d >= 1; d--) if (pastOpen(d, today, history, past)) days.push(d);
  return days;
}

/** Keep the better of two climbs of the same day: the top, else the higher. */
export const keepBest = (old: PastResult | undefined, now: PastResult): PastResult =>
  !old || now.top || (!old.top && now.floors > old.floors) ? now : old;

/** The daily numbers in a calendar month (days before the first daily are left out). */
export function monthDays(year: number, month: number): number[] {
  const last = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) => dailyNumber(new Date(year, month, i + 1))).filter((d) => d >= 1);
}

/** Calendar months, every day gone by and topped (catch-ups count). */
export function fullMonths(history: Record<number, DayResult>, past: Record<number, PastResult>, today: number): number {
  let n = 0;
  // Walk the months from the first daily (November 2026) to this one.
  for (let y = 2026, m = 10; ; m++) {
    if (m === 12) {
      y++;
      m = 0;
    }
    const days = monthDays(y, m);
    if (!days.length || days[0] > today) break;
    if (days[days.length - 1] <= today && days.every((d) => toppedOn(d, history, past))) n++;
  }
  return n;
}

/** The date of a daily number (#1 is 16 Nov 2026). */
export const dayDate = (day: number) => new Date(2026, 10, 15 + day);

/** How far a day's calendar month is filled in: towers topped (on the day or caught up) of its days. */
export function monthProgress(day: number, history: Record<number, DayResult>, past: Record<number, PastResult>) {
  const d = dayDate(day);
  const days = monthDays(d.getFullYear(), d.getMonth());
  return { month: d.getMonth(), year: d.getFullYear(), days: days.length, topped: days.filter((n) => toppedOn(n, history, past)).length };
}

/** Topped catch-up climbs. */
export const pastTops = (past: Record<number, PastResult>) => Object.values(past).filter((p) => p.top).length;

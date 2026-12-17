// The Home Screen and Lock Screen widget (iPhone): today's tower, the streak and the last week.
// The game writes this small summary whenever it changes; the widget (ios/App/WordTowerWidget)
// reads it and works out the rest by the date, so it stays right after midnight without the app.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { DAILY_FLOORS, type DayResult, scoreOf, streakOf } from './game';
import { nextStreakPrize } from './rewards';
import type { Saved } from './store';

export interface WidgetState {
  /** The daily number this was written on. */
  day: number;
  streak: number;
  shields: number;
  /** Today's climb: floors built, whether it's over, whether it reached the top. */
  floors: number;
  done: boolean;
  top: boolean;
  /** The last 7 days, oldest first, ending today: 2 topped, 1 played or shielded, 0 not played. */
  week: number[];
  /** Days to the next streak prize, counting today's climb. */
  prizeIn: number;
  floorsTotal: number;
}

const mark = (r: DayResult | undefined) => (r?.top ? 2 : r ? 1 : 0);

export function widgetState(saved: Pick<Saved, 'history' | 'shields' | 'dailyTower'>, today: number): WidgetState {
  const tower = saved.dailyTower?.day === today ? saved.dailyTower : null;
  const r = saved.history[today];
  const streak = streakOf(saved.history, today);
  // Until today's top, the next prize counts today's climb as one of the days to go.
  const next = nextStreakPrize(streak);
  return {
    day: today,
    streak,
    shields: saved.shields,
    floors: tower ? scoreOf(tower).solved : (r?.floors ?? 0),
    done: !!tower?.done || !!r,
    top: !!r?.top,
    week: Array.from({ length: 7 }, (_, i) => mark(saved.history[today - 6 + i])),
    prizeIn: next.days - streak,
    floorsTotal: DAILY_FLOORS,
  };
}

interface HomeWidgetPlugin {
  update(o: { state: string }): Promise<void>;
}

const plugin = registerPlugin<HomeWidgetPlugin>('HomeWidget');
let last = '';

/** Hand the widget the latest summary (iPhone app only; only when it changed). */
export function updateWidget(saved: Saved, today: number) {
  if (Capacitor.getPlatform() !== 'ios') return;
  const state = JSON.stringify(widgetState(saved, today));
  if (state === last) return;
  last = state;
  void plugin.update({ state }).catch(() => {});
}

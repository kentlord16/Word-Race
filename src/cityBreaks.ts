/** The game day is the same local puzzle day used by Daily Tower. */
export const CITY_GAP = 15 * 60_000;
export type CityPace = { first: number | null; day: number; wins: number; seen: boolean; shown: number };
export function readPace(p?: Partial<CityPace>): CityPace {
  const valid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  const count = (n: unknown) => valid(n) ? n : 0;
  return {
    first: valid(p?.first) ? p.first : null,
    seen: p?.seen === true, day: count(p?.day), wins: count(p?.wins), shown: Math.min(2, count(p?.shown)),
  };
}

export function playDay(p: CityPace, day: number): CityPace {
  if (p.first === null) return { ...p, first: day, day, wins: 0, shown: 0 };
  return day > p.day ? { ...p, day, wins: 0, shown: 0 } : p;
}

// Call once per settled City win. A missed opportunity is never queued.
export function cityWin(p: CityPace, day: number, now: number, lastAt: number,
  protectedPlay: boolean, ready: boolean) {
  const state = playDay(p, day);
  const wins = state.wins + 1;
  const due = ready && !protectedPlay && state.first !== null && day > state.first &&
    day === state.day && wins % 3 === 0 && state.shown < 2 && now - lastAt >= CITY_GAP;
  return { pace: { ...state, wins, shown: state.shown + Number(due) }, due };
}

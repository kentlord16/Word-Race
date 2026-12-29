import type { Saved } from './store';
import { DAILY_FLOORS, goalOf, scoreOf, type DayResult, type Result } from './game';
import { armOf } from './experiments';

/** First visit only. Never hide a saved climb, restore, gift, or incoming challenge. */
export function firstClimb(s: Saved, linked: boolean) {
  if (linked || s.games) return null;
  if (s.cityHeld) return s.cityHeld.level === 1 && !s.dailyTower && !s.dailyRaceHeld && !s.anytimeTower && !s.climb && !s.pastTower ? 'city' : null;
  if (s.dailyTower || s.anytimeTower || s.climb || s.pastTower ||
      s.dailyRace || s.dailyRaceHeld || s.welcomeGift || s.seenTutorial || Object.keys(s.city.stars).length || !s.city.lives) return null;
  return armOf(s.installId, 'first_game');
}

/** Stop short of putting weekly rewards ahead of a player's first two games. */
export const showGoals = (games: number) => games >= 3;

/** Carry a near miss into a fresh, unranked tower. Never change an existing save or a friend's rules. */
export function nextGoal(result: Result, held: boolean) {
  if (held || result.kind !== 'tower' || result.level || result.endless || result.past || result.gaveUp) return undefined;
  const { solved } = scoreOf(result);
  return solved > 0 && solved < goalOf(result) && solved < DAILY_FLOORS ? solved + 1 : undefined;
}

/** A genuine personal win can end below the top. Keep full wins and quits distinct. */
export function goalHeadline(result: Result, target?: number) {
  if (!target || !nextGoal(result, false)) return null;
  const { solved } = scoreOf(result);
  if (solved < target) return null;
  return solved === target ? 'You reached your goal!' : 'You beat your goal!';
}

/** A small step up from yesterday, calculated locally. A skipped or protected day adds no target. */
export function dailyGoal(previous?: DayResult) {
  if (!previous || previous.top || previous.shielded) return undefined;
  const n = previous.floors;
  return Number.isInteger(n) && n > 0 && n < DAILY_FLOORS ? n + 1 : undefined;
}

/** A short, personal line under the score, based only on this player's climb. */
export function highlight(result: Result, target?: number): string | null {
  if (result.kind !== 'tower') return null;
  const solved = result.boards.filter(b => b.solved);
  if (target && solved.length > target) {
    const extra = solved.length - target;
    return `Goal reached · ${extra} floor${extra === 1 ? '' : 's'} higher!`;
  }
  if (target && solved.length === target) return `Goal reached · floor ${target} cleared!`;
  const first = solved.filter(b => b.guesses === 1);
  if (first.length > 1) return `${first.length} words on the first try!`;
  if (first.length === 1) return `${first[0].word.toUpperCase()} on the first try!`;
  // Give a quick solve on a long word its own moment. Prefer fewer guesses,
  // then the longer word. Sort a new array so the tower stays in build order.
  const standout = solved
    .filter(b => b.word.length >= 7 && (b.guesses === 2 || b.guesses === 3))
    .sort((a, b) => a.guesses - b.guesses || b.word.length - a.word.length)[0];
  if (standout) return `${standout.word.toUpperCase()} in ${standout.guesses} guesses!`;
  const longest = solved.reduce((n,b) => Math.max(n, b.word.length), 0);
  if (longest >= 6) return `You cracked a ${longest}-letter word!`;
  return null;
}

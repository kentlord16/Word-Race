import { LEVEL_COUNT } from './campaign';
import { type Minutes, type Result, goalOf, scoreOf, shieldMissedDays } from './game';
import { WELCOME_BACK_COINS } from './rewards';
import type { AnytimeTower, Saved } from './store';

/** Deal with missed days once, regardless of how the player returns. */
export function arrive(saved: Saved, day: number): Saved {
  if (saved.lastSeen >= day) return saved;
  const [history, shields] = shieldMissedDays(saved.history, day, saved.shields);
  const away = saved.lastSeen ? day - saved.lastSeen : 0;
  const welcomeGift = away >= 3 ? WELCOME_BACK_COINS : saved.welcomeGift;
  return { ...saved, history, shields, welcomeGift, lastSeen: day };
}

export const resumeFloor = (held: AnytimeTower) => scoreOf(held).solved + 1;

export function nextTower(held: AnytimeTower | null, seed: () => string) {
  return { seed: held?.seed ?? seed(), challenge: held?.challenge ?? null, resumed: !!held };
}

export function replayLabel(result: Result, held: AnytimeTower | null, morePast: boolean, minutes: Minutes) {
  if (result.level) {
    if (scoreOf(result).solved < goalOf(result)) return 'Try again';
    return result.level === LEVEL_COUNT ? 'Sky Climb' : 'Next level';
  }
  if (result.endless) return 'Climb again';
  if (result.past && morePast) return 'Past towers';
  if (result.kind === 'race') return result.daily ? `${minutes}-min race` : 'Play again';
  if (held) return `Resume floor ${resumeFloor(held)}`;
  return result.daily ? 'Anytime tower' : 'New tower';
}

// A predictable daily alongside the rotating missions. All three stamps pay
// independently, so someone who only likes one mode can still earn two.
import { baseGuesses, type Result } from './game';
import type { Saved } from './store';
import { weekOf } from './events';
import { RALLY_STYLES } from './towerStyles';

export const ALBUM_GOAL = 7;
interface Album {
  stamps: number;
  unlocked?: { id: string; day: number };
}

export interface RallyState {
  day: number;
  tower: number;
  race: number;
  claimed: ('first' | 'both' | 'three')[];
  /** Unlike the daily coins, an unfinished collection tower never expires. */
  album?: Album;
  /** At most three distinct quick solves in finished rounds today. */
  gems?: string[];
}

type RallySave = RallyState | null | undefined;

function currentRally(rally: RallySave, day: number): RallyState {
  if (
    rally?.day !== day ||
    !Number.isInteger(rally.tower) || rally.tower < 0 ||
    !Number.isInteger(rally.race) || rally.race < 0 ||
    !Array.isArray(rally.claimed)
  ) return { day, tower: 0, race: 0, claimed: [] };
  return rally;
}

export function advanceRally(saved: RallySave, result: Result, today: number): RallyState {
  const rally = currentRally(saved, today);
  // A genuine loss counts, including a Tower City level with a lower guess
  // cap. In a Race, skipping the word can also put a board in the results.
  if (result.gaveUp || result.endedEarly) return rally;
  // A reload during the give-up reveal can leave just the failed board in
  // an old daily save. A normal fall would use the whole guess allowance.
  if (result.daily && result.kind === 'tower' && result.boards.some((b) => !b.solved && b.guesses < baseGuesses(b.word.length))) return rally;
  const played = result.boards.some((b) =>
    b.solved || (result.level ? b.guesses > 0 : b.guesses >= baseGuesses(b.word.length)),
  );
  if (!played) return rally;
  return { ...rally, [result.kind]: Math.min(3, rally[result.kind] + 1) };
}

export function rallyProgress(saved: RallySave, today: number) {
  const rally = currentRally(saved, today);
  const rounds = rally.tower + rally.race;
  const both = rally.tower > 0 && rally.race > 0;
  const steps = [
    { id: 'first', label: '1 round', coins: 10, done: rounds > 0 },
    { id: 'both', label: 'Tower + Race', coins: 20, done: both },
    { id: 'three', label: '3 rounds', coins: 35, done: rounds >= 3 },
  ] as const;
  const earned = steps.filter((s) => s.done);
  const available = earned.filter((s) => !rally.claimed.includes(s.id));
  const coins = available.reduce((sum, s) => sum + s.coins, 0);
  const complete = earned.length === steps.length;
  let hint = 'Finish a round. Solve a word or use all its guesses.';
  if (complete) hint = 'All three stamps earned!';
  else if (both) hint = `One more round for ${steps[2].coins} coins!`;
  else if (rounds) hint = `Finish a ${rally.tower ? 'Race' : 'Tower'} for ${steps[1].coins} coins.`;
  return { rally, steps, earned, coins, complete, hint };
}

export const rallyReady = (saved: RallySave, today: number) => rallyProgress(saved, today).coins > 0;

/** Pay every outstanding stamp together, even if the player waited to collect. */
export function claimRally(saved: Saved, today: number): Saved {
  const { rally, earned, coins } = rallyProgress(saved.rally, today);
  if (!coins) return saved;
  return { ...saved, rally: { ...rally, claimed: earned.map((s) => s.id) }, coins: saved.coins + coins };
}

/** The active style stays the same through missed days and new weeks. After
 * finishing a style the next one starts on Monday. Owned styles are permanent. */
export function rallyAlbum(rally: RallySave, owned: string[], today: number) {
  const album = rally?.album;
  const win = album?.unlocked;
  const next = RALLY_STYLES.find((s) => !owned.includes(s.id));
  const last = win && Number.isInteger(win.day) && owned.includes(win.id)
    ? RALLY_STYLES.find((s) => s.id === win.id)
    : undefined;
  if (!next || (win && last && weekOf(win.day) === weekOf(today))) {
    const style = last ?? RALLY_STYLES[RALLY_STYLES.length - 1];
    return { style, stamps: ALBUM_GOAL, unlocked: true, collected: !next };
  }

  let stamps = 0;
  if (!album && rally && Number.isInteger(rally.day) && rally.day <= today) {
    // The last day's stamps on a pre-collection save count, even if claimed.
    stamps = rallyProgress(rally, rally.day).earned.length;
  } else if (album && !win && Number.isInteger(album.stamps) && album.stamps >= 0 && album.stamps < ALBUM_GOAL) {
    stamps = album.stamps;
  }
  return { style: next, stamps, unlocked: false, collected: false };
}

/** Stamp credit comes from play itself. Collecting coins, retries with no new
 * stamp, and re-opening the game cannot increment the collection. */
export function settleRally(saved: Pick<Saved, 'rally' | 'owned'>, result: Result, today: number) {
  const before = rallyProgress(saved.rally, today);
  const next = advanceRally(saved.rally, result, today);
  const gain = rallyProgress(next, today).earned.length - before.earned.length;
  const { style, stamps, unlocked } = rallyAlbum(saved.rally, saved.owned, today);
  if (unlocked) {
    return { rally: { ...next, album: saved.rally?.album }, owned: saved.owned };
  }
  const count = Math.min(ALBUM_GOAL, stamps + gain);
  const won = count === ALBUM_GOAL;
  const album: Album = { stamps: count, ...(won && { unlocked: { id: style.id, day: today } }) };
  return {
    rally: { ...next, album },
    owned: won ? [...saved.owned, style.id] : saved.owned,
  };
}

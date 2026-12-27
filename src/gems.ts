import type { Board, Boost } from './game';
import type { RallyState } from './rally';

export const GEM_GOAL = 3;
export const GEM_REWARD = 25;

/** Only a quick solve with no power-up used on this word earns a gem.
 * Previously saved boards lack the marker and cannot pay retroactively. */
export function gemSolve(used: number, boost: Boost) {
  return used > 0 && used <= 3 && !boost.extra && !boost.revealed.length && !boost.swept.length;
}

/** Share this exact calculation between the in-round preview and final payout. */
export function gemProgress(saved: RallyState | null | undefined, day: number, boards: Board[] = []) {
  const found = new Set<string>();
  if (saved?.day === day && Array.isArray(saved.gems)) {
    for (const w of saved.gems.slice(0, GEM_GOAL))
      if (typeof w === 'string' && /^[a-z]{3,12}$/.test(w)) found.add(w);
  }
  const before = found.size;
  let justFound = false;
  for (const b of boards) {
    if (found.size === GEM_GOAL) break;
    if (b.gem && b.solved && b.guesses > 0 && b.guesses <= 3 && !found.has(b.word)) {
      found.add(b.word);
      justFound = b === boards[boards.length - 1];
    }
  }
  return {
    words: [...found], count: found.size, justFound,
    pay: before < GEM_GOAL && found.size === GEM_GOAL ? GEM_REWARD : 0,
  };
}

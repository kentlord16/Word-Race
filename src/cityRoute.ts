import { LEVEL_COUNT, STAR_CHEST, levelFor, starChest } from './campaign';

/** Stop at the first gap, including on older saves. A cleared map ends on the final boss. */
export function unlockedLevel(stars: Record<number, number>) {
  let n = 1;
  while (n < LEVEL_COUNT && stars[n]) n++;
  return n;
}

/** Zero means a chest is waiting. Once the last one is claimed there's no target left. */
export function starsToChest(total: number, opened: number) {
  const { stars, ready } = starChest(total, opened);
  if (ready) return 0;
  return total >= 3 * LEVEL_COUNT ? null : STAR_CHEST - stars;
}

/**
 * A useful optional replay. Prefer a level that could finish a nearly full chest,
 * then fewer floors, no twist and a shorter top word. Ties favour the latest win.
 * Never suggest a locked level or one that already has all three stars.
 */
export function suggestedReplay(stars: Record<number, number>, missing: number | null) {
  let best: number | null = null;
  let rank = Infinity;
  for (let n = unlockedLevel(stars); n > 0; n--) {
    if (stars[n] !== 1 && stars[n] !== 2) continue;
    const { lengths, twist } = levelFor(n);
    const canFinish = missing === 2 && stars[n] === 1;
    const score = (canFinish ? -1000 : 0) + lengths.length * 100 + (twist === 'none' ? 0 : 10) + Math.max(...lengths);
    if (score < rank) {
      best = n;
      rank = score;
    }
  }
  return best;
}

/** Show the clean-solve target as a whole number of guesses, across all floors. */
export function guessesForStars(floors: number, stars: 2 | 3) {
  return Math.floor(floors * (stars === 2 ? 4.5 : 3.5));
}

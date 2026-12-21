import type { Board } from './game';

/** A board is recorded before the final animation finishes. Recover that
 * animation from the board itself, without scoring the word a second time. */
export function climbReveal(boards: readonly Board[], goal?: number, oneShot?: boolean): 'top' | 'fell' | null {
  const last = boards[boards.length - 1];
  if (!last) return null;
  if (!last.solved) return oneShot && !last.forgiven ? 'fell' : null;
  return goal && boards.filter(b => b.solved).length >= goal ? 'top' : null;
}

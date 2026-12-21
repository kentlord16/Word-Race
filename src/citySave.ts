import { LEVEL_COUNT, levelFor } from './campaign';
import type { Progress } from './Play';

export type CitySave = Progress & { level: number; words: string; free: boolean; boosted: boolean };

/** A level is paid for on entry. The paid run survives an interruption, including its original refund rule. */
export function readCitySave(value: unknown): CitySave | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as CitySave;
  if (!Number.isInteger(s.level) || s.level < 1 || s.level > LEVEL_COUNT ||
      typeof s.free !== 'boolean' || typeof s.boosted !== 'boolean' || typeof s.words !== 'string' ||
      !Array.isArray(s.boards) || !Array.isArray(s.guesses) || !Array.isArray(s.powers) ||
      (s.bought !== undefined && !Array.isArray(s.bought)) ||
      !Array.isArray(s.boost?.revealed) || !Array.isArray(s.boost.swept)) return null;
  const { lengths } = levelFor(s.level);
  const letters = (w: string) => typeof w === 'string' && /^[a-z]+$/.test(w);
  let solved = 0;
  for (const board of s.boards) {
    if (!board || !letters(board.word) || board.word.length !== lengths[solved] || typeof board.solved !== 'boolean') return null;
    if (board.solved) solved++;
  }
  if (!s.guesses.every(w => letters(w) && w.length === lengths[solved])) return null;
  return s;
}

// Rivals: everyone whose challenge you've answered, with your record against
// them. Kept on the phone, keyed by the name on their links.
import { type Challenge, type Score, compareScores } from './game';

export interface Rival {
  name: string;
  wins: number;
  losses: number;
  ties: number;
  /** Day number of the last game against them. */
  last: number;
}

export type Rivals = Record<string, Rival>;

export const MAX_RIVALS = 30;

const keyOf = (name: string) => name.trim().toLowerCase();

/** Your record against a friend, if you've played them. (Own keys only: a friend called "constructor" is fine.) */
export const rivalOf = (rivals: Rivals, name: string | undefined): Rival | undefined => {
  const key = keyOf(name ?? '');
  return key && Object.prototype.hasOwnProperty.call(rivals, key) ? rivals[key] : undefined;
};

/** Record a finished challenge against a named friend (unnamed challenges aren't tracked). */
export function addRival(rivals: Rivals, challenge: Challenge, score: Score, day: number): Rivals {
  const name = challenge.name?.trim();
  if (!name) return rivals;
  const key = keyOf(name);
  const cur = rivalOf(rivals, name) ?? { name, wins: 0, losses: 0, ties: 0, last: day };
  const c = compareScores(score, challenge);
  const next: Rivals = { ...rivals, [key]: { ...cur, name, last: day, wins: cur.wins + (c > 0 ? 1 : 0), losses: cur.losses + (c < 0 ? 1 : 0), ties: cur.ties + (c === 0 ? 1 : 0) } };
  // Keep the most recent rivals only.
  const keys = Object.keys(next);
  if (keys.length <= MAX_RIVALS) return next;
  const oldest = keys.sort((a, b) => next[a].last - next[b].last)[0];
  const { [oldest]: _, ...rest } = next;
  return rest;
}

/** Most recently played first. */
export const rivalList = (rivals: Rivals) => Object.values(rivals).sort((a, b) => b.last - a.last || b.wins + b.losses - (a.wins + a.losses));

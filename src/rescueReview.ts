import { ANSWERS } from './words/answers';

/** A correct recall on three separate days completes a word. The spacing is
 * a game design choice. Untouched words wait as long as the player wants. */
const GAPS = [1, 3, 7];
export const RECALL_GOAL = GAPS.length;
export type RescueReviews = Record<string, { recalls: number; due: number | null }>;

const known = (word: string) => ANSWERS[word.length]?.includes(word) === true;

/** Older saves have no review history. Never infer it from misses or the book. */
export function loadReviews(raw: unknown): RescueReviews {
  const reviews: RescueReviews = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return reviews;
  for (const [word, entry] of Object.entries(raw)) {
    if (!known(word) || !entry || typeof entry !== 'object') continue;
    const { recalls, due } = entry;
    if (!Number.isInteger(recalls) || recalls < 0 || recalls > RECALL_GOAL) continue;
    if (due === null ? recalls !== RECALL_GOAL : !Number.isSafeInteger(due)) continue;
    reviews[word] = { recalls, due };
  }
  return reviews;
}

/** Completing Word Rescue starts the first gap. Rescuing a missed word again
 * sets up a refresher without taking any earlier successful recalls away. */
export function recordRescue(reviews: RescueReviews, word: string, today: number): RescueReviews {
  if (!known(word)) return reviews;
  return { ...reviews, [word]: { recalls: reviews[word]?.recalls ?? 0, due: today + GAPS[0] } };
}

/** Words keep their place after a reveal. Repeated submissions
 * can't move a word two steps in a day, even if the review was long overdue. */
export function reviewWord(reviews: RescueReviews, word: string, remembered: boolean, today: number): RescueReviews {
  const card = reviews[word];
  if (!card || card.due == null || card.due > today) return reviews;
  const recalls = Math.min(RECALL_GOAL, card.recalls + (remembered ? 1 : 0));
  const due = !remembered ? today + GAPS[0] : recalls === RECALL_GOAL ? null : today + GAPS[recalls];
  return { ...reviews, [word]: { recalls, due } };
}

/** A word missed again belongs to Rescue until the player clears it. */
export function reviewProgress(reviews: RescueReviews, misses: string[], today: number) {
  const held = new Set(misses);
  const ready: string[] = [];
  let mastered = 0;
  let next = Infinity;
  let total = 0;
  for (const [word, row] of Object.entries(reviews)) {
    if (held.has(word)) continue;
    total++;
    if (row.recalls === RECALL_GOAL) mastered++;
    if (row.due == null) continue;
    if (row.due <= today) ready.push(word);
    else next = Math.min(next, row.due);
  }
  ready.sort((a, b) => reviews[a].due! - reviews[b].due!);
  return { ready, mastered, total, next: Number.isFinite(next) ? next : null };
}

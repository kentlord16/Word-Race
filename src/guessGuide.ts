import type { Mark } from './game';
import { ANSWERS } from './words/answers';

export interface GuideClue {
  letters: string;
  mark: Mark;
  hint: string;
}

/** Read every tile from left to right. A dark duplicate may be an extra copy. */
export function guessAnnouncement(guess: string, marks: readonly Mark[]): string {
  const word = guess.toUpperCase();
  const clues = marks.map((mark, i) => {
    const matched = marks.some((m, j) => word[i] === word[j] && m !== 'miss');
    const hint = mark === 'hit' ? 'right spot' : mark === 'near' ? 'wrong spot' : matched ? 'extra copy' : 'not in word';
    return `${word[i]} ${hint}`;
  });
  return `${word}: ${clues.join(', ')}`;
}

/**
 * Use the player's own last guess for coaching. No access to the answer or
 * hidden positions. A repeated letter marked as a miss may still be present.
 */
export function guessGuide(guess: string, marks: readonly Mark[], opening = false): GuideClue[] {
  const letters = [...guess.toUpperCase()];
  const clues: GuideClue[] = [];
  const matches = (ch: string) => letters.filter((l, i) => l === ch && marks[i] !== 'miss').length;
  const absent = [...new Set(letters.filter(ch => !matches(ch)))];
  if (marks.every(mark => mark === 'miss')) {
    // Only the opening guess starts with the whole pool. Count each word once,
    // even when several of its letters have been ruled out.
    if (opening) {
      const pool = ANSWERS[guess.length] ?? [];
      const eliminated = absent.map(ch => ch.toLowerCase());
      const out = pool.filter(word => eliminated.some(ch => word.includes(ch))).length;
      if (out) return [{ letters: absent.join(''), mark: 'miss', hint: `ruled out ${out} ${out === 1 ? 'word' : 'words'}. Try new letters.` }];
    }
    return [{ letters: absent.join(''), mark: 'miss', hint: absent.length === 1 ? 'is out. Try new letters.' : 'are out. Try new letters.' }];
  }
  const hit = marks.indexOf('hit');
  if (hit >= 0) clues.push({ letters: letters[hit], mark: 'hit', hint: 'stays' });
  const near = marks.findIndex((mark, i) => mark === 'near' && letters[i] !== letters[hit]);
  if (near >= 0) clues.push({ letters: letters[near], mark: 'near', hint: 'moves' });
  else if (marks.includes('near')) clues.push({ letters: letters[hit], mark: 'near', hint: 'also goes elsewhere' });
  const extra = letters.find((ch, i) => marks[i] === 'miss' && matches(ch) > 0);
  if (extra) clues.push({ letters: extra, mark: 'miss', hint: 'extra copy' });
  else if (absent.length) clues.push({ letters: absent[0], mark: 'miss', hint: 'is out' });
  return clues;
}

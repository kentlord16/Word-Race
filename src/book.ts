// The word book: every word you've solved, kept with the day you first solved it.
import type { Board } from './game';

/** Word → day number it was first solved. */
export type Book = Record<string, number>;

const has = (book: Book, w: string) => Object.prototype.hasOwnProperty.call(book, w);

/** Fold a game's solved words in. `fresh` lists the ones the book didn't have, in play order. */
export function addToBook(book: Book, boards: Board[], day: number): { book: Book; fresh: string[] } {
  const fresh: string[] = [];
  for (const b of boards) {
    const w = b.word.toLowerCase();
    if (b.solved && !has(book, w) && !fresh.includes(w)) fresh.push(w);
  }
  if (!fresh.length) return { book, fresh };
  return { book: { ...book, ...Object.fromEntries(fresh.map((w) => [w, day])) }, fresh };
}

/** How many words of each length the book holds, shortest first. */
export function countsByLength(book: Book): [number, number][] {
  const counts = new Map<number, number>();
  for (const w of Object.keys(book)) counts.set(w.length, (counts.get(w.length) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]);
}

/** The book's words, newest first (then A to Z), optionally only one length. */
export function bookWords(book: Book, length?: number): string[] {
  return Object.keys(book)
    .filter((w) => !length || w.length === length)
    .sort((a, b) => book[b] - book[a] || a.localeCompare(b));
}

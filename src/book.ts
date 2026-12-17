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

// --- Milestones: filling the book pays out, a little more each page. ---

const PAGES = [10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000];

/** The book sizes that pay a prize, in order, up to and including `upTo` (every 500 past 1,000). */
function pagesUpTo(upTo: number): number[] {
  const out = PAGES.filter((m) => m <= upTo);
  for (let m = 1500; m <= upTo; m += 500) out.push(m);
  return out;
}

/** The next book size that pays, after `size` words. */
export function nextBookPage(size: number): number {
  return PAGES.find((m) => m > size) ?? (Math.floor(size / 500) + 1) * 500;
}

/** The last book size that paid, at or below `size` (0 before the first). */
export function lastBookPage(size: number): number {
  const pages = pagesUpTo(size);
  return pages.length ? pages[pages.length - 1] : 0;
}

/** Coins for filling the book to `page` words. */
export const bookPrize = (page: number) => (page <= 10 ? 20 : page <= 25 ? 30 : page <= 50 ? 50 : page <= 100 ? 75 : page <= 200 ? 100 : page <= 500 ? 150 : 250);

/** The prize pages passed going from `before` to `after` words. */
export const pagesCrossed = (before: number, after: number) => pagesUpTo(after).filter((m) => m > before);

import { describe, expect, it } from 'vitest';
import { addToBook, bookPrize, bookWords, countsByLength, lastBookPage, nextBookPage, pagesCrossed } from './book';

const b = (word: string, solved = true) => ({ word, solved, guesses: 3 });

describe('word book', () => {
  it('adds solved words once, keeping the first day', () => {
    const one = addToBook({}, [b('cat'), b('crane', false), b('tower')], 10);
    expect(one.fresh).toEqual(['cat', 'tower']);
    expect(one.book).toEqual({ cat: 10, tower: 10 });
    const two = addToBook(one.book, [b('CAT'), b('atom'), b('atom')], 12);
    expect(two.fresh).toEqual(['atom']);
    expect(two.book).toEqual({ cat: 10, tower: 10, atom: 12 });
  });

  it('returns the same book when nothing is new', () => {
    const book = { cat: 1 };
    expect(addToBook(book, [b('cat'), b('dog', false)], 5).book).toBe(book);
  });

  it("isn't fooled by words that are object keys", () => {
    expect(addToBook({}, [b('constructor')], 1).fresh).toEqual(['constructor']);
  });

  it('lists newest first and counts by length', () => {
    const book = { cat: 1, atom: 3, dog: 3, tower: 2 };
    expect(bookWords(book)).toEqual(['atom', 'dog', 'tower', 'cat']);
    expect(bookWords(book, 3)).toEqual(['dog', 'cat']);
    expect(countsByLength(book)).toEqual([
      [3, 2],
      [4, 1],
      [5, 1],
    ]);
  });

  it('pays at each page of the book, and keeps going past 1,000', () => {
    expect(nextBookPage(0)).toBe(10);
    expect(nextBookPage(10)).toBe(25);
    expect(nextBookPage(999)).toBe(1000);
    expect(nextBookPage(1000)).toBe(1500);
    expect(nextBookPage(1720)).toBe(2000);
    expect(lastBookPage(9)).toBe(0);
    expect(lastBookPage(26)).toBe(25);
    expect(lastBookPage(1600)).toBe(1500);
    expect(pagesCrossed(8, 27)).toEqual([10, 25]);
    expect(pagesCrossed(10, 24)).toEqual([]);
    expect(pagesCrossed(990, 1501)).toEqual([1000, 1500]);
    expect(bookPrize(10)).toBe(20);
    expect(bookPrize(100)).toBe(75);
    expect(bookPrize(1500)).toBe(250);
  });
});

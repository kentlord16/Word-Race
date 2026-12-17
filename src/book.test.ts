import { describe, expect, it } from 'vitest';
import { addToBook, bookWords, countsByLength } from './book';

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
});

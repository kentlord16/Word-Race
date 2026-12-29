import { expect, it } from 'vitest';
import { guessAnnouncement, guessGuide } from './guessGuide';
import { scoreGuess } from './game';
import { ANSWERS } from './words/answers';

it('credits the first dark row using only visible clues, once per possible word', () => {
  const cat = guessGuide('cat', scoreGuess('cat', 'dog'), true);
  expect(cat).toEqual([{ letters: 'CAT', mark: 'miss', hint: 'ruled out 127 words. Try new letters.' }]);
  expect(guessGuide('cat', scoreGuess('cat', 'sun'), true)).toEqual(cat);
  const out = ANSWERS[3].filter(w => /s|e/.test(w)).length;
  expect(guessGuide('see', scoreGuess('see', 'cat'), true)[0]).toMatchObject({
    letters: 'SE', hint: `ruled out ${out} words. Try new letters.`,
  });
  expect(guessGuide('cat', scoreGuess('cat', 'dog'))[0].hint).not.toContain('127');
  const mixed = scoreGuess('see', 'hen');
  expect(guessGuide('see', mixed, true)).toEqual(guessGuide('see', mixed));
});

it('uses the actual letters a new player just uncovered', () => {
  expect(guessGuide('cat', scoreGuess('cat', 'cod'))).toEqual([
    { letters: 'C', mark: 'hit', hint: 'stays' },
    { letters: 'A', mark: 'miss', hint: 'is out' },
  ]);
  expect(guessGuide('tap', scoreGuess('tap', 'tea'))[1]).toEqual({ letters: 'A', mark: 'near', hint: 'moves' });
});

it('never tells a player to drop a letter when only the extra copy missed', () => {
  expect(guessGuide('seeds', scoreGuess('seeds', 'speak'))).toEqual([
    { letters: 'S', mark: 'hit', hint: 'stays' },
    { letters: 'E', mark: 'miss', hint: 'extra copy' },
  ]);
  expect(guessGuide('eek', scoreGuess('eek', 'eye'))[1].hint).toBe('also goes elsewhere');
  expect(guessAnnouncement('see', scoreGuess('see', 'hen'))).toBe('SEE: S not in word, E right spot, E extra copy');
});

it('summarises all misses without repeating letters', () => {
  expect(guessGuide('see', scoreGuess('see', 'cat'))).toEqual([
    { letters: 'SE', mark: 'miss', hint: 'are out. Try new letters.' },
  ]);
});

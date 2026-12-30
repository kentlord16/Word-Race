import { expect, it } from 'vitest';
import blockedGuesses from '../scripts/blocked-guesses.txt?raw';
import { guessProblem, loadLength } from './dictionary';
import { ANSWERS } from './words/answers';

it('protects turns while a dictionary loads and always permits the answer', async () => {
  expect(guessProblem('sun', [], 'sun', false)).toBeNull();
  expect(guessProblem('qzx', [], 'sun', false)).toMatch(/try again/);
  await loadLength(3);
  expect(guessProblem('qzx', [], 'sun', false)).toMatch(/word list/);
  expect(guessProblem('cat', [], 'sun', false)).toBeNull();
});

it('protects the last turn from duplicate guesses and preserves hard mode', async () => {
  await loadLength(3);
  expect(guessProblem('cat', ['cat'], 'car', false)).toMatch(/Already/);
  expect(guessProblem('cat', ['cat'], 'car', true)).toMatch(/Already/);
  expect(guessProblem('dog', ['cat'], 'car', true)).toBeTruthy();
  expect(guessProblem('do', [], 'car', false)).toMatch(/letters/);
});

it('rejects exact exclusions like other unknown guesses in both modes', async () => {
  for (const word of blockedGuesses.trim().split(/\s+/)) {
    const answers = ANSWERS[word.length];
    expect(answers).not.toContain(word);
    await loadLength(word.length);
    for (const hard of [false, true]) {
      expect(guessProblem(word, [], answers[0], hard)).toBe('Not in our word list');
    }
  }
});

it('keeps reviewed exceptions and longer words playable', async () => {
  for (const word of ['slut', 'whore', 'spice', 'spicy', 'suspicion', 'retardant']) {
    await loadLength(word.length);
    expect(guessProblem(word, [], ANSWERS[word.length][0], false)).toBeNull();
  }
});

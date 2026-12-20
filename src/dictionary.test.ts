import { expect, it } from 'vitest';
import { guessProblem, loadLength } from './dictionary';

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

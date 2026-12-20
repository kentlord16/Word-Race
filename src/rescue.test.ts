import { describe, expect, it } from 'vitest';
import type { Result } from './game';
import { ANSWERS } from './words/answers';
import { addMisses, removeRescue, rescueMove, rescueQueue, scramble, spelling, type RescuePlay } from './rescue';

const miss = (word: string) => ({ word, solved: false, guesses: 6 });
const race: Result = { kind: 'race', seed: 'day35', minutes: 3, daily: 35, boards: [], powers: [] };

describe('missed word queue', () => {
  it('reads older saves and keeps only known, unique spellings', () => {
    expect(rescueQueue(undefined)).toEqual([]);
    expect(rescueQueue({ cat: 1 })).toEqual([]);
    expect(rescueQueue([123, null, '', 'EGG', 'egg', 'qzzzz', 'tree', 'constructor'])).toEqual(['egg', 'tree']);
  });

  it('does not infer daily answers or enqueue unplayed floors', () => {
    expect(addMisses([], race)).toEqual([]);
    const tower: Result = { ...race, kind: 'tower', seed: 'tower35', minutes: null, boards: [miss('cat')] };
    expect(addMisses([], tower)).toEqual(['cat']);
    expect(addMisses([], { ...tower, boards: [{ ...miss('cat'), solved: true }] })).toEqual([]);
  });

  it('queues revealed misses, moves repeats up and removes words solved later', () => {
    const old = ['tower', 'banana', 'crane', 'apple'];
    const boards = [miss('STEEL'), { ...miss('apple'), solved: true }, miss('tower')];
    const next = addMisses(old, { ...race, boards, unfinished: 'crane' });
    expect(next).toEqual(['crane', 'tower', 'steel', 'banana']);
    expect(removeRescue(next, 'tower')).toEqual(['crane', 'steel', 'banana']);
    expect(old).toEqual(['tower', 'banana', 'crane', 'apple']);
  });

  it('retains just the most recent 24, with the latest first', () => {
    const words = ANSWERS[5].slice(0, 40);
    const saved = addMisses([], { ...race, boards: words.map(miss) });
    expect(saved).toEqual(words.slice(-24).reverse());
    expect(rescueQueue(saved)).toEqual(saved);
  });
});

describe('Word Rescue', () => {
  const start: RescuePlay = { picked: [], helped: false };
  const tiles = [...'eelrtt'];
  const move = (play: RescuePlay, action: Parameters<typeof rescueMove>[3]) => rescueMove('letter', tiles, play, action);
  const type = (keys: string, initial = start) => [...keys].reduce((play, key) => move(play, { key }), initial);

  it('always scrambles the answer even if a shuffle returns the original spelling', () => {
    for (const answer of Object.values(ANSWERS).flat()) {
      const shuffled = scramble(answer, () => .99999);
      if (shuffled.join('') === answer) throw new Error('Unshuffled answer ' + answer);
    }
    expect(scramble('banana', () => .4).sort()).toEqual([...'banana'].sort());
  });

  it('tracks each copy separately across taps, keyboard input, backspace and clearing', () => {
    const right = move(start, { tile: 1 });
    expect(right.picked).toEqual([1]);
    expect(move(right, { tile: 1 })).toBe(right);
    const both = type('E', right);
    expect(both.picked).toEqual([1, 0]);
    expect(type('e', both)).toBe(both);
    expect(move(both, 'undo')).toEqual(right);
    expect(move(both, 'retry')).toEqual(start);
    expect(type('x')).toBe(start);
  });

  it('places one correct next tile, returning misplaced tiles, once per puzzle', () => {
    const helped = move(type('lettre'), 'hint');
    expect(spelling(tiles, helped)).toBe('lette');
    expect(new Set(helped.picked).size).toBe(5);
    expect(move(helped, 'hint')).toBe(helped);
    expect(move(move(helped, 'retry'), 'hint')).toEqual({ ...start, helped: true });
    const solved = type('r', helped);
    expect(spelling(tiles, solved)).toBe('letter');
    expect(move(solved, 'undo')).toBe(solved);
    expect(move(type('lette'), 'hint')).toEqual(solved);
  });
});

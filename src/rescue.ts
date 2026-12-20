import type { Result } from './game';
import { ANSWERS } from './words/answers';

export const RESCUE_ROUND = 3;
const MAX_MISSES = 24;

/** Newest first. A stale or malformed save cannot supply arbitrary puzzle text. */
export function rescueQueue(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const queue = new Set<string>();
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const word = raw.toLowerCase();
    if (ANSWERS[word.length]?.includes(word)) queue.add(word);
    if (queue.size === MAX_MISSES) break;
  }
  return [...queue];
}

/** Only revealed results count. Never look ahead in a seed or read a held game. */
export function addMisses(queue: string[], result: Result): string[] {
  const words = new Set([...queue].reverse());
  for (const board of result.boards) {
    const word = board.word.toLowerCase();
    words.delete(word);
    if (!board.solved) words.add(word);
  }
  // The race results screen also shows the word still on the clock.
  if (result.kind === 'race' && result.unfinished) {
    const word = result.unfinished.toLowerCase();
    words.delete(word);
    words.add(word);
  }
  return rescueQueue([...words].reverse());
}

export function removeRescue(queue: string[], word: string) {
  return queue.filter(w => w !== word);
}

/** A shuffle may land on the original spelling, especially with doubles. */
export function scramble(word: string, random: () => number): string[] {
  const tiles = [...word];
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  if (tiles.join('') === word) tiles.push(tiles.shift()!);
  return tiles;
}

export interface RescuePlay {
  picked: number[];
  helped: boolean;
}

export type RescueMove = { tile: number } | { key: string } | 'undo' | 'retry' | 'hint';
export const spelling = (tiles: string[], play: RescuePlay) => play.picked.map(i => tiles[i]).join('');

/** Each tile has a unique index, including identical letters in different places. */
export function rescueMove(word: string, tiles: string[], play: RescuePlay, move: RescueMove): RescuePlay {
  const guess = spelling(tiles, play);
  if (guess === word) return play;
  const { picked, helped } = play;
  if (move === 'undo') return picked.length ? { picked: picked.slice(0, -1), helped } : play;
  if (move === 'retry') return { picked: [], helped };
  if (move === 'hint') {
    if (helped) return play;
    // Keep the correct beginning, return any mistakes and place one letter.
    let prefix = 0;
    while (prefix < guess.length && guess[prefix] === word[prefix]) prefix++;
    const kept = picked.slice(0, prefix);
    const tile = tiles.findIndex((letter, i) => letter === word[prefix] && !kept.includes(i));
    return { picked: [...kept, tile], helped: true };
  }
  const tile = 'tile' in move ? move.tile :
    tiles.findIndex((letter, i) => letter === move.key.toLowerCase() && !picked.includes(i));
  return tiles[tile] && !picked.includes(tile) ? { picked: [...picked, tile], helped } : play;
}

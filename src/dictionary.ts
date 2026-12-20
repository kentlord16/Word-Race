import { ANSWERS } from './words/answers';
import { hardModeProblem } from './game';

// The guess dictionary is split by word length and fetched on demand, so a
// race only downloads five-letter words and a tower fetches each length as it
// climbs. The smaller answer bank is always available offline.
const loaders = import.meta.glob<{ default: ReadonlySet<string> }>('./words/allowed/*.ts');
const loaded = new Map<number, ReadonlySet<string>>();
const pending = new Map<number, Promise<void>>();

export function loadLength(n: number): Promise<void> {
  const load = loaders[`./words/allowed/${n}.ts`];
  if (loaded.has(n) || !load) return Promise.resolve();
  let p = pending.get(n);
  if (!p) {
    p = load()
      .then((m) => void loaded.set(n, m.default))
      .catch(() => void pending.delete(n)); // offline: try again next time
    pending.set(n, p);
  }
  return p;
}

/** A failed download or an exact repeat must never cost the player a guess. */
export function guessProblem(word: string, guesses: string[], answer: string, hard: boolean): string | null {
  if (word.length !== answer.length) return 'Not enough letters';
  if (guesses.includes(word)) return 'Already tried · guess kept';
  const words = loaded.get(word.length);
  if (!words && !ANSWERS[word.length]?.includes(word)) {
    void loadLength(word.length);
    return 'Word list unavailable · try again';
  }
  if (words && !words.has(word)) return 'Not in our word list';
  return hard ? hardModeProblem(word, guesses, answer) : null;
}

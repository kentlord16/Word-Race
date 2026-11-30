// The guess dictionary is split by word length and fetched on demand, so a
// race only downloads five-letter words and a tower fetches each length as it
// climbs. Until a length arrives, any guess of that length is accepted.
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

export function isWord(word: string): boolean {
  const words = loaded.get(word.length);
  if (!words) {
    void loadLength(word.length);
    return true;
  }
  return words.has(word);
}

// Short meanings for answer words (from WordNet 3.0, see scripts/build-meanings.py), shown once a
// word is over: on the reveal when it beat you and in "the one that got away". The table is its
// own chunk, loaded in the background, so it never slows the first screen.
import { useEffect, useState } from 'react';

export interface Meaning {
  /** Part of speech: noun, verb, adjective… */
  pos: string;
  text: string;
}

let table: Promise<Record<string, string>> | null = null;

function load() {
  table ??= import('./words/meanings').then(
    (m) => m.default,
    () => {
      table = null; // try again next time
      return {};
    },
  );
  return table;
}

/** Start fetching the meanings, so a reveal can show one straight away. */
export function preloadMeanings() {
  void load();
}

export function parseMeaning(raw: string | undefined): Meaning | null {
  if (!raw) return null;
  const bar = raw.indexOf('|');
  return bar < 0 ? null : { pos: raw.slice(0, bar), text: raw.slice(bar + 1) };
}

/** A word's meaning, once the table has loaded (null until then, or if it has none). */
export function useMeaning(word: string | undefined): Meaning | null {
  const [meaning, setMeaning] = useState<Meaning | null>(null);
  useEffect(() => {
    let live = true;
    setMeaning(null);
    if (word) void load().then((t) => live && setMeaning(parseMeaning(t[word.toLowerCase()])));
    return () => {
      live = false;
    };
  }, [word]);
  return meaning;
}

import { describe, expect, it } from 'vitest';
import { parseMeaning } from './meanings';
import MEANINGS from './words/meanings';
import { ANSWERS } from './words/answers';

describe('meanings', () => {
  it('parses part of speech and text', () => {
    expect(parseMeaning('noun|A tall building')).toEqual({ pos: 'noun', text: 'A tall building' });
    expect(parseMeaning(undefined)).toBeNull();
    expect(parseMeaning('broken')).toBeNull();
  });

  it('gives every answer a complete, short meaning', () => {
    const all = Object.values(ANSWERS).flat();
    const have = all.filter((w) => MEANINGS[w]);
    expect(have).toHaveLength(all.length);
    for (const w of have) {
      const m = parseMeaning(MEANINGS[w])!;
      expect(m.text).not.toContain('…');
      expect(m.text.length).toBeLessThanOrEqual(100);
      expect(m.text[0]).toBe(m.text[0].toUpperCase());
    }
  });
});

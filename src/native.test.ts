import { describe, expect, it } from 'vitest';
import { linkHash } from './native';

describe('app links', () => {
  const site = 'https://wordtower.app/';
  it('reads challenge and gift links to our site', () => {
    expect(linkHash('https://wordtower.app/#c=abc&m=0&s=5&g=12&t=tower', site)).toBe('#c=abc&m=0&s=5&g=12&t=tower');
    expect(linkHash('https://wordtower.app/index.html#gift=40', site)).toBe('#gift=40');
    expect(linkHash('wordtower://open#c=abc', site)).toBe('#c=abc');
  });
  it('works while the site lives under a path', () => {
    const pages = 'https://kentlord16.github.io/Word-Race/';
    expect(linkHash('https://kentlord16.github.io/Word-Race/#gift=3', pages)).toBe('#gift=3');
    expect(linkHash('https://kentlord16.github.io/Other/#gift=3', pages)).toBeNull();
  });
  it('ignores other links and links with nothing to open', () => {
    expect(linkHash('https://example.com/#c=abc', site)).toBeNull();
    expect(linkHash('https://wordtower.app/', site)).toBeNull();
    expect(linkHash('not a url', site)).toBeNull();
  });
});

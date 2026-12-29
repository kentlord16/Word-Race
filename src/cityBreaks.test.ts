import { describe, expect, it } from 'vitest';
import { CITY_GAP, cityWin, playDay, readPace } from './cityBreaks';
import { grant, OFFERS } from './editions';
import { ALL_STYLES, styleOf } from './towerStyles';

describe('City breaks', () => {
  const first = playDay(readPace(), 50);
  const now = 10 * CITY_GAP;
  const two = { ...playDay(first, 51), wins: 2 };
  it('protects the first day and requires three wins on a later day', () => {
    expect(cityWin({ ...first, wins: 2 }, 50, now, 0, false, true).due).toBe(false);
    expect(cityWin(first, 51, now, 0, false, true).due).toBe(false);
    expect(cityWin(two, 51, now, 0, false, true).due).toBe(true);
  });
  it('skips protected and unfilled turns without a late break', () => {
    for (const [protect, ready] of [[true, true], [false, false]]) {
      const skipped = cityWin(two, 51, now, 0, protect, ready);
      expect(skipped.due).toBe(false);
      expect(cityWin(skipped.pace, 51, now + CITY_GAP, 0, false, true).due).toBe(false);
    }
  });
  it('keeps the daily cap on reload and cooldown over midnight', () => {
    const full = readPace({ ...two, wins: 8, shown: 2 });
    expect(cityWin(full, 51, now, 0, false, true).due).toBe(false);
    const tomorrow = { ...playDay(full, 52), wins: 2 };
    expect(tomorrow.shown).toBe(0);
    expect(cityWin(tomorrow, 52, now + CITY_GAP - 1, now, false, true).due).toBe(false);
    expect(cityWin(tomorrow, 52, now + CITY_GAP, now, false, true).due).toBe(true);
    expect(cityWin(two, 50, now, 0, false, true).due).toBe(false);
  });
});

describe('permanent styles', () => {
  const free = { starterPack: false, noAds: false, owned: ['classic'], coins: 73 };
  it('restores once and keeps legacy purchases and coins', () => {
    const legacy = grant(free, ['starter_pack']);
    expect(legacy.noAds).toBe(true);
    expect(legacy.owned).toContain('tower-midnight');
    const restored = grant(legacy, ['remove_ads', 'firefly']);
    expect(grant(restored, ['firefly', 'remove_ads'])).toBe(restored);
    expect(restored.coins).toBe(free.coins);
    expect(grant(free, ['firefly']).noAds).toBe(false);
  });
  it('keeps both styles outside the free collection', () => {
    for (const offer of OFFERS) {
      const style = styleOf(offer.style);
      expect(style.id).toBe(offer.style);
      expect(ALL_STYLES).not.toContain(style);
    }
  });
});

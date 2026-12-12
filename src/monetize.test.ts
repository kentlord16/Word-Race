import { describe, expect, it } from 'vitest';
import { INTERSTITIAL, PRODUCTS, interstitialDue } from './monetize';

describe('between-games ads', () => {
  const base = { games: 10, lastAt: 0, now: INTERSTITIAL.gapMs, noAds: false, quickPlay: true };
  it('only after quick play, for players past their first games, with a gap, and never when ads are removed', () => {
    expect(interstitialDue(base)).toBe(true);
    expect(interstitialDue({ ...base, quickPlay: false })).toBe(false);
    expect(interstitialDue({ ...base, games: INTERSTITIAL.minGames - 1 })).toBe(false);
    expect(interstitialDue({ ...base, lastAt: 1 })).toBe(false);
    expect(interstitialDue({ ...base, noAds: true })).toBe(false);
  });
});

describe('products', () => {
  it('have unique ids and say what they give', () => {
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length);
    for (const p of PRODUCTS) expect(p.coins || p.removesAds || p.subscription).toBeTruthy();
  });
});

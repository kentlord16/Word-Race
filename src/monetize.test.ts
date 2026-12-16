import { describe, expect, it } from 'vitest';
import { CLUB_MONTH, INTERSTITIAL, JAR, PRODUCTS, REVIEW, clubMonthsOwed, interstitialDue, jarAfter, restorePurchases, restoredUnlocks, reviewDue } from './monetize';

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
    for (const p of PRODUCTS) expect(p.coins || p.removesAds || p.subscription || p.id === 'coin_jar').toBeTruthy();
  });
});

describe('club renewals', () => {
  const now = 100 * CLUB_MONTH;
  it('owes a month per renewal since the saved expiry', () => {
    expect(clubMonthsOwed(now, now + CLUB_MONTH, now)).toBe(1);
    expect(clubMonthsOwed(now - 2 * CLUB_MONTH, now + CLUB_MONTH, now)).toBe(3);
    expect(clubMonthsOwed(now + CLUB_MONTH, now + CLUB_MONTH, now)).toBe(0);
    // A calendar month a day longer than 30 days is not another month.
    expect(clubMonthsOwed(now + CLUB_MONTH, now + CLUB_MONTH + 86_400_000, now)).toBe(0);
  });
  it('owes one month to a save with no recent club', () => {
    expect(clubMonthsOwed(0, now + 20 * 86_400_000, now)).toBe(1);
  });
});

describe('restore purchases', () => {
  it('gives back the one-off unlocks, never coins', () => {
    expect(restoredUnlocks([])).toEqual({ noAds: false, starterPack: false });
    expect(restoredUnlocks(['remove_ads'])).toEqual({ noAds: true, starterPack: false });
    expect(restoredUnlocks(['starter_pack', 'tower_club'])).toEqual({ noAds: true, starterPack: true });
  });
  it("says nothing when there's no store to ask", async () => {
    expect(await restorePurchases()).toBeNull();
  });
});

describe('store review prompt', () => {
  const now = Date.UTC(2026, 11, 16);
  const ok = { games: 12, daysPlayed: 4, asks: 0, lastAt: 0, now, happy: true };
  it('asks a returning player right after a win', () => {
    expect(reviewDue(ok)).toBe(true);
  });
  it('never asks after a loss, too early, or too often', () => {
    expect(reviewDue({ ...ok, happy: false })).toBe(false);
    expect(reviewDue({ ...ok, games: REVIEW.minGames - 1 })).toBe(false);
    expect(reviewDue({ ...ok, daysPlayed: REVIEW.minDays - 1 })).toBe(false);
    expect(reviewDue({ ...ok, asks: REVIEW.maxAsks })).toBe(false);
    expect(reviewDue({ ...ok, asks: 1, lastAt: now - 30 * 86_400_000 })).toBe(false);
    expect(reviewDue({ ...ok, asks: 1, lastAt: now - REVIEW.gapMs })).toBe(true);
  });
});

describe('coin jar', () => {
  it('fills five coins a word, up to the cap', () => {
    expect(jarAfter(0, 7)).toBe(35);
    expect(jarAfter(990, 2)).toBe(1000);
    expect(jarAfter(2990, 9)).toBe(JAR.max);
    expect(jarAfter(JAR.max, 3)).toBe(JAR.max);
    expect(jarAfter(40, 0)).toBe(40);
  });
});

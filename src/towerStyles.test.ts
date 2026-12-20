import { describe, expect, it } from 'vitest';
import { ALL_STYLES, RALLY_STYLES, TOWER_STYLES, ownsStyle, styleOf } from './towerStyles';
import { openMystery } from './rewards';
import { rallyProgress } from './rally';

describe('Tower style collection', () => {
  it('keeps unique ownership ids and matching floor colors on results and shared towers', () => {
    expect(new Set(ALL_STYLES.map((s) => s.id)).size).toBe(ALL_STYLES.length);
    for (const style of ALL_STYLES) {
      expect(style.id).toMatch(/^tower-/);
      expect(style.bricks.length).toBeGreaterThan(0);
      expect(style.lips.length).toBe(style.bricks.length);
      for (const color of [...style.bricks, ...style.lips]) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(styleOf('unknown')).toMatchObject({ id: 'tower-candy', price: 0 });
  });

  it('keeps the weekly styles out of coin purchases and the mystery pool', () => {
    const pool = TOWER_STYLES.filter((s) => s.price > 0).map((s) => s.id);
    expect(ownsStyle([], styleOf(undefined))).toBe(true);
    for (const style of RALLY_STYLES) {
      expect(style.bricks).toHaveLength(7);
      expect(TOWER_STYLES).not.toContain(style);
      expect(styleOf(style.id)).toBe(style);
      expect(ownsStyle([], style)).toBe(false);
      expect(ownsStyle([style.id], style)).toBe(true);
      expect(pool).not.toContain(style.id);
    }
    // A player with just weekly styles left gets the normal coin fallback.
    expect(openMystery(() => .99, { shieldsFull: false, unownedThemes: [], unownedStyles: [] }))
      .toEqual({ kind: 'coins', amount: 300 });
  });

  it('has a permanent style affordable from a single daily rally', () => {
    const day = 300;
    const prize = rallyProgress({ day, tower: 1, race: 2, claimed: [] }, day).coins;
    const first = styleOf('tower-sorbet');
    expect(first.price).toBeGreaterThan(0);
    expect(first.price).toBeLessThanOrEqual(prize);
  });
});

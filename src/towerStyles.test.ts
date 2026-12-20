import { describe, expect, it } from 'vitest';
import { TOWER_STYLES, styleOf } from './towerStyles';
import { rallyProgress } from './rally';

describe('Tower style collection', () => {
  it('keeps unique ownership ids and matching floor colors on results and shared towers', () => {
    expect(new Set(TOWER_STYLES.map((s) => s.id)).size).toBe(TOWER_STYLES.length);
    for (const style of TOWER_STYLES) {
      expect(style.id).toMatch(/^tower-/);
      expect(style.bricks.length).toBeGreaterThan(0);
      expect(style.lips.length).toBe(style.bricks.length);
      for (const color of [...style.bricks, ...style.lips]) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(styleOf('unknown')).toMatchObject({ id: 'tower-candy', price: 0 });
  });

  it('has a permanent style affordable from a single daily rally', () => {
    const day = 300;
    const prize = rallyProgress({ day, tower: 1, race: 2, claimed: [] }, day).coins;
    const first = styleOf('tower-sorbet');
    expect(first.price).toBeGreaterThan(0);
    expect(first.price).toBeLessThanOrEqual(prize);
  });
});

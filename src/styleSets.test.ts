import { describe, expect, it } from 'vitest';
import { styleSets, buyStyleSet } from './styleSets';
import { THEMES } from './themes';
import { RALLY_STYLES, TOWER_STYLES } from './towerStyles';

const wallet = { coins: 10_000, owned: ['classic', 'contrast'], theme: 'contrast', towerStyle: 'tower-candy', shields: 2 };

describe('permanent style sets', () => {
  it('offers each paid tile once with a distinct paid tower, excluding every earned style', () => {
    const sets = styleSets([]);
    expect(sets.map(s => s.theme)).toEqual(THEMES.filter(theme => theme.price > 0));
    expect(new Set(sets.map(s => s.style.id)).size).toBe(sets.length);
    for (const set of sets) {
      expect(TOWER_STYLES).toContain(set.style);
      expect(set.style.price).toBeGreaterThan(0);
      expect(RALLY_STYLES).not.toContain(set.style);
    }
  });

  it('shows exact savings without pricing a pair below either individual item', () => {
    for (const set of styleSets([])) {
      expect(set.discount).toBe(Math.floor(Math.min(set.theme.price, set.style.price) / 2));
      expect(set.price).toBe(set.theme.price + set.style.price - set.discount);
      expect(set.price).toBeGreaterThan(Math.max(set.theme.price, set.style.price));
    }
    expect(styleSets([])[0]).toMatchObject({ id: 'candy', price: 333, discount: 32 });
  });

  it('spends exactly the previewed amount, applies both looks and preserves unrelated progress', () => {
    const first = styleSets(wallet.owned)[0];
    const start = { ...wallet, coins: first.price };
    const bought = buyStyleSet(start, first);
    expect(bought).toEqual({ ...start, coins: 0, theme: 'candy', towerStyle: 'tower-sorbet', owned: [...wallet.owned, 'candy', 'tower-sorbet'] });
    expect(start.coins).toBe(first.price);
    expect(start.owned).toEqual(['classic', 'contrast']);
  });

  it('credits either owned item in full and never adds a duplicate', () => {
    for (const set of styleSets([])) {
      for (const item of [set.style, set.theme]) {
        const owned = [...wallet.owned, item.id];
        const offer = styleSets(owned).find(s => s.id === set.id)!;
        expect(offer.price + item.price).toBe(set.price);
        const bought = buyStyleSet({ ...wallet, owned }, offer);
        expect(bought.coins).toBe(wallet.coins - offer.price);
        expect(bought.owned).toHaveLength(owned.length + 1);
        expect(bought.owned).toContain(set.style.id);
        expect(bought.owned).toContain(set.theme.id);
      }
    }
  });

  it('rejects stale, unknown, unaffordable, duplicate or already completed offers', () => {
    const first = styleSets(wallet.owned)[0];
    const short = { ...wallet, coins: first.price - 1 };
    expect(buyStyleSet(short, first)).toBe(short);
    expect(buyStyleSet(wallet, { ...first, price: 1 })).toBe(wallet);
    expect(buyStyleSet(wallet, { ...first, id: 'rally' })).toBe(wallet);
    const changed = { ...wallet, owned: [...wallet.owned, first.theme.id] };
    expect(buyStyleSet(changed, first)).toBe(changed);
    const bought = buyStyleSet(wallet, first);
    expect(buyStyleSet(bought, first)).toBe(bought);
    const completed = styleSets(bought.owned)[0];
    expect(completed).toMatchObject({ price: 0, discount: 0 });
    expect(buyStyleSet(bought, completed)).toBe(bought);
  });
});

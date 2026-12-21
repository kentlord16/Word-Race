import { THEMES, type Theme } from './themes';
import { TOWER_STYLES, type TowerStyle } from './towerStyles';
import type { Saved } from './store';

export interface StyleSet {
  id: string;
  theme: Theme;
  style: TowerStyle;
  ownsTheme: boolean;
  ownsStyle: boolean;
  discount: number;
  price: number;
}

// Permanent pairings. Only coin items belong here. Rally styles stay earned.
const pairs = [
  ['candy', 'tower-sorbet'],
  ['ocean', 'tower-glass'],
  ['neon', 'tower-arcade'],
  ['gold', 'tower-gold'],
];

/** Half the cheaper item's price off the pair, rounded down. Crediting the
 * full price of owned pieces keeps the total spend the same in either order. */
export function styleSets(owned: readonly string[]): StyleSet[] {
  return pairs.map(([id, tower]) => {
    const theme = THEMES.find(t => t.id === id)!;
    const style = TOWER_STYLES.find(s => s.id === tower)!;
    const ownsTheme = owned.includes(id);
    const ownsStyle = owned.includes(tower);
    const discount = ownsTheme && ownsStyle ? 0 : Math.floor(Math.min(theme.price, style.price) / 2);
    const price = (ownsTheme ? 0 : theme.price) + (ownsStyle ? 0 : style.price) - discount;
    return { id, theme, style, ownsTheme, ownsStyle, price, discount };
  });
}

type Wallet = Pick<Saved, 'coins' | 'owned' | 'theme' | 'towerStyle'>;

/** Check the quote again at confirmation. Never apply a changed price, grant
 * an item from stale UI data or charge twice for a repeated confirmation. */
export function buyStyleSet<T extends Wallet>(saved: T, offer: StyleSet): T {
  const current = styleSets(saved.owned).find(set => set.id === offer.id);
  if (!current || current.price <= 0 || current.price !== offer.price || current.ownsTheme !== offer.ownsTheme ||
      current.ownsStyle !== offer.ownsStyle || !Number.isFinite(saved.coins) || saved.coins < current.price) return saved;
  const theme = current.theme.id;
  const towerStyle = current.style.id;
  return {
    ...saved, coins: saved.coins - current.price, theme, towerStyle,
    owned: [...saved.owned, ...[theme, towerStyle].filter(id => !saved.owned.includes(id))],
  };
}

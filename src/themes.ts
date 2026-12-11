// Tile themes, bought with coins in the shop. Each one recolours the tiles and
// keys through CSS variables (see the [data-theme] rules in styles.css).
export interface Theme {
  id: string;
  name: string;
  price: number;
  /** Hit, near and miss colours for the preview. */
  preview: [string, string, string];
  blurb: string;
}

export const THEMES: Theme[] = [
  { id: 'classic', name: 'Classic', price: 0, preview: ['#2be0ae', '#ffab2e', '#3a2a7a'], blurb: 'Mint and orange' },
  { id: 'contrast', name: 'High contrast', price: 0, preview: ['#3b82f6', '#f97316', '#3a2a7a'], blurb: 'Blue and orange, easy on colour-blind eyes' },
  { id: 'candy', name: 'Candy', price: 300, preview: ['#ff7ab6', '#7fd4ff', '#3a2a7a'], blurb: 'Bubblegum and sky' },
  { id: 'ocean', name: 'Ocean', price: 600, preview: ['#3ee0d0', '#ff8f70', '#16264a'], blurb: 'Lagoon and coral' },
  { id: 'neon', name: 'Neon', price: 1000, preview: ['#b6ff3b', '#ff4fd8', '#120a2e'], blurb: 'Glowing lime and magenta' },
  { id: 'gold', name: 'Gold', price: 2500, preview: ['#ffd34d', '#e3e6f0', '#2a1640'], blurb: 'Solid gold. For high rollers' },
];

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

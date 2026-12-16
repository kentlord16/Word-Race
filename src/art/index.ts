// The icon set: rendered in Blender from art/icons.py (see art/README.md), one
// consistent glossy style in place of emoji, which look different on every phone.
const files = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });

export const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(2, -'.webp'.length), url]),
);

export type ArtName =
  | 'bag'
  | 'bolt'
  | 'broom'
  | 'bulb'
  | 'chest'
  | 'chest-epic'
  | 'chest-jackpot'
  | 'chest-rare'
  | 'city'
  | 'coin'
  | 'coins-chest'
  | 'coins-pile'
  | 'coins-stack'
  | 'crown'
  | 'envelope'
  | 'flame'
  | 'gift'
  | 'heart'
  | 'lock'
  | 'medal'
  | 'no-ads'
  | 'palette'
  | 'plus'
  | 'rosette'
  | 'shield'
  | 'star'
  | 'star-empty'
  | 'tower'
  | 'trophy'
  | 'wheel';

// Tower styles, bought with coins in the shop: the colours your tower is built
// in on results and on the share picture. Ids start with "tower-" so they can
// share the `owned` list with tile themes.
export interface TowerStyle {
  id: string;
  name: string;
  price: number;
  blurb: string;
  /** Floor colours bottom to top (repeating), and the darker lip under each. */
  bricks: string[];
  lips: string[];
}

export const TOWER_STYLES: TowerStyle[] = [
  {
    id: 'tower-candy',
    name: 'Rainbow',
    price: 0,
    blurb: 'The classic rainbow stack',
    bricks: ['#2be0ae', '#ffd84d', '#ffab2e', '#ff5fa2', '#b99cff', '#7fd4ff'],
    lips: ['#12a57b', '#d9a900', '#d97f00', '#c42f74', '#7d5ae0', '#3a9bd0'],
  },
  {
    id: 'tower-brick',
    name: 'Red brick',
    price: 400,
    blurb: 'Warm terracotta, built to last',
    bricks: ['#e2603f', '#f08a5d', '#c94c3a', '#f2a07b', '#d9573f', '#eb7b55'],
    lips: ['#9e3523', '#b85a33', '#8a2b20', '#c06d4a', '#9a3424', '#ad4f30'],
  },
  {
    id: 'tower-sunset',
    name: 'Sunset',
    price: 700,
    blurb: 'Gold at the bottom, violet at the top',
    bricks: ['#ffd84d', '#ffab2e', '#ff7a59', '#ff5fa2', '#d65fe0', '#9b6bff', '#6f7bff'],
    lips: ['#d9a900', '#d97f00', '#c7522f', '#c42f74', '#9c35a8', '#6a3fd0', '#4550cc'],
  },
  {
    id: 'tower-glass',
    name: 'Glass',
    price: 1200,
    blurb: 'Cool blue skyscraper panes',
    bricks: ['#bfefff', '#8fdcff', '#a9e6f5', '#7fd4ff', '#c9f3ff', '#9ad8f0'],
    lips: ['#6ab3d6', '#3a9bd0', '#5aa9c4', '#2f86b8', '#7ab8cf', '#4c98b6'],
  },
  {
    id: 'tower-gold',
    name: 'Gold',
    price: 3000,
    blurb: 'Solid gold, floor after floor',
    bricks: ['#ffd34d', '#ffe27a', '#f5c02e', '#ffdb5c', '#eab424', '#ffe896'],
    lips: ['#b8860b', '#c9971c', '#a87408', '#bf8d14', '#9a6a05', '#cfa233'],
  },
];

export const styleOf = (id: string | undefined) => TOWER_STYLES.find((s) => s.id === id) ?? TOWER_STYLES[0];

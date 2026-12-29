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
    id: 'tower-sorbet',
    name: 'Sorbet',
    price: 65,
    blurb: 'Peach, berry and a scoop of mint',
    bricks: ['#ffad9a', '#ffd197', '#fff5ae', '#aff8ce', '#b5f7ff', '#f4c2ff', '#ff98bd'],
    lips: ['#d76472', '#d79956', '#deb551', '#58b394', '#61aec4', '#bb84d1', '#d94f82'],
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
    id: 'tower-aurora',
    name: 'Aurora',
    price: 1800,
    blurb: 'Northern lights over polar ice',
    bricks: ['#719aff', '#70d0fc', '#50edd2', '#b3ff93', '#6ff8cb', '#74deff', '#b19bff'],
    lips: ['#4251c7', '#396dc4', '#128893', '#60bb63', '#25ae91', '#3c8ace', '#6752d0'],
  },
  {
    id: 'tower-gold',
    name: 'Gold',
    price: 3000,
    blurb: 'Solid gold, floor after floor',
    bricks: ['#ffd34d', '#ffe27a', '#f5c02e', '#ffdb5c', '#eab424', '#ffe896'],
    lips: ['#b8860b', '#c9971c', '#a87408', '#bf8d14', '#9a6a05', '#cfa233'],
  },
  {
    id: 'tower-arcade',
    name: 'Arcade',
    price: 4200,
    blurb: 'Neon pink and electric blue',
    bricks: ['#fc70c8', '#cc91ff', '#43e6ff', '#fff871', '#43e6ff', '#cc91ff', '#fc70c8'],
    lips: ['#b41b89', '#8427d2', '#1476db', '#eda214', '#1476db', '#8427d2', '#b41b89'],
  },
];

// A separate collection so neither a direct purchase nor a style set
// can grant a weekly reward. Each stamp lights one of the seven floors.
export const RALLY_STYLES: TowerStyle[] = [
  {
    id: 'tower-blossom',
    name: 'Blossom',
    price: 0,
    blurb: 'Cherry blossoms above a leafy garden',
    bricks: ['#68d993', '#bbef91', '#ff89ba', '#ffc2db', '#ff79ad', '#ffc2db', '#fff5ea'],
    lips: ['#208f6f', '#65af64', '#d6437c', '#e784ad', '#d6437c', '#e784ad', '#efabac'],
  },
  {
    id: 'tower-tidepool',
    name: 'Tidepool',
    price: 0,
    blurb: 'Turquoise waves over pale sand',
    bricks: ['#ffce83', '#ffe7a7', '#54debd', '#51eff0', '#7dafff', '#58d4fb', '#eafff9'],
    lips: ['#d58639', '#dfac5e', '#139883', '#0da8ba', '#4663c4', '#338fd2', '#62cbbb'],
  },
  {
    id: 'tower-citrus',
    name: 'Citrus',
    price: 0,
    blurb: 'Fresh slices of lime, orange and lemon',
    bricks: ['#ff9750', '#ffdf4e', '#ebff75', '#93ef56', '#ebff75', '#ffdf4e', '#ff9750'],
    lips: ['#ce5f28', '#dda125', '#b2c242', '#5caa23', '#b2c242', '#dda125', '#ce5f28'],
  },
  {
    id: 'tower-moonrise',
    name: 'Moonrise',
    price: 0,
    blurb: 'A full moon in a violet sky',
    bricks: ['#919fff', '#ad9dff', '#cec1ff', '#e5deff', '#fff39a', '#ad9dff', '#919fff'],
    lips: ['#4a55b5', '#694ec1', '#9985de', '#aca0d6', '#d8aa4d', '#694ec1', '#4a55b5'],
  },
  {
    id: 'tower-peppermint',
    name: 'Peppermint',
    price: 0,
    blurb: 'Candy stripes in scarlet and snow',
    bricks: ['#ff6e78', '#fff6f6', '#ff6e78', '#fff6f6', '#ff6e78', '#fff6f6', '#ff6e78'],
    lips: ['#bd233a', '#e696ad', '#bd233a', '#e696ad', '#bd233a', '#e696ad', '#bd233a'],
  },
  {
    id: 'tower-jubilee',
    name: 'Jubilee',
    price: 0,
    blurb: 'Golden ribbons around jewel tones',
    bricks: ['#ffdc64', '#51e6db', '#b68bff', '#ffdc64', '#ff86ca', '#56dffd', '#ffdc64'],
    lips: ['#c48822', '#0d988e', '#784dc0', '#c48822', '#cb3780', '#2d97b7', '#c48822'],
  },
];

// Keep paid looks outside the earnable collection and its completion count.
export const SPECIAL_STYLES: TowerStyle[] = [
  {
    id: 'tower-midnight', name: 'Midnight Skyline', price: 0, blurb: 'Moonlight over the city',
    bricks: ['#8da7ff', '#77dafa', '#8d91fb', '#c0a3ff', '#ffd57a', '#9eeaff'],
    lips: ['#3449af', '#2379b0', '#4636a8', '#7342b6', '#cc7629', '#399dcb'],
  },
  {
    id: 'tower-firefly', name: 'Firefly', price: 0, blurb: 'Little lights at dusk',
    bricks: ['#59d5b8', '#98ecae', '#eeff89', '#ffbd68', '#ffc94a', '#bdff9a'],
    lips: ['#166f70', '#299763', '#91af35', '#d86e31', '#d99718', '#59a65b'],
  },
];

export const ALL_STYLES = [...TOWER_STYLES, ...RALLY_STYLES];
export const styleOf = (id: string | undefined) => SPECIAL_STYLES.find((s) => s.id === id) ?? ALL_STYLES.find((s) => s.id === id) ?? TOWER_STYLES[0];
export const ownsStyle = (owned: string[], style: TowerStyle) => style.id === TOWER_STYLES[0].id || owned.includes(style.id);

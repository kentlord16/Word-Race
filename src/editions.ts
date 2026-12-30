export const OFFERS = [
  { id: 'remove_ads', name: 'Remove Ads Forever', style: 'tower-midnight', usPrice: '$4.99',
    blurb: 'End City ad breaks forever. Includes Midnight Skyline and its matching share frame. No subscription.' },
  { id: 'firefly', name: 'Firefly', style: 'tower-firefly', usPrice: '$1.99',
    blurb: 'A twilight tower and glowing share frame. Appearance only. Ad breaks stay the same.' },
] as const;
export type Product = typeof OFFERS[number];
export type ProductId = Product['id'];
export type LegacyId = 'starter_pack' | 'tower_club';
export type Ownership = ProductId | LegacyId;
export const isProduct = (id: string): id is ProductId => OFFERS.some(p => p.id === id);

export function restoredUnlocks(ids: readonly Ownership[]) {
  const starterPack = ids.includes('starter_pack');
  return { starterPack, noAds: starterPack || ids.includes('remove_ads') };
}

export function grant<T extends { noAds: boolean; starterPack: boolean; owned: string[] }>(
  s: T, ids: readonly Ownership[],
): T {
  const flags = restoredUnlocks(ids);
  const starterPack = s.starterPack || flags.starterPack;
  const noAds = s.noAds || starterPack || flags.noAds;
  const additions = OFFERS.filter(p => (p.id === 'remove_ads' ? noAds : ids.includes(p.id)) &&
    !s.owned.includes(p.style)).map(p => p.style);
  return !additions.length && starterPack === s.starterPack && noAds === s.noAds ? s :
    { ...s, starterPack, noAds, owned: [...s.owned, ...additions] };
}

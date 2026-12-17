// The web version (where challenge and gift links land) invites phone players to the app.

export interface StoreLink {
  store: 'ios' | 'android';
  url: string;
}

/** The store listing for this device, if the game is live in its store; null on desktop. */
export function storeLinkFor(userAgent: string, touch: boolean, appStoreId: string, playId: string): StoreLink | null {
  // iPads ask for desktop pages and say "Macintosh"; only the touch screen gives them away.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touch);
  if (ios) return appStoreId ? { store: 'ios', url: `https://apps.apple.com/app/id${appStoreId}` } : null;
  if (/Android/.test(userAgent)) return playId ? { store: 'android', url: `https://play.google.com/store/apps/details?id=${encodeURIComponent(playId)}` } : null;
  return null;
}

/** Days the card stays away after "Not now". */
export const APP_CARD_REST = 14;

/** Show the card after the first game, and again a while after it's waved away. */
export const appCardDue = (games: number, dismissedDay: number | null, today: number) =>
  games >= 1 && (dismissedDay === null || today - dismissedDay >= APP_CARD_REST);

// Ads, purchases and analytics behind small interfaces, so the game code never
// knows which provider is underneath. On the web (and until real accounts are
// set up) ads are clearly labelled test ads and purchases are unavailable; the
// native app swaps in AdMob and the store's billing (see NEXT_STEPS.md).
import { withoutMusic } from './music';

// --- Analytics ---

export type Event =
  | 'game_start'
  | 'game_end'
  | 'level_start'
  | 'star_chest'
  | 'book_page'
  | 'get_app'
  | 'streak_prize'
  | 'past_start'
  | 'cloud_restore'
  | 'level_clear'
  | 'level_fail'
  | 'ad_offer'
  | 'ad_reward'
  | 'ad_interstitial'
  | 'purchase_attempt'
  | 'purchase_done'
  | 'purchase_restore'
  | 'spin'
  | 'mission_claim'
  | 'event_claim'
  | 'gift_send'
  | 'gift_collect'
  | 'app_open'
  | 'app_crash'
  | 'review_prompt'
  | 'streak_saved'
  | 'reminder_ask'
  | 'tutorial_done'
  | 'share'
  | 'shop_buy';

type Props = Record<string, string | number | boolean | undefined>;
type Sink = (event: Event, props: Props) => void;

const sinks: Sink[] = [];
const LOG_KEY = 'word-race-events';

/** Send events somewhere else as well (e.g. Firebase in the native app). */
export function addAnalyticsSink(sink: Sink) {
  sinks.push(sink);
}

/** Record an event. Kept locally (last 200) until a real analytics service is connected. */
// Properties every event carries (the install's experiment arms).
let context: Props = {};
export function setTrackContext(props: Props) {
  context = props;
}

export function track(event: Event, own: Props = {}) {
  const props = { ...context, ...own };
  try {
    const log = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as unknown[];
    log.push([Date.now(), event, props]);
    localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-200)));
  } catch {
    // Storage full or blocked: analytics is never worth breaking the game for.
  }
  for (const sink of sinks) {
    try {
      sink(event, props);
    } catch {
      // ignore
    }
  }
}

// --- Ads ---

export type RewardedPlacement = 'continue' | 'double-coins' | 'bonus-spin' | 'life' | 'streak';

export interface AdProvider {
  /** Show a rewarded ad; resolves true if the player watched to the end. */
  rewarded(placement: RewardedPlacement): Promise<boolean>;
  /** Show a between-games ad. */
  interstitial(): Promise<void>;
}

let provider: AdProvider = testAds();

export function setAdProvider(p: AdProvider) {
  provider = p;
}

export async function showRewarded(placement: RewardedPlacement): Promise<boolean> {
  track('ad_offer', { placement });
  const ok = await withoutMusic(() => provider.rewarded(placement)).catch(() => false);
  if (ok) track('ad_reward', { placement });
  return ok;
}

export async function showInterstitial(): Promise<void> {
  track('ad_interstitial');
  await withoutMusic(() => provider.interstitial()).catch(() => {});
}

/** Rules for between-games ads: gentle, and never for new players or ad-free players. */
export const INTERSTITIAL = { minGames: 5, gapMs: 5 * 60_000 };

export function interstitialDue(opts: { games: number; lastAt: number; now: number; noAds: boolean; quickPlay: boolean }): boolean {
  return opts.quickPlay && !opts.noAds && opts.games >= INTERSTITIAL.minGames && opts.now - opts.lastAt >= INTERSTITIAL.gapMs;
}

/**
 * Rules for asking for a store rating: only players who keep coming back, only
 * right after a win, and rarely (the stores cap it anyway: iOS at 3 a year).
 */
export const REVIEW = { minGames: 10, minDays: 3, maxAsks: 3, gapMs: 120 * 86_400_000 };

export function reviewDue(opts: { games: number; daysPlayed: number; asks: number; lastAt: number; now: number; happy: boolean }): boolean {
  return (
    opts.happy &&
    opts.games >= REVIEW.minGames &&
    opts.daysPlayed >= REVIEW.minDays &&
    opts.asks < REVIEW.maxAsks &&
    opts.now - opts.lastAt >= REVIEW.gapMs
  );
}

/**
 * Stand-in ads for the web build: a full-screen card clearly marked as a test,
 * with a short countdown. Rewarded ones can be skipped (no reward).
 */
function testAds(): AdProvider {
  const show = (seconds: number, rewarded: boolean, label: string) =>
    new Promise<boolean>((resolve) => {
      const el = document.createElement('div');
      el.className = 'test-ad';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', 'Advertisement');
      el.innerHTML = `
        <div class="test-ad-card">
          <small>TEST AD · ${label}</small>
          <strong>Your ad here</strong>
          <p>Real ads appear in the app-store version.</p>
          <span class="test-ad-count"></span>
          <button class="btn secondary test-ad-skip">${rewarded ? 'Skip (no reward)' : 'Close'}</button>
        </div>`;
      document.body.appendChild(el);
      const count = el.querySelector('.test-ad-count')!;
      const skip = el.querySelector<HTMLButtonElement>('.test-ad-skip')!;
      let left = seconds;
      const done = (ok: boolean) => {
        clearInterval(t);
        el.remove();
        resolve(ok);
      };
      const tick = () => {
        count.textContent = left > 0 ? `${left}` : '✓';
        if (left <= 0) done(true);
        left--;
      };
      const t = setInterval(tick, 1000);
      tick();
      if (!rewarded) skip.hidden = true;
      skip.onclick = () => done(false);
    });
  return {
    rewarded: (p) => show(5, true, `reward: ${p}`),
    interstitial: () => show(3, false, 'between games').then(() => undefined),
  };
}

// --- Purchases ---

export type ProductId = 'remove_ads' | 'coins_small' | 'coins_medium' | 'coins_large' | 'starter_pack' | 'tower_club' | 'coin_jar';

export interface Product {
  id: ProductId;
  name: string;
  blurb: string;
  /** Shown until the store reports the real, localised price. */
  price: string;
  coins?: number;
  shields?: number;
  removesAds?: boolean;
  subscription?: boolean;
}

export const PRODUCTS: Product[] = [
  { id: 'starter_pack', name: 'Starter pack', blurb: '1,000 coins, 2 shields and no ads between games', price: '$2.99', coins: 1000, shields: 2, removesAds: true },
  { id: 'remove_ads', name: 'Remove ads', blurb: 'No ads between games, ever. Optional reward ads stay.', price: '$3.99', removesAds: true },
  { id: 'coins_small', name: 'Bag of coins', blurb: '800 coins', price: '$0.99', coins: 800 },
  { id: 'coins_medium', name: 'Chest of coins', blurb: '2,500 coins', price: '$2.99', coins: 2500 },
  { id: 'coins_large', name: 'Vault of coins', blurb: '7,000 coins', price: '$6.99', coins: 7000 },
  // Pays out whatever the jar holds (see JAR), so it has no fixed coin amount.
  { id: 'coin_jar', name: 'Coin jar', blurb: 'Every coin in your jar', price: '$1.99' },
  {
    id: 'tower_club',
    name: 'Tower Club',
    blurb: 'No ads, a shield and 500 coins every month, and a bonus spin every day.',
    price: '$2.99/mo',
    subscription: true,
    removesAds: true,
  },
];

/**
 * The coin jar (a "piggy bank"): every solved word drops a few coins in, up to
 * a cap. They aren't spendable until the jar is broken open, a small purchase
 * allowed once it holds `min`. At the cap it's worth well over a coin pack.
 */
export const JAR = { perWord: 5, min: 1000, max: 3000 } as const;

export const jarAfter = (jar: number, words: number) => Math.min(JAR.max, jar + Math.max(0, words) * JAR.perWord);

export interface Store {
  available(): boolean;
  /** Resolves true once the purchase has gone through. */
  buy(id: ProductId): Promise<boolean>;
  /** When the Tower Club subscription runs out, per the store (null if not subscribed). Checked at startup to pick up renewals. */
  clubExpiry?(): Promise<number | null>;
  /** Products this store account already owns (one-off unlocks and live subscriptions), for Restore purchases. */
  restore?(): Promise<ProductId[]>;
}

let store: Store = { available: () => false, buy: async () => false };

export function setStore(s: Store) {
  store = s;
}

export const storeAvailable = () => store.available();

export const CLUB_MONTH = 30 * 86_400_000;

/** The store's club expiry, if it can say. */
export const clubExpiry = (): Promise<number | null> =>
  store.available() && store.clubExpiry ? store.clubExpiry().catch(() => null) : Promise.resolve(null);

/**
 * Months of club perks owed when the store reports a later expiry than the one
 * saved (a renewal, or several while the app wasn't opened). A save with no
 * recent club (a new phone, a restore) is owed one month, not a backlog.
 */
export function clubMonthsOwed(clubUntil: number, expiry: number, now: number): number {
  if (expiry <= clubUntil) return 0;
  // A recent club: whole months past the saved expiry. A few days' difference
  // (calendar months, billing grace) rounds to nothing.
  if (clubUntil > now - 12 * CLUB_MONTH) return Math.min(12, Math.round((expiry - clubUntil) / CLUB_MONTH));
  return 1;
}

export async function buy(id: ProductId): Promise<boolean> {
  track('purchase_attempt', { id });
  const ok = await store.buy(id).catch(() => false);
  if (ok) track('purchase_done', { id });
  return ok;
}

/** Ask the store what this account already owns. Null when the store can't say (web, or not connected). */
export async function restorePurchases(): Promise<ProductId[] | null> {
  if (!store.available() || !store.restore) return null;
  const ids = await store.restore().catch(() => null);
  if (ids) track('purchase_restore', { count: ids.length });
  return ids;
}

/** What a restore gives back: the one-off unlocks only. Coins and shields were paid out at purchase and are never paid twice. */
export function restoredUnlocks(ids: ProductId[]): { noAds: boolean; starterPack: boolean } {
  const starterPack = ids.includes('starter_pack');
  return { starterPack, noAds: starterPack || ids.includes('remove_ads') };
}

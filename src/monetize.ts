// The native stores are optional. No demo ads or simulated checkout.
import { isProduct, type ProductId, type Ownership } from './editions';
export { OFFERS as PRODUCTS, restoredUnlocks, type Product, type ProductId } from './editions';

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
export function track(event: Event, own: Props = {}) {
  const props = own;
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

export interface Store {
  prices: Partial<Record<ProductId, string>>;
  buy(id: ProductId): Promise<boolean>;
  restore(): Promise<Ownership[]>;
  clubExpiry?(): Promise<number | null>;
}
let store: Store | undefined;
export const setStore = (s: Store) => { store = s; };
export const storeAvailable = () => !!store;
export const priceOf = (id: ProductId) => store?.prices[id];

export const CLUB_MONTH = 30 * 86_400_000;

/** The store's club expiry, if it can say. */
export const clubExpiry = (): Promise<number | null> =>
  store?.clubExpiry ? store.clubExpiry().catch(() => null) : Promise.resolve(null);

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
  if (!store || !isProduct(id) || !priceOf(id)) return false;
  track('purchase_attempt', { id });
  const ok = await store.buy(id).catch(() => false);
  if (ok) track('purchase_done', { id });
  return ok;
}

/** Ask the store what this account already owns. Null when the store can't say (web, or not connected). */
export async function restorePurchases(): Promise<Ownership[] | null> {
  if (!store) return null;
  const ids = await store.restore().catch(() => null);
  if (ids) track('purchase_restore', { count: ids.length });
  return ids;
}

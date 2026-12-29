import { Capacitor, registerPlugin } from '@capacitor/core';
import { isProduct, type Ownership, type ProductId } from './editions';
import { setStore } from './monetize';

// Narrow native interface so preview builds don't require the billing SDK.
// The platform plugin and its public key are both required at release.
type Customer = { entitlements: { active: Record<string, { expirationDate?: string | null }> } };
type Receipt = { customerInfo: Customer };
type Package = { product: { identifier: string; priceString: string } };
interface PurchasesBridge {
  configure(options: { apiKey: string }): Promise<void>;
  getOfferings(): Promise<{ current?: { availablePackages: Package[] } | null }>;
  getCustomerInfo(): Promise<Receipt>;
  purchasePackage(options: { aPackage: Package }): Promise<Receipt>;
  restorePurchases(): Promise<Receipt>;
}

export type Sponsor = { brand: string; copy: string; contact: string; until: number };
const env = import.meta.env;
export function currentSponsor(): Sponsor | undefined {
  if (!Capacitor.isNativePlatform()) return;
  // Only locally bundled, owner-approved static copy. No web content or redirects.
  const brand = env.VITE_SPONSOR_NAME?.trim();
  const copy = env.VITE_SPONSOR_COPY?.trim();
  const contact = env.VITE_AD_REPORT_EMAIL?.trim();
  const until = Date.parse(env.VITE_SPONSOR_UNTIL || '');
  if (!brand || brand.length > 32 || !copy || copy.length > 96 || !contact ||
      !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact) || !(until > Date.now())) return;
  try {
    if (localStorage.getItem('wt-hidden-sponsor') === brand) return;
  } catch { return; }
  return { brand, copy, contact, until };
}

function owned({ customerInfo }: Receipt): Ownership[] {
  return Object.keys(customerInfo.entitlements.active).filter((id): id is Ownership =>
    isProduct(id) || id === 'starter_pack' || id === 'tower_club');
}

async function start(): Promise<Ownership[] | null> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Purchases')) return null;
  const apiKey = Capacitor.getPlatform() === 'ios' ? env.VITE_RC_IOS : env.VITE_RC_ANDROID;
  if (!apiKey) return null;
  const plugin = registerPlugin<PurchasesBridge>('Purchases');
  await plugin.configure({ apiKey });
  const [receipt, offerings] = await Promise.all([
    plugin.getCustomerInfo().catch(() => null), plugin.getOfferings().catch(() => null),
  ]);
  const packages = new Map<ProductId, Package>();
  const prices: Partial<Record<ProductId, string>> = {};
  // Don't sell or show breaks when entitlement lookup failed. Restore stays available.
  if (receipt) for (const pack of offerings?.current?.availablePackages ?? []) {
    const { identifier, priceString } = pack.product;
    if (!isProduct(identifier) || !priceString?.trim()) continue;
    if (identifier === 'remove_ads' && !currentSponsor()) continue;
    packages.set(identifier, pack);
    prices[identifier] = priceString;
  }
  let busy = false;
  setStore({
    prices,
    async buy(id) {
      const aPackage = packages.get(id);
      if (busy || !aPackage || (id === 'remove_ads' && !currentSponsor())) return false;
      busy = true;
      try { return owned(await plugin.purchasePackage({ aPackage })).includes(id); }
      finally { busy = false; }
    },
    async restore() { return owned(await plugin.restorePurchases()); },
    async clubExpiry() {
      const expiry = (await plugin.getCustomerInfo()).customerInfo.entitlements.active.tower_club?.expirationDate;
      return expiry ? Date.parse(expiry) || null : null;
    },
  });
  return receipt ? owned(receipt) : [];
}

let started: Promise<Ownership[] | null> | undefined;
export function connectStore() {
  if (!started) started = start().catch(() => null);
  return started;
}

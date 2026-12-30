import { isProduct, type Ownership, type ProductId } from './editions';
import type { Store } from './monetize';

type Package = { product: {
  identifier: string; priceString: string; price: number; productCategory: string;
  productType: string; subscriptionPeriod: string | null;
} };
type Receipt = { customerInfo: {
  requestDate: string;
  entitlements: { active: Record<string, { expirationDate: string | null }>; verification?: string };
} };

export interface PurchasesBridge {
  configure(options: { apiKey: string }): Promise<void>;
  getOfferings(): Promise<{ current?: { availablePackages: Package[] } | null }>;
  getCustomerInfo(): Promise<Receipt>;
  purchasePackage(options: { aPackage: Package }): Promise<Receipt>;
  restorePurchases(): Promise<Receipt>;
}

export type Mode = 'off' | 'styles' | 'city';
export function phaseOneMode(value?: string): Mode {
  return value === 'styles' || value === 'city' ? value : 'off';
}

export function oneTime(pack: Package, platform: string) {
  const p = pack.product;
  return isProduct(p.identifier) && !!p.priceString?.trim() && Number.isFinite(p.price) && p.price > 0 &&
    p.productCategory === 'NON_SUBSCRIPTION' && p.subscriptionPeriod === null &&
    (p.productType === 'NON_CONSUMABLE' || (platform === 'android' && p.productType === 'UNKNOWN'));
}

// A cached positive restore helps an owner offline. A stale negative lookup
// never authorizes another sale or an ad. No purchase state enters analytics.
function readReceipt({ customerInfo: info }: Receipt) {
  const { active, verification } = info.entitlements;
  if (!active || Array.isArray(active) || typeof active !== 'object' || verification === 'FAILED')
    throw new Error('Ownership unavailable');
  const ids = Object.keys(active).filter((id): id is Ownership =>
    isProduct(id) || id === 'starter_pack' || id === 'tower_club');
  for (const id of ids) {
    if (id !== 'tower_club' && active[id]?.expirationDate !== null) throw new Error('Expected permanent ownership');
  }
  const expiry = active.tower_club?.expirationDate;
  return { ids, expiry: expiry ? Date.parse(expiry) || null : null, checked: Date.parse(info.requestDate) };
}

export function billingSession(plugin: PurchasesBridge, platform: string, mode: Mode, sponsorReady: () => boolean) {
  let account: ReturnType<typeof readReceipt> | null = null;
  const packages = new Map<ProductId, Package>();
  let busy = false;

  function prices() {
    const result: Partial<Record<ProductId, string>> = {};
    if (!account || busy || mode === 'off') return result;
    const age = Date.now() - account.checked;
    if (!(age >= -60_000 && age < 30 * 60_000)) return result;
    const { ids } = account;
    for (const [id, pack] of packages) {
      if (ids.includes(id)) continue;
      if (id === 'remove_ads' && (mode !== 'city' || ids.includes('starter_pack') ||
          ids.includes('tower_club') || !sponsorReady())) continue;
      result[id] = pack.product.priceString;
    }
    return result;
  }

  async function refresh() {
    if (busy) return null;
    busy = true;
    account = null;
    packages.clear();
    try {
      const [receipt, offers] = await Promise.all([
        plugin.getCustomerInfo(), mode === 'off' ? null : plugin.getOfferings().catch(() => null),
      ]);
      account = readReceipt(receipt);
      const available = offers?.current?.availablePackages ?? [];
      for (const pack of available) {
        const id = pack.product.identifier;
        if (isProduct(id) && oneTime(pack, platform) &&
            available.filter(p => p.product.identifier === id).length === 1) packages.set(id, pack);
      }
      return account.ids;
    } catch {
      account = null;
      return null;
    } finally { busy = false; }
  }

  const store: Store = {
    get prices() { return prices(); },
    async buy(id) {
      const aPackage = packages.get(id);
      if (!aPackage || !prices()[id]) return false;
      busy = true;
      account = null;
      try {
        const receipt = await plugin.purchasePackage({ aPackage });
        const updated = readReceipt(receipt);
        if (!updated.ids.includes(id)) return false;
        account = updated;
        return true;
      } catch {
        return false;
      } finally { busy = false; }
    },
    async restore() {
      if (busy) throw new Error('Store busy');
      busy = true;
      account = null;
      try {
        account = readReceipt(await plugin.restorePurchases());
        return account.ids;
      } finally { busy = false; }
    },
    async clubExpiry() { return account?.expiry ?? null; },
  };
  return { store, refresh };
}

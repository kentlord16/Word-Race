import { Capacitor, registerPlugin } from '@capacitor/core';
import { billingSession, phaseOneMode, type PurchasesBridge } from './billing';
import { setStore } from './monetize';
import type { Ownership } from './editions';

export type Sponsor = { brand: string; copy: string; contact: string; until: number };
const env = import.meta.env;
const mode = phaseOneMode(env.VITE_PHASE_ONE);
export function currentSponsor(): Sponsor | undefined {
  if (mode !== 'city' || !Capacitor.isNativePlatform() || navigator.onLine === false) return;
  // Only locally bundled, reviewed static copy. No web content or redirects.
  const brand = env.VITE_SPONSOR_NAME?.trim();
  const copy = env.VITE_SPONSOR_COPY?.trim();
  const contact = env.VITE_AD_REPORT_EMAIL?.trim();
  const end = env.VITE_SPONSOR_UNTIL || '';
  const until = Date.parse(end);
  if (!brand || brand.length > 32 || !copy || copy.length > 96 || !contact ||
      !/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact) ||
      !/(Z|[+-]\d\d:\d\d)$/.test(end) || !(until > Date.now())) return;
  try {
    if (localStorage.getItem('wt-hidden-sponsor') === brand) return;
  } catch { return; }
  return { brand, copy, contact, until };
}

let session: ReturnType<typeof billingSession> | undefined;
async function start() {
  const platform = Capacitor.getPlatform();
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Purchases')) return null;
  const apiKey = platform === 'ios' ? env.VITE_RC_IOS : env.VITE_RC_ANDROID;
  const prefix = platform === 'ios' ? 'appl_' : platform === 'android' ? 'goog_' : null;
  if (!prefix || !apiKey || !(apiKey.startsWith(prefix) || apiKey.startsWith('test_'))) return null;
  if (!session) {
    const plugin = registerPlugin<PurchasesBridge>('Purchases');
    await plugin.configure({ apiKey });
    session = billingSession(plugin, platform, mode, () => !!currentSponsor());
    setStore(session.store);
  }
  return session.refresh();
}

let pending: Promise<Ownership[] | null> | undefined;
export function connectStore() {
  if (!pending) pending = start().catch(() => null).finally(() => { pending = undefined; });
  return pending;
}

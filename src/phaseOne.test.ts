import { it } from 'vitest';
import assert from 'node:assert/strict';
import { billingSession, oneTime, phaseOneMode, type PurchasesBridge } from './billing';
import { BREAK_WINDOW, CITY_GAP, DISPLAY_MS, SUMMARY_MS, canStartBreak, cityWin, playDay, readPace } from './cityBreaks';
import { grant } from './editions';
import { load, save, SAVE_KEY } from './store';
import { settleGame } from './settlement';
import { printOf, previewTower, readPrint } from './towerPrint';
import { goalOf, scoreOf, type Result } from './game';

const product = (identifier: string) => ({ product: {
  identifier, productType: 'NON_CONSUMABLE', productCategory: 'NON_SUBSCRIPTION',
  subscriptionPeriod: null, price: 1.99, priceString: '1,99 €',
} });
const receipt = (ids: string[] = [], age = 0) => ({ customerInfo: {
  requestDate: new Date(Date.now() - age).toISOString(),
  entitlements: { active: Object.fromEntries(ids.map(id => [id, { expirationDate: null }])) },
} });
function bridge(props: Partial<PurchasesBridge> = {}): PurchasesBridge {
  return {
    configure: async () => {},
    getCustomerInfo: async () => receipt(),
    getOfferings: async () => ({ current: { availablePackages: ['remove_ads', 'firefly'].map(product) } }),
    purchasePackage: async ({ aPackage }) => receipt([aPackage.product.identifier]),
    restorePurchases: async () => receipt(['firefly', 'remove_ads']),
    ...props,
  };
}
it('defaults to off, including misspelled activation settings, without blocking restore', async () => {
  for (const mode of [undefined, 'on', 'true', 'City', 'off']) {
    const { store, refresh } = billingSession(bridge(), 'ios', phaseOneMode(mode), () => true);
    await refresh();
    assert.deepEqual(store.prices, {});
    assert.equal(await store.buy('firefly'), false);
    assert.deepEqual(await store.restore(), ['firefly', 'remove_ads']);
  }
});
it('a real localized one-time price and a live sponsor are required for removal', async () => {
  let eligible = false;
  const { store, refresh } = billingSession(bridge(), 'ios', 'city', () => eligible);
  assert.deepEqual(store.prices, {});
  await refresh();
  assert.deepEqual(store.prices, { firefly: '1,99 €' });
  eligible = true;
  assert.equal(store.prices.remove_ads, '1,99 €');
  eligible = false;
  assert.equal(await store.buy('remove_ads'), false);
  const styles = billingSession(bridge(), 'ios', 'styles', () => true);
  await styles.refresh();
  assert.deepEqual(styles.store.prices, { firefly: '1,99 €' });
  const pack = product('firefly');
  pack.product.productType = 'UNKNOWN';
  assert(!oneTime(pack, 'ios'));
  assert(oneTime(pack, 'android'));
  for (const type of ['CONSUMABLE', 'AUTO_RENEWABLE_SUBSCRIPTION', 'NON_RENEWABLE_SUBSCRIPTION']) {
    pack.product.productType = type;
    assert(!oneTime(pack, 'android'));
    assert(!oneTime(pack, 'ios'));
  }
});
it('never offers a second removal or ad to existing owners or Club members', async () => {
  for (const id of ['remove_ads', 'starter_pack', 'tower_club']) {
    const { store, refresh } = billingSession(bridge({ getCustomerInfo: async () => receipt([id]) }), 'ios', 'city', () => true);
    await refresh();
    assert.equal(store.prices.remove_ads, undefined);
    assert.equal(await store.buy('remove_ads'), false);
  }
});
it('blocks repeated taps and suppresses breaks until an in-flight payment is resolved', async () => {
  let calls = 0;
  const { store, refresh } = billingSession(bridge({ purchasePackage: async () => {
    calls++;
    return receipt(['remove_ads']);
  } }), 'ios', 'city', () => true);
  await refresh();
  const first = store.buy('remove_ads');
  assert.deepEqual(store.prices, {});
  assert.equal(await store.buy('remove_ads'), false);
  assert.equal(await first, true);
  assert.equal(calls, 1);
  assert.equal(store.prices.remove_ads, undefined);
  assert.deepEqual(await store.restore(), ['firefly', 'remove_ads']);
  assert.deepEqual(store.prices, {});
});
it('a stale, invalid or failed lookup never licenses ads or purchases', async () => {
  for (const getCustomerInfo of [async () => receipt([], 1800001), async () => { throw Error('offline'); },
    async () => ({ customerInfo: { ...receipt().customerInfo, entitlements: { active: {}, verification: 'FAILED' } } })]) {
    const { store, refresh } = billingSession(bridge({ getCustomerInfo }), 'ios', 'city', () => true);
    await refresh();
    assert.deepEqual(store.prices, {});
    assert.equal(await store.buy('firefly'), false);
  }
});
it('a failed restore, cancelled or pending purchase earns no unlock and blocks ads', async () => {
  const fail = async () => { throw Error('cancelled'); };
  for (const purchasePackage of [fail, async () => receipt(), async () => receipt(['firefly'])]) {
    const { store, refresh } = billingSession(bridge({ purchasePackage, restorePurchases: fail }), 'ios', 'city', () => true);
    await refresh();
    assert.equal(await store.buy('remove_ads'), false);
    assert.deepEqual(store.prices, {});
    await refresh();
    await assert.rejects(store.restore());
    assert.deepEqual(store.prices, {});
  }
});
it('two City breaks are a ceiling and skipped windows are never queued', () => {
  const start = 100 * CITY_GAP;
  let p = playDay(readPace(), 1);
  let last = 0;
  const breaks = [];
  for (const day of [1,2]) {
    for (let i=1; i<=30; i++) {
      const now = start + (day * 30 + i) * 3 * 60_000;
      const result = cityWin(p, day, now, last, i === 9, i !== 12);
      p = readPace(JSON.parse(JSON.stringify(result.pace)));
      if (result.due) {
        last = now + BREAK_WINDOW;
        breaks.push([day, i]);
      }
    }
  }
  assert.deepEqual(breaks, [[2, 3], [2, 15]]);
  assert.equal(DISPLAY_MS, 5000);
  assert(!canStartBreak(start, start + SUMMARY_MS - 1, Infinity));
  assert(canStartBreak(start, start + SUMMARY_MS, Infinity));
  assert(!canStartBreak(start, start + SUMMARY_MS + 201, Infinity));
  assert(!canStartBreak(start, start + SUMMARY_MS, start + SUMMARY_MS));
});

const city: Result = { kind: 'tower', level: 1, seed: 'lvl1', minutes: null, powers: [],
  floors: [3, 4, 5], stars: 3, boards: ['cat', 'star', 'light'].map(word => ({ word, guesses: 1, solved: true })) };
it('previews actual shape without answers, including a fall, and ignores partial old saves', () => {
  for (const result of [city, { ...city, level: undefined, daily: 23, floors: undefined,
    boards: [...city.boards, { word: 'planet', guesses: 6, solved: false }] }]) {
    const towerPrint = printOf(result);
    const { result: preview, sample } = previewTower({ towerPrint, dailyTower: null });
    assert.equal(sample, false);
    assert(!JSON.stringify(towerPrint).includes('light'));
    assert.equal(goalOf(preview), goalOf(result));
    assert.equal(scoreOf(preview).solved, scoreOf(result).solved);
    assert.deepEqual(printOf(preview), towerPrint);
  }
  assert.equal(readPrint({ ...printOf(city), widths: [-1] }), undefined);
  assert(previewTower({ dailyTower: null }).sample);
});
it('settling a win, saving, reloading and restoring both looks does not repay or spend coins', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map([[SAVE_KEY, JSON.stringify({ coins: 402, games: 9, owned: ['tower-sorbet'], shields: 2 })]]);
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v),
    } });
    const s = load();
    const { updated, summary } = settleGame(s, city, null, 120, Date.now());
    assert.equal(updated.coins, s.coins + summary.coins.total);
    assert.equal(save(updated), true);
    const fresh = load();
    assert.equal(fresh.games, 10);
    assert.equal(fresh.city.stars[1], 3);
    assert.deepEqual(fresh.towerPrint?.widths, [3, 4, 5]);
    const owned = grant(fresh, ['remove_ads', 'firefly']);
    assert.equal(grant(owned, ['remove_ads', 'firefly']), owned);
    assert.equal(owned.coins, updated.coins);
    assert.equal(owned.shields, updated.shields);
    assert.equal(owned.towerStyle, s.towerStyle);
    assert(owned.owned.includes('tower-sorbet'));
    Object.defineProperty(globalThis, 'localStorage', { value: { setItem() { throw Error('full'); } } });
    assert.equal(save(owned), false);
  } finally {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

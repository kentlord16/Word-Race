// Only use disposable browser contexts and the local Vite dev server.
// No production builds, real store, ad accounts or network creatives.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw Error('Local Vite only');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')));

async function run(browser, scenario) {
  const web = scenario === 'web';
  const page = await browser.newPage({
    viewport: web ? { width: 320, height: 568 } : { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(12000);
  if (!web) {
    // Test doubles only in this browser context. No QA switch in game code.
    await page.route(/\/src\/nativeStore\.ts(?:\?.*)?$/, route => route.fulfill({
      contentType: 'application/javascript',
      body: `import { setStore } from '/src/monetize.ts';
        setStore({ prices: { remove_ads: '$4.99', firefly: '$1.99' }, buy: async () => false, restore: async () => [] });
        export const connectStore = async () => null;
        export const currentSponsor = () => ({ brand: 'Test', copy: 'Local fixture only',
          contact: 'qa@example.invalid', until: Date.now() + 60000 });`,
    }));
  }
  await page.addInitScript(scenario => {
    if (localStorage.getItem('word-race')) return;
    const d = new Date();
    const day = (Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()) - Date.UTC(2026,10,16)) / 86400000 + 1;
    localStorage.setItem('word-race', JSON.stringify({
      sound: false, seenTutorial: true, games: 8, coins: 100, noAds: scenario === 'owner',
      city: { stars: {}, lives: 5, nextAt: 0, shown: 1, unlimitedUntil: scenario === 'timed' ? Date.now() + 60000 : 0 },
      cityPace: { day, first: scenario === 'first' ? day : day - 1, wins: 2, shown: 0, seen: false },
    }));
  }, scenario);
  try {
    await page.goto(url.href);
    await page.locator('.tabbar').getByText('City', { exact: true }).tap();
    await page.locator('.city-play').tap();
    const words = await page.evaluate(async () => {
      const { nextWord } = await import('/src/game.ts');
      const { levelFor } = await import('/src/campaign.ts');
      const { lengths } = levelFor(1);
      const b = [];
      while (b.length < lengths.length) b.push({ word: nextWord('tower', 'lvl1', b, lengths), solved: true, guesses: 1 });
      return b.map(x => x.word);
    });
    for (const [i, word] of words.entries()) {
      await page.locator('.board-info').filter({ hasText: 'Floor ' + (i+1) + ' of' }).waitFor();
      await page.keyboard.type(word);
      await page.keyboard.press('Enter');
    }
    await page.locator('main.done').waitFor();
    const won = await read(page);
    assert.equal(won.games, 9);
    assert.equal(won.city.stars[1], 3);
    assert.equal(won.cityPace.wins, 3);
    assert(won.coins > 100);
    const due = ['dismiss', 'skip', 'background', 'timeout'].includes(scenario);
    if (due) {
      await button(page, 'Skip ad').waitFor();
      assert.equal(await page.locator('.play-next').count(), 0);
      await page.locator('.city-win-credit').waitFor();
      if (scenario === 'skip') await button(page, 'Skip ad').tap();
      else if (scenario === 'background') await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      else {
        await button(page, 'Close ad').waitFor();
        assert.equal(await page.locator('.level-stars').count(), 1);
        if (scenario === 'dismiss') await button(page, 'Close ad').tap();
      }
    } else assert.equal(await page.locator('.city-break').count(), 0);
    await page.locator('.play-next').waitFor();
    const after = await read(page);
    assert.equal(after.cityPace.seen, ['dismiss', 'timeout'].includes(scenario));
    assert.equal(after.coins, won.coins);
    assert.equal(after.games, won.games);
    assert.equal(after.cityPace.shown, Number(due));
    await button(page, 'Back to Tower City').tap();
    await page.locator('.city-play').waitFor();
    assert.equal(await page.locator('.city-no-ads').count(), Number(after.cityPace.seen));
    if (web) {
      await page.locator('.tabbar').getByText('Shop', { exact: true }).tap();
      await button(page, 'Special').tap();
      await button(page, 'Preview Firefly').tap();
      const modal = page.getByRole('dialog');
      await modal.getByText('Your last tower').waitFor();
      await modal.getByAltText('Firefly share card').waitFor();
      await button(page, 'Midnight').tap();
      await modal.getByAltText('Midnight Skyline share card').waitFor();
      await button(page, 'Current').tap();
      await modal.getByAltText('Rainbow share card').waitFor();
      assert(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await button(page, 'Done').tap();
      assert.equal(await page.locator('.edition-info .btn').count(), 0);
      assert.equal((await read(page)).coins, won.coins);
      assert.equal((await read(page)).towerStyle, won.towerStyle);
    }
    assert.deepEqual(errors, []);
    console.log(scenario, 'passed');
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const name of ['web', 'first', 'owner', 'timed', 'skip', 'background', 'dismiss', 'timeout']) await run(browser, name);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

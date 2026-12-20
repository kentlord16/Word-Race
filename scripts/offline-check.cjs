// After npm run build, serve dist over localhost and pass the game's root URL.
// Usage with Playwright installed: node scripts/offline-check.cjs http://localhost:4173/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const base = new URL(process.argv[2] || 'http://localhost:4173/');
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Use a local production build');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await page.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
    await page.goto(new URL('credits.html', base).href);
    await page.evaluate(async () => {
      localStorage.setItem('word-tower-arm:first_game', 'daily');
      await caches.open('another-local-app');
    });
    await page.goto(base.href);
    await page.locator('.first-invite').waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    const files = await page.evaluate(async () => {
      const keys = await caches.keys();
      if (!keys.includes('another-local-app')) throw new Error('Unrelated cache was removed');
      const cache = await caches.open(keys.find((key) => key.startsWith('word-race-')));
      return (await cache.keys()).map((request) => request.url.split('/').pop());
    });
    for (const prefix of ['meanings-', '3-', '9-', '10-']) {
      assert.ok(files.some((f) => f.startsWith(prefix) && f.endsWith('.js')), 'Missing ' + prefix);
    }

    // The last page visited must not replace the game in the offline cache.
    await page.goto(new URL('privacy.html', base).href);
    const devTools = await page.context().newCDPSession(page);
    await devTools.send('Network.clearBrowserCache');
    const failed = [];
    page.on('requestfailed', (request) => failed.push(request.url()));
    await page.context().setOffline(true);
    await page.goto(new URL('?source=return', base).href);
    await page.locator('.first-invite button').click();
    await page.locator('.board').waitFor();
    await page.keyboard.type('cat');
    await page.keyboard.press('Enter');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')).dailyTower);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('word-race')).dailyTower?.guesses.length === 1);
    const tower = await saved();
    assert.deepEqual(tower.guesses, ['cat']);
    await page.reload();
    await page.getByRole('button', { name: 'Keep climbing' }).click();
    await page.locator('.board').waitFor();
    assert.deepEqual((await saved()).guesses, tower.guesses);
    assert.deepEqual(failed, []);
    console.log('Offline launch and saved Daily resume passed.');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

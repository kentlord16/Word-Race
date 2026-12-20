// Run against Vite with Playwright. No real save data or competition posts.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['127.0.0.1','localhost'].includes(url.hostname)) throw new Error('Use a local dev server');

async function check(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true,
    isMobile: width < 600, reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  const button = name => page.getByRole('button', { name, exact: true });
  const save = () => page.evaluate(() => localStorage.getItem('word-race'));
  await page.goto(url.href);
  await page.waitForFunction(() => !!localStorage.getItem('word-race'));
  const before = await save();
  await button('How to play').tap();
  await button('TEN').tap();
  await page.getByText('E is out. Find a word with A.').waitFor();
  await button('TAN').tap();
  await button('Try five letters').tap();
  await button('STARE').tap();
  await page.getByText('T needs to move.').waitFor();
  await button('SMART').tap();
  await button('Practice again').waitFor();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByRole('dialog').count(), 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await page.keyboard.press('Escape');
  assert.equal(await save(), before);
  await button('Race').tap();
  await button('How to play').tap();
  await button('Close').tap();
  await button('Start daily race').waitFor();
  assert.ok(await page.locator('.launch-duel').isVisible());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  await page.close();
  console.log(width, 'lesson, retry, keyboard, save isolation and Race navigation passed.');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const [width, height] of [[320,568], [390,844], [1366,800]]) await check(browser, width, height);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

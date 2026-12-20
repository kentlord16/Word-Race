// With Playwright installed, run against a local Vite dev server. Uses disposable
// browser profiles, real guesses and a fixed date. No test-only code in the app.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Use the local Vite dev server');

const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')));
async function guess(page, word) {
  await page.keyboard.type(word);
  await page.keyboard.press('Enter');
}

async function climb(page, seed, count, city = false) {
  const boards = [];
  for (let i = 0; i < count; i++) {
    await page.locator('.board-info').filter({ hasText: 'Floor ' + (i + 1) + ' of' }).waitFor();
    const word = await page.evaluate(async ({ seed, boards, city }) => {
      const game = await import('/src/game.ts');
      return game.nextWord('tower', seed, boards, city ? [3, 4, 5] : undefined);
    }, { seed, boards, city });
    await guess(page, word);
    boards.push({ word, solved: true, guesses: 1 });
  }
}

async function fresh(browser, width, arm) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  await page.addInitScript((arm) => localStorage.setItem('word-tower-arm:first_game', arm), arm);
  await page.goto(url.href);
  await page.locator('.first-invite button').tap();
  await page.locator('.board').waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  return page;
}

async function city(browser, width) {
  const page = await fresh(browser, width, 'city');
  await climb(page, 'lvl1', 3, true);
  await page.locator('main.done').waitFor();
  const { city } = await read(page);
  assert.equal(city.stars[1], 3);
  assert.equal(city.lives, 5);
  await page.locator('.play-next').tap();
  await page.getByRole('dialog').waitFor();
  await page.close();
}

async function daily(browser, width) {
  const page = await fresh(browser, width, 'daily');
  const day = (await read(page)).lastSeen;
  await guess(page, 'qzx');
  await page.locator('.toast').filter({ hasText: /word list/i }).waitFor();
  assert.equal((await read(page)).dailyTower.guesses.length, 0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await guess(page, 'cat');
  await guess(page, 'cat');
  await page.locator('.toast').filter({ hasText: /already/i }).waitFor();
  assert.deepEqual((await read(page)).dailyTower.guesses, ['cat']);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await climb(page, 'tower' + day, 2);
  await page.locator('.board-info').filter({ hasText: 'Floor 3 of' }).waitFor();
  for (const w of ['plane', 'crane', 'flute', 'share', 'water', 'score']) await guess(page, w);
  await page.locator('.reveal').tap();
  await page.locator('main.done').waitFor();
  const { dailyTower, games } = await read(page);
  assert.equal(games, 1);
  assert.equal(dailyTower.done, true);
  const missed = dailyTower.boards[2].word.toUpperCase();
  await page.locator('.floor-meaning.on').filter({ hasText: missed }).waitFor();
  await page.getByRole('button', { name: 'Clear floor 3' }).tap();
  await page.locator('.board').waitFor();
  const held = (await read(page)).anytimeTower;
  assert.equal(held.personalGoal, 3);
  await page.reload();
  await page.getByRole('button', { name: /Continue tower/ }).tap();
  await page.locator('.floor-meter .rival').waitFor();
  await climb(page, held.seed, 3);
  await page.locator('.toast.climb').filter({ hasText: /Goal reached/ }).waitFor();
  assert.deepEqual((await read(page)).dailyTower, dailyTower);

  // Come back the next day. Both the saved Anytime and the new Daily have a place.
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00'));
  await page.reload();
  await page.locator('.daily-goal').filter({ hasText: 'floor 3' }).waitFor();
  await page.getByRole('button', { name: /Continue tower.*floor 4/ }).waitFor();
  await page.getByRole('button', { name: 'Start climbing', exact: true }).tap();
  await page.locator('.floor-meter .rival').waitFor();
  const back = await read(page);
  assert.equal(back.anytimeTower.seed, held.seed);
  assert.equal(back.dailyTower.day, day + 1);
  assert.equal(back.history[day].floors, 2);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const width of [320, 390]) {
      await Promise.all([city(browser, width), daily(browser, width)]);
      console.log(width, 'City, Daily, retry and next-day return passed.');
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

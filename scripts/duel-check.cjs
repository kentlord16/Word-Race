// Run with Playwright against a local Vite dev server, with or without VITE_COMPETITION.
// Both turns use the real board and keyboard. Only the clock and seed are controlled.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw new Error('Use the local Vite dev server');

const button = (page, name) => page.getByRole('button', { name, exact: true });
const storage = page => page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }));
const field = (page, whose) => page.getByLabel(whose + ' player nickname');

async function start(page, first) {
  if (first) {
    // Force the same candidate twice. A rematch still needs a fresh opening word.
    await page.evaluate(() => { window.random = Math.random; Math.random = () => 0.123456; });
    await button(page, 'Start first turn').tap();
    await page.evaluate(() => { Math.random = window.random; });
  } else {
    await button(page, 'Start second turn').tap();
  }
  await page.locator('main.play.duel').waitFor();
  await page.locator('.countdown').waitFor({ state: 'hidden' });
  await page.getByLabel('0 solved', { exact: true }).waitFor();
  await page.getByLabel('Typing: empty', { exact: true }).waitFor();
  assert.equal(await page.locator('.board [aria-label^="Guess "]').count(), 0);
  assert.equal(await page.locator('.powers').isVisible(), false);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function solve(page, word) {
  await page.clock.fastForward(12000);
  await page.keyboard.type(word);
  await page.keyboard.press('Enter');
  await page.locator('.row.won').waitFor();
  await page.clock.fastForward(500);
  assert.equal(await page.locator('.chest-pop, .coin-pop, .xp-pop').count(), 0);
  await page.clock.fastForward(1600);
  await page.locator('.row.won').waitFor({ state: 'detached' });
}

async function skip(page) {
  await button(page, 'Skip').tap();
  const reveal = page.locator('.reveal .answer-tiles');
  await reveal.waitFor();
  const answer = await reveal.getAttribute('aria-label');
  await page.locator('.reveal').tap();
  return answer;
}

async function confirm(page, action) {
  await button(page, 'Pause').tap();
  const pause = page.getByRole('dialog');
  await button(pause, action).tap();
  await button(pause, 'Keep playing').waitFor();
  await button(pause, action).tap();
}

async function duel(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    isMobile: true, hasTouch: true, reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2026-12-20T12:00:00') });
  await page.addInitScript(() => localStorage.setItem('word-race', JSON.stringify({
    sound: false, games: 4, kind: 'race', coins: 375, best: { 'race-3': { solved: 5, guesses: 14 } },
  })));
  const unexpected = [];
  await page.route('**/*', route => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.origin === url.origin && request.method() === 'GET' && !target.pathname.startsWith('/api/')) return route.continue();
    unexpected.push(request.url());
    return route.abort();
  });
  await page.goto(url.href);
  await page.locator('.race-hub').waitFor();
  const before = await storage(page);
  const words = await page.evaluate(async () => (await import('/src/game.ts')).wordsForSeed('4fzyo8').slice(0, 4));
  await page.getByRole('button', { name: /^Pass & play/i }).tap();
  await field(page, 'First').fill('Sam');
  await start(page, true);
  assert.equal(await skip(page), words[0]);
  await solve(page, words[1]);
  const wrong = words[2] === 'flute' ? 'crane' : 'flute';
  await page.keyboard.type(wrong);
  await page.keyboard.press('Enter');
  await page.getByLabel('Guess 1: ' + wrong.toUpperCase()).waitFor();
  await page.keyboard.type('ch');
  await page.clock.fastForward(180000);

  // No first-turn answer, partial board or results behind the handoff.
  const handoff = page.locator('main.duel-handoff');
  await handoff.waitFor();
  await page.clock.fastForward(240000);
  assert.match(await handoff.innerText(), /Pass to Player 2/i);
  assert.equal(await page.locator('.board, .reveal, .race-finish, .missed-words').count(), 0);
  const text = await handoff.evaluate(el => el.textContent + ' ' + [...el.querySelectorAll('[aria-label]')].map(n => n.ariaLabel).join(' '));
  for (const word of [wrong, ...words.slice(0, 3)]) assert.doesNotMatch(text, new RegExp('\\b' + word + '\\b', 'i'));
  assert.deepEqual(await storage(page), before);

  // The second player gets the same three words, with a different skip.
  await start(page, false);
  await solve(page, words[0]);
  assert.equal(await skip(page), words[1]);
  await solve(page, words[2]);
  await page.clock.fastForward(180000);
  const finish = page.locator('main.duel-finish');
  await finish.waitFor();
  assert.match(await finish.locator('h1').innerText(), /Player 2 wins!/i);
  await finish.locator('.race-finish').waitFor();
  // One skip and one timeout per player, including words the other player solved.
  for (const [i, name] of ['Sam', 'Player 2'].entries()) {
    const summary = finish.locator('.duel-misses').filter({ hasText: name });
    const missed = await summary.locator('.missed-words li > b').allTextContents();
    assert.deepEqual(missed.map(word => word.trim().toLowerCase()), [words[i], words[i + 2]]);
    assert.match(await finish.locator('.duel-scores section').nth(i).innerText(), new RegExp((i + 1) + ' word', 'i'));
  }
  assert.deepEqual(await storage(page), before);

  await button(page, 'Rematch').tap();
  await page.locator('main.duel-setup').waitFor();
  assert.equal(await field(page, 'First').inputValue(), 'Player 2');
  assert.equal(await field(page, 'Second').inputValue(), 'Sam');
  assert.equal(await page.locator('.duel-series b').innerText(), '1 – 0');
  await field(page, 'First').fill('New player');
  assert.equal(await page.locator('.duel-series').count(), 0);
  await field(page, 'First').fill('Player 2');
  assert.equal(await page.locator('.duel-series b').innerText(), '1 – 0');
  await start(page, true);
  assert.notEqual(await skip(page), words[0]);
  await confirm(page, 'End turn');
  await handoff.waitFor();
  await start(page, false);
  await confirm(page, 'Exit duel');
  await page.locator('.race-hub').waitFor();
  assert.deepEqual(await storage(page), before);
  assert.deepEqual(unexpected, []);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const width of [320, 390]) {
      await duel(browser, width);
      console.log(width, 'local duel, handoff, missed words, rematch and profile isolation passed.');
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

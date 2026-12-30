// Run with Playwright against a local Vite dev server. All saves and events
// belong to disposable browser profiles, and the clock never refills a life.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Use the local Vite dev server');

const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')));
const events = (page, name) => page.evaluate(name =>
  JSON.parse(localStorage.getItem('word-race-events')).filter(([, event]) => event === name).map(([, , props]) => props), name);
const floor = (page, n) => page.locator('.board-info').filter({ hasText: 'Floor ' + n + ' of' }).waitFor();

async function fresh(browser, width, arm, lives = 5) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    isMobile: true, hasTouch: true, reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  await page.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  await page.addInitScript(({ arm, lives }) => {
    if (localStorage.getItem('word-race')) return;
    localStorage.setItem('word-tower-arm:first_game', arm);
    localStorage.setItem('word-race', JSON.stringify({
      sound: false, city: { stars: {}, lives, nextAt: 0, shown: 1 },
    }));
  }, { arm, lives });
  await page.goto(url.href);
  await page.locator('.first-invite button').waitFor();
  return page;
}

async function guess(page, word) {
  await page.keyboard.type(word);
  await page.keyboard.press('Enter');
}

async function city(browser, width, lives) {
  const page = await fresh(browser, width, 'city', lives);
  await button(page, 'Play level 1').tap();
  await floor(page, 1);
  const started = await read(page);
  assert.equal(started.city.lives, lives - 1);
  const words = await page.evaluate(async () => {
    const { nextWord } = await import('/src/game.ts');
    const { levelFor } = await import('/src/campaign.ts');
    const { lengths } = levelFor(1);
    const boards = [];
    while (boards.length < lengths.length) {
      const word = nextWord('tower', 'lvl1', boards, lengths);
      boards.push({ word, solved: true, guesses: 1 });
    }
    return boards.map(b => b.word);
  });

  // Interrupt the very first word with both an accepted guess and an unfinished one.
  const wrong = words[0] === 'cat' ? 'dog' : 'cat';
  await guess(page, wrong);
  const first = words[0].slice(0, 2);
  await page.keyboard.type(first);
  await page.reload();
  await button(page, 'Resume level 1').tap();
  await page.getByLabel('Guess 1: ' + wrong.toUpperCase(), { exact: true }).waitFor();
  await page.getByLabel('Typing: ' + first.toUpperCase(), { exact: true }).waitFor();
  assert.equal((await read(page)).city.lives, lives - 1);
  await guess(page, words[0].slice(first.length));

  // Save from inside the game. City must let us return even with zero lives.
  await floor(page, 2);
  await page.getByRole('button', { name: /^Extra:/ }).tap();
  await page.keyboard.type(words[1][0]);
  await button(page, 'Pause').tap();
  await button(page, 'Save & leave').tap();
  await page.locator('main.city-screen').waitFor();
  await page.getByRole('button', { name: /^Resume level 1\b/ }).tap();
  await floor(page, 2);
  await page.getByLabel('Typing: ' + words[1][0].toUpperCase(), { exact: true }).waitFor();
  assert.equal(await page.locator('.board .row').count(), 7);
  const resumed = await read(page);
  assert.equal(resumed.games, started.games);
  assert.equal(resumed.city.lives, lives - 1);
  assert.equal(resumed.city.nextAt, started.city.nextAt);
  assert.equal(resumed.coins, started.coins);
  await guess(page, words[1].slice(1));
  await floor(page, 3);
  await guess(page, words[2]);
  await page.locator('main.done').waitFor();

  // One completion and one life returned. Using Extra costs one of the three stars.
  await page.reload();
  await page.locator('main.home').waitFor();
  assert.equal(await button(page, 'Resume level 1').count(), 0);
  const done = await read(page);
  assert.equal(done.games, 1);
  assert.equal(done.cityHeld, null);
  assert.equal(done.city.lives, lives);
  assert.equal(done.city.stars[1], 2);
  assert.deepEqual((await events(page, 'level_start')).map(e => !!e.resumed), [false, true, true]);
  assert.equal((await events(page, 'level_clear')).length, 1);
  await page.close();
}

async function dailyStarts(browser) {
  const page = await fresh(browser, 320, 'daily');
  await page.locator('.first-invite button').tap();
  await floor(page, 1);
  const wrong = await page.evaluate(async () => {
    const { nextWord, dailySeed, dailyNumber } = await import('/src/game.ts');
    return nextWord('tower', dailySeed('tower', dailyNumber()), []) === 'cat' ? 'dog' : 'cat';
  });
  await guess(page, wrong);
  await page.reload();
  await button(page, 'Keep climbing').tap();
  await page.getByLabel('Guess 1: ' + wrong.toUpperCase()).waitFor();
  await button(page, 'Pause').tap();
  await button(page, 'Save & leave').tap();
  await button(page, 'Race').tap();
  await button(page, 'Start daily race').tap();
  await page.locator('.race-course').waitFor();
  await page.locator('.countdown').waitFor({ state: 'hidden' });
  await page.keyboard.type('ch');
  await page.reload();
  await button(page, 'Resume daily race').tap();
  await page.getByRole('dialog').waitFor();
  await button(page, 'End race & see results').tap();
  await button(page, 'End daily race').waitFor();
  assert.equal((await read(page)).dailyRace, null);
  await button(page, 'Keep playing').tap();
  await page.getByLabel('Typing: CH', { exact: true }).waitFor();
  await button(page, 'Pause').tap();
  await button(page, 'Save & leave').tap();
  await button(page, 'Resume daily race').waitFor();
  const starts = await events(page, 'game_start');
  assert.deepEqual(starts.map(e => [e.kind, e.daily, !!e.resumed]), [
    ['tower', true, false], ['tower', true, true],
    ['race', true, false], ['race', true, true],
  ]);
  assert.equal((await read(page)).games, 0);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    await Promise.all([city(browser, 320, 5), city(browser, 390, 1)]);
    console.log('City reload, zero-life resume, power, draft and single refund passed.');
    await dailyStarts(browser);
    console.log('Daily tower and race starts distinguished from resumes.');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

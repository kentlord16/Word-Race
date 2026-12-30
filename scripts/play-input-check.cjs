// Run with Playwright against a local Vite server. The controlled clock lets
// us hold a finger through a transition, then play the last millisecond.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Use the local Vite dev server');

const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')));
const guess = async (page, word) => {
  await page.keyboard.type(word);
  await page.keyboard.press('Enter');
};
const draft = (page, text) => page.getByLabel('Typing: ' + (text.toUpperCase() || 'empty'), { exact: true }).waitFor();

async function fresh(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    isMobile: true, hasTouch: true, reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(10000);
  await page.clock.install({ time: new Date('2026-12-20T12:00:00') });
  await page.addInitScript(() => {
    if (localStorage.getItem('word-race')) return;
    localStorage.setItem('word-tower-arm:first_game', 'city');
    localStorage.setItem('word-race', JSON.stringify({ sound: false, coins: 200 }));
  });
  await page.goto(url.href);
  await page.locator('.first-invite').waitFor();
  return page;
}

async function freeze(page) {
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
}

async function tower(browser, width) {
  const page = await fresh(browser, width);
  await button(page, 'Play level 1').tap();
  await page.locator('.board').waitFor();
  await freeze(page);
  const words = await page.evaluate(async () => {
    const { wordsForSeed } = await import('/src/game.ts');
    const { levelFor } = await import('/src/campaign.ts');
    return levelFor(1).lengths.map(length => wordsForSeed('lvl1', length)[0]);
  });

  // One free example is just typing help. It can be changed or erased without
  // spending a turn, even when it happens to be the answer.
  await button(page, 'Try CAT without submitting').tap();
  await draft(page, 'cat');
  // Tapping a typo replaces just that tile. Arrows provide the same shortcut.
  await button(page, 'Replace A at position 2').tap();
  await page.locator('[data-k=o]').tap();
  await draft(page, 'cot');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('a');
  await draft(page, 'cat');
  await button(page, 'Replace T at position 3').tap();
  await button(page, 'Replace T at position 3').tap();
  assert.equal(await page.locator('.tile.editing').count(), 0);
  assert.equal((await read(page)).cityHeld.guesses.length, 0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await draft(page, '');

  // A tap just outside the painted Q key still belongs to Q.
  const q = await page.locator('[data-k=q]').boundingBox();
  await page.touchscreen.tap(q.x + q.width + 1, q.y + q.height / 2);
  await draft(page, 'q');
  await page.keyboard.press('Backspace');
  const wrong = words[0] === 'cat' ? 'dog' : 'cat';
  await guess(page, wrong);
  const reuse = page.locator('.reuse-guess');
  await reuse.tap({ position: { x: 6, y: 6 } });
  await page.keyboard.type('z');
  await draft(page, 'z' + wrong.slice(1));
  assert.equal(await reuse.count(), 0);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await page.keyboard.press('ArrowUp');
  await draft(page, wrong);
  await page.keyboard.press('Enter');
  assert.equal((await read(page)).cityHeld.guesses.length, 1);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await guess(page, words[0]);
  const next = page.locator('.advance-board');
  assert.match(await next.innerText(), /4 letters/i);
  assert.match(await next.innerText(), /Gem 1\/3/i);
  await next.tap();
  await draft(page, '');
  await guess(page, words[1]);
  await page.keyboard.press('Enter');
  await draft(page, '');
  await page.keyboard.type(words[2].slice(0, 2));
  await page.clock.fastForward(1100);
  await draft(page, words[2].slice(0, 2));
  assert.equal((await read(page)).cityHeld.draft, words[2].slice(0, 2));

  // Interrupted on the top floor. No bonus word, second refund or payout.
  await guess(page, words[2].slice(2));
  await page.locator('.row.won').waitFor();
  assert.equal(await next.count(), 0);
  await page.keyboard.type('z');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('word-race')).cityHeld?.boards.length === 3);
  await page.reload();
  await button(page, 'Resume level 1').tap();
  await page.locator('main.done').waitFor();
  const saved = await read(page);
  assert.equal(saved.games, 1);
  assert.equal(saved.city.lives, 5);
  assert.equal(saved.rally.gems.length, 3);
  await page.locator('.daily-gems.banked').waitFor();
  assert.equal(saved.cityHeld, null);
  await page.close();
}

async function race(browser, width) {
  const page = await fresh(browser, width);
  await button(page, 'Race').tap();
  await button(page, 'Start daily race').tap();
  await page.locator('.race-course').waitFor();
  await page.locator('.countdown').waitFor({ state: 'hidden' });
  await freeze(page);
  const day = (await read(page)).lastSeen;
  const words = await page.evaluate(async day =>
    (await import('/src/game.ts')).wordsForSeed('day' + day).slice(0, 3), day);

  // Release after the board has changed. Never skip a word or spend a power.
  await guess(page, words[0]);
  const next = page.locator('.advance-board');
  const box = await next.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.fastForward(800);
  await draft(page, '');
  await page.mouse.up();
  await draft(page, '');
  await guess(page, words[1]);
  await page.keyboard.type(words[2].slice(0, 2));
  await page.clock.fastForward(900);
  await draft(page, words[2].slice(0, 2));
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('word-race')).dailyRaceHeld?.draft?.length === 2);
  const { dailyRaceHeld: held } = await read(page);
  assert.equal(held.boards.length, 2);
  assert.deepEqual(held.powers, []);
  await page.clock.fastForward(30000);
  await page.keyboard.press('Escape');
  await page.clock.fastForward(180000 - held.elapsedMs - 1);
  await guess(page, words[2].slice(2));
  await next.waitFor();
  await page.clock.fastForward(1);
  await page.keyboard.type('x');
  await page.locator('main.done').waitFor();
  const { dailyRace: { result } } = await read(page);
  assert.deepEqual(result.boards.map(b => b.word), words);
  assert.equal(result.boards[2].at, 179999);
  assert.equal(result.elapsedMs, 180000);
  assert.equal(result.unfinished, undefined);
  await page.close();
}

async function fall(browser, width, giveUp) {
  const page = await fresh(browser, width);
  await button(page, 'Play level 1').tap();
  await page.locator('.board').waitFor();
  await freeze(page);
  if (giveUp) {
    await button(page, 'Pause').tap();
    await button(page, 'End climb & see results').tap();
    await button(page, 'Give up').tap();
  } else {
    const answer = await page.evaluate(async () => (await import('/src/game.ts')).wordsForSeed('lvl1', 3)[0]);
    for (const word of ['cat', 'dog', 'win', 'run', 'sun', 'fox', 'hat'].filter(w => w !== answer).slice(0, 6)) {
      await guess(page, word);
    }
  }
  if (!giveUp && width !== 320) {
    // During a real collapse the decision is neither visible nor tappable.
    assert.equal(await page.locator('.continue-offer').count(), 0);
    await page.clock.runFor(1600);
  }
  await page.locator('.reveal.fell').waitFor();
  assert.equal(await page.locator('.advance-board').count(), 0);
  await page.reload();
  await button(page, 'Resume level 1').tap();
  if (!giveUp) {
    await page.locator('.continue-offer').waitFor();
    await page.keyboard.type('xyz');
    assert.equal(await page.locator('[aria-label^="Typing:"]').count(), 0);
    await page.keyboard.press('Enter');
    // A stray GO after the last guess must never finish or buy a continue.
    assert.equal(await page.locator('.continue-offer').count(), 1);
    await button(page, 'See results').tap();
  }
  await page.locator('main.done').waitFor();
  const saved = await read(page);
  assert.equal(saved.games, 1);
  assert.equal(saved.city.lives, 4);
  assert.equal(saved.cityHeld, null);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    for (const width of [320, 390]) {
      await tower(browser, width);
      await race(browser, width);
      await fall(browser, width, false);
      if (width === 390) await fall(browser, width, true);
      console.log(width, 'touch seams, fast advance, interrupted win, fall and race cutoff passed.');
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

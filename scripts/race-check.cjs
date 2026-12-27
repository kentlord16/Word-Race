// With Playwright installed, run against a local Vite dev server on port 5199.
// Set VITE_COMPETITION=true for both Vite and this script to include the two-player
// leaderboard and matchmaking tests (Node 24). No public scores or clipboard writes.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || 'http://localhost:5199/');
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Use the local Vite dev server');
const now = Date.UTC(2026, 11, 20, 12);
const read = page => page.evaluate(() => JSON.parse(localStorage.getItem('word-race')));
const button = (scope, name) => scope.getByRole('button', { name });

async function player(browser, width, worker) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 }, timezoneId: 'UTC',
    hasTouch: true, isMobile: true, reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(8000);
  await page.clock.install({ time: new Date(now) });
  await page.addInitScript(() => {
    if (!localStorage.getItem('word-race')) {
      localStorage.setItem('word-race', JSON.stringify({ sound: false }));
      localStorage.setItem('word-tower-arm:first_game', 'daily');
    }
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied = text; } } });
  });
  const posts = [];
  await page.route('**/api/races', async route => {
    const req = route.request();
    posts.push(req.postDataJSON());
    if (!worker) return route.abort();
    const res = await worker(new Request(req.url(), { method: req.method(), body: req.postData(), headers: req.headers() }));
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: await res.text() });
  });
  return { page, posts };
}

async function solve(page, kind, seed, count) {
  const boards = [];
  for (let i = 1; i <= count; i++) {
    await page.locator('.board-info').filter({ hasText: (kind === 'race' ? 'Word ' : 'Floor ') + i }).waitFor();
    const word = await page.evaluate(async args => (await import('/src/game.ts')).nextWord(...args), [kind, seed, boards]);
    if (kind === 'race') await page.clock.fastForward(15000 * i);
    await page.keyboard.type(word);
    await page.keyboard.press('Enter');
    await page.locator('.row.won').waitFor();
    await page.clock.fastForward(2200);
    boards.push({ word, solved: true, guesses: 1 });
  }
}

async function race(page, seed, count) {
  await page.locator('.race-course').waitFor();
  await page.locator('.countdown').waitFor({ state: 'hidden' });
  await solve(page, 'race', seed, count);
  await page.clock.fastForward(180000);
  await page.locator('main.done .race-finish').waitFor();
  const replay = page.getByRole('slider', { name: /Race replay/i });
  await replay.press('Home');
  assert.match(await replay.getAttribute('aria-valuetext'), /0:00.*You, 0 words/);
  await replay.press('End');
  assert.match(await replay.getAttribute('aria-valuetext'), new RegExp('3:00.*You, ' + count + ' word'));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function share(page, open, name) {
  const { stats } = await read(page);
  await open.tap();
  const sheet = page.getByRole('dialog', { name: /Share your/ });
  if (name) await sheet.getByLabel('Nickname').fill(name);
  const image = sheet.locator('.share-preview');
  await image.waitFor();
  assert.deepEqual(await image.evaluate(async el => {
    await el.decode();
    return [el.naturalWidth, el.naturalHeight];
  }), [1080, 1350]);
  await button(sheet, /Copy (challenge )?link/i).tap();
  const link = await page.evaluate(() => window.copied);
  assert.equal(new URL(link).origin, url.origin);
  await button(sheet, 'Copy score').tap();
  const score = await page.evaluate(() => window.copied);
  assert.ok(score.endsWith(link) && score.length > link.length);
  await button(sheet, 'Close sharing').tap();
  assert.equal((await read(page)).stats.shares, stats.shares + 1);
  const challenge = await page.evaluate(async hash => (await import('/src/game.ts')).decodeChallenge(hash), new URL(link).hash);
  return { link, score, challenge };
}

async function dailyRace(browser, worker) {
  const first = await player(browser, 390, worker);
  const second = await player(browser, 320, worker);
  const a = first.page, b = second.page;
  await a.goto(url.href);
  await button(a, /^Race$/).tap();
  await button(a, 'Start daily race').tap();
  const day = (await read(a)).lastSeen;
  await race(a, 'day' + day, 2);
  const { dailyRace } = await read(a);
  assert.equal(dailyRace.solved, 2);
  assert.equal(dailyRace.day, day);
  assert.equal((await read(a)).dailyRaceHeld, null);
  const { link, score, challenge } = await share(a, button(a, 'Share my race'), 'Sam');
  assert.equal(challenge.name, 'Sam');
  assert.equal(challenge.daily, day);
  assert.deepEqual(challenge.splits, dailyRace.result.boards.map(b => b.at));
  assert.match(score, /words\/min/);
  assert.equal(first.posts.length, 0);
  assert.equal(await a.evaluate(() => localStorage.getItem('word-race-competition')), null);
  if (worker) {
    await button(a, 'Post & compare').tap();
    await a.getByText('First score posted').waitFor();
    assert.deepEqual(first.posts[0].run.splits, challenge.splits);
  }

  // The daily can be shared again hours later with the same words and timing.
  await a.reload();
  const again = await share(a, button(a, /Share today.s race/i));
  assert.equal(again.link, link);
  await b.goto(link);
  await button(b, 'Accept the challenge').tap();
  await b.locator('.race-course').filter({ hasText: 'Sam' }).waitFor();
  await race(b, challenge.seed, 1);
  const done = await read(b);
  assert.equal(done.games, 1);
  assert.equal(done.dailyRace.result.boards[0].word, dailyRace.result.boards[0].word);
  assert.equal(second.posts.length, 0);
  // Accepting the link placed Sam on this device's separate friends board.
  await b.locator('.friend-toggle').tap();
  const board = b.getByRole('dialog', { name: 'Today’s friends' });
  await board.getByText('Sam', { exact: true }).waitFor();
  assert.equal(await board.locator('li').count(), 2);
  const secondLink = new URL(link);
  const args = new URLSearchParams(secondLink.hash.slice(1));
  args.set('n', 'Dee');
  secondLink.hash = args.toString();
  for (const value of [secondLink.href, link]) {
    await board.getByLabel('Friend’s daily link').fill(value);
    await button(board, /^Add$/).tap();
  }
  assert.equal(await board.locator('li').count(), 3);
  assert.equal(await board.locator('li.mine strong').textContent(), '#3');
  await button(board, 'Compare race with Dee').tap();
  const slider = board.getByRole('slider');
  await slider.press('Home');
  assert.match(await slider.getAttribute('aria-valuetext'), /Dee, 0 words/);
  await slider.press('End');
  assert.match(await slider.getAttribute('aria-valuetext'), /Dee, 2 words/);
  await button(board, 'Share this race').tap();
  assert.doesNotMatch(await b.locator('.share-preview').getAttribute('alt'), /Dee/);
  await b.locator('.share-preview').waitFor();
  await button(b, 'Close sharing').tap();
  assert.equal(second.posts.length, 0);
  if (worker) {
    await button(b, 'Post & compare').tap();
    await b.getByText('#2 of 2 posted scores').waitFor();
    assert.deepEqual(second.posts[0].run.splits, [done.dailyRace.result.boards[0].at]);
  }

  // Reopening a finished daily is a comparison. No second attempt or payout.
  await b.reload();
  await b.goto(link);
  await b.locator('.challenge .race-finish').filter({ hasText: 'Sam' }).waitFor();
  assert.equal(await button(b, 'Accept the challenge').count(), 0);
  await b.keyboard.press('Enter');
  await b.locator('main.home .race-hub').waitFor();
  await b.locator('.friend-toggle').filter({ hasText: '#3 of 3' }).waitFor();
  assert.equal((await read(b)).games, done.games);
  assert.equal((await read(b)).coins, done.coins);
  if (worker) await match(first, second);
  await a.close();
  await b.close();
}

async function match(first, second) {
  const a = first.page, b = second.page;
  await button(a, /Post & compare|Refresh standings/).tap();
  await a.getByText('#1 of 2 posted scores').waitFor();
  await a.locator('.race-finish').filter({ hasText: 'Top rival' }).waitFor();
  // Use a known Quick race seed, then leave rewards to their normal randomness.
  await a.evaluate(() => { window.random = Math.random; Math.random = () => 0.123456; });
  await button(a, 'Start 3-min race').tap();
  await a.evaluate(() => { Math.random = window.random; });
  await race(a, '4fzyo8', 1);
  await a.reload();
  const sprint = (await read(a)).lastSprint;
  assert.equal(sprint.seed, '4fzyo8');
  assert.equal(first.posts.length, 2);
  await button(a, /Post my sprint/).tap();
  await a.getByText(/No other runs yet/).waitFor();
  const rivals = (await read(b)).rivals;
  await button(b, 'Find opponent').tap();
  await button(b, /Race rival/).tap();
  assert.equal(second.posts[1].run, undefined);
  await race(b, sprint.seed, 2);
  const after = await read(b);
  assert.equal(after.lastSprint.boards[0].word, sprint.boards[0].word);
  assert.deepEqual(after.rivals, rivals);
  assert.equal(second.posts.length, 2);
}

async function dailyTower(browser) {
  const { page } = await player(browser, 320);
  await page.goto(url.href);
  await button(page, /Climb today.s tower/).tap();
  const day = (await read(page)).lastSeen;
  await solve(page, 'tower', 'tower' + day, 7);
  const result = await share(page, button(page, 'Share my tower'), 'Sam');
  assert.equal(result.challenge.kind, 'tower');
  assert.equal(result.challenge.solved, 7);
  assert.equal(result.challenge.daily, day);
  await page.reload();
  assert.equal((await share(page, button(page, /Share today.s tower/i))).link, result.link);

  // A pasted link also carries the opponent into a saved climb, including after a reload.
  const { page: friend } = await player(browser, 390);
  await friend.goto(url.href);
  await button(friend, 'More ways to play').tap();
  await friend.locator('.invite summary').tap();
  await friend.getByLabel('Challenge link').fill(result.link);
  await friend.getByLabel('Challenge link').press('Enter');
  await button(friend, 'Accept the challenge').tap();
  await solve(friend, 'tower', result.challenge.seed, 1);
  await friend.reload();
  await button(friend, 'Keep climbing').tap();
  await friend.locator('.board-info').filter({ hasText: 'Floor 2 of' }).waitFor();
  const tower = (await read(friend)).dailyTower;
  assert.equal(tower.boards[0].word, (await read(page)).dailyTower.boards[0].word);
  assert.equal(tower.challenge.name, 'Sam');
  assert.equal(await friend.evaluate(() => JSON.parse(localStorage.getItem('word-tower-daily-friends')).tower[0].name), 'Sam');
  await friend.close();
  await page.close();
}

async function resumeRace(browser) {
  const { page, posts } = await player(browser, 320);
  await page.goto(url.href);
  await button(page, /^Race$/).tap();
  await button(page, 'Start daily race').tap();
  await page.locator('.race-course').waitFor();
  await page.locator('.countdown').waitFor({ state: 'hidden' });
  await solve(page, 'race', 'day' + (await read(page)).lastSeen, 1);
  await page.locator('.board-info').filter({ hasText: 'Word 2' }).waitFor();
  await page.keyboard.type('ch');
  await page.reload();
  await button(page, 'Resume daily race').tap();
  await page.getByRole('dialog').waitFor();
  const held = (await read(page)).dailyRaceHeld;
  assert.equal(held.draft, 'ch');
  assert.equal(held.boards.length, 1);
  assert.ok(held.elapsedMs >= 15000 && held.elapsedMs < 45000);
  const seconds = Math.ceil((180000 - held.elapsedMs) / 1000);
  await page.clock.fastForward(60000);
  assert.equal(await page.locator('.clock').innerText(), '2:' + String(seconds % 60).padStart(2, '0'));
  await button(page, /^Resume$/).tap();
  await page.getByLabel('Typing: CH').waitFor();
  await page.getByLabel('1 solved', { exact: true }).waitFor();
  await page.clock.fastForward(8000);
  await button(page, /^Pause$/).tap();
  await button(page, 'Save & leave').tap();
  await button(page, 'Resume daily race').waitFor();
  const after = await read(page);
  assert.ok(after.dailyRaceHeld.elapsedMs >= held.elapsedMs + 8000);
  assert.ok(after.dailyRaceHeld.elapsedMs < held.elapsedMs + 30000);
  assert.equal(after.dailyRace, null);
  assert.equal(after.games, 0);
  assert.equal(posts.length, 0);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  let worker;
  try {
    if (process.env.VITE_COMPETITION === 'true') {
      worker = (await import('../competition/local.mjs')).createLocalWorker({ now: () => now });
    }
    await resumeRace(browser);
    console.log('Interrupted race resumed with its original clock, score and draft.');
    await dailyRace(browser, worker);
    console.log('Daily race, replay, friend challenge and repeat-open protection passed.');
    if (worker) console.log('Opt-in ranks and random opponent matching passed.');
    await dailyTower(browser);
    console.log('Tower sharing, paste and resume passed.');
  } finally {
    await browser.close();
    worker?.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

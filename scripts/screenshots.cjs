// Store screenshots: plays the app in a browser and saves framed, captioned
// shots at App Store (iPhone and iPad) and Google Play sizes into docs/screenshots/.
//
//   npx vite --port 5199 --strictPort   (in another terminal)
//   node scripts/screenshots.cjs [http://localhost:5199/] [ios|android|ipad]
//   ONLY=sky node scripts/screenshots.cjs …   (just the named shots)
//   ONLY=pair node scripts/screenshots.cjs …  (optional daily recap in alternates/)
//
// Uses the Playwright that ships with the browser image; install `playwright`
// as a dev dependency if it isn't found.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const URL = process.argv[2] ?? 'http://localhost:5199/';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');

// Each platform: the phone viewport the app is drawn at, and the final image size.
const PLATFORMS = {
  // 6.9"/6.7" iPhone slot: 1290 × 2796.
  ios: { viewport: { width: 430, height: 932 }, scale: 3, out: { width: 1290, height: 2796 } },
  // Google Play phone: 1080 × 2160 (Play allows at most 2:1).
  android: { viewport: { width: 360, height: 720 }, scale: 3, out: { width: 1080, height: 2160 } },
  // 13" iPad slot: 2064 × 2752 (needed while the iOS app runs on iPad).
  ipad: { viewport: { width: 1032, height: 1376 }, scale: 2, out: { width: 2064, height: 2752 }, tablet: true },
};

const CAPTIONS = {
  pair: ['Share both scores.', 'No spoilers.'],
  duel: ['Pass the phone.', 'Race a friend.'],
  home: ['Can you climb', 'all seven floors?'],
  climb: ['Seven floors.', 'One word at a time.'],
  fall: ['Missed a word?', 'Go one floor higher.'],
  top: ['Reach the top.', 'Challenge a friend.'],
  sky: ['How high', 'can you go?'],
  city: ['500 levels in', 'Tower City'],
  race: ['Race against', 'your best run.'],
  rewards: ['Play both modes.', 'Earn daily prizes.'],
  book: ['Collect every word', 'and what it means'],
};

// A word book for the Profile shot: newest first, so the first three show as new today.
const BOOK_WORDS = [
  ['castle', 'rainbow', 'tower'],
  ['dragon', 'honey', 'journey'],
  ['garden', 'rocket', 'breeze', 'spark', 'brave', 'crisp', 'climb', 'crane', 'brick', 'adventure', 'treasure', 'champion'],
  ['mountain', 'island', 'forest', 'river', 'planet', 'galaxy', 'sunrise', 'victory', 'courage', 'festival', 'melody'],
  ['mystery', 'kingdom', 'cookie', 'puppy', 'tiger', 'panda', 'koala', 'penguin', 'desert', 'jungle', 'comet', 'orbit'],
];
const bookFor = (today) => Object.fromEntries(BOOK_WORDS.flatMap((words, ago) => words.map((w) => [w, today - ago])));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ONLY=sky,city node scripts/screenshots.cjs …  redoes just those shots (the others keep their files).
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (...names) => !ONLY || names.some((n) => ONLY.includes(n));

/** A save that looks like someone who's been playing a couple of weeks. */
function livedIn(today, { spun = true, book = false, returning = false, rally = false } = {}) {
  const history = {};
  for (let d = today - 12; d < today; d++) history[d] = { floors: 7, top: true, powers: d % 3 === 0 ? 1 : 0 };
  if (returning) history[today - 1] = { floors: 3, top: false, powers: 3 };
  const stars = {};
  for (let n = 1; n <= 23; n++) stars[n] = n % 4 === 0 ? 2 : 3;
  return {
    name: 'Sam',
    seenPowerTip: true,
    seenTutorial: true,
    games: 48,
    solved: 260,
    xp: 14200,
    coins: 1840,
    shields: returning ? 0 : 1,
    history,
    lastSpin: spun ? today : today - 1,
    spinStreak: 6,
    lastSeen: today,
    best: { 'race-3': { solved: 9, guesses: 31 }, 'race-5': { solved: 14, guesses: 52 }, climb: { solved: 12, guesses: 41 } },
    badges: { first: today - 12, streak7: today - 5, top: today - 12, combo3: today - 3 },
    city: { stars, lives: 5, nextAt: 0, streak: 3, hotBest: 4, shown: 24 },
    event: { week: Math.floor((today - 1) / 7), points: 186, claimed: [0, 1, 2] },
    kind: 'tower',
    minutes: 3,
    ...(book && { book: bookFor(today) }),
    ...(rally && { rally: { day: today, tower: 2, race: 1, claimed: [], gems: ['box', 'gate'] } }),
  };
}

async function capture(platform) {
  const { viewport, scale } = PLATFORMS[platform];
  const dir = path.join(OUT, platform);
  fs.mkdirSync(dir, { recursive: true });
  const browser = await launch();
  const shots = {};

  /** A fresh phone with a lived-in save; returns the page and helpers. */
  async function phone(saveOpts, { stubRandom = false, first = false, race = false, pair = false } = {}) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
    if (stubRandom) await ctx.addInitScript(() => { window.__random = Math.random; Math.random = () => 0.123456; });
    if (first) await ctx.addInitScript(() => localStorage.setItem('word-tower-arm:first_game', 'daily'));
    const page = await ctx.newPage();
    if (pair) await page.clock.install({ time: new Date('2026-12-20T12:00:00') });
    else if (race) await page.clock.install();
    await page.goto(URL);
    const g = (code, ...a) => page.evaluate(async ([c, a]) => { const g = await import('/src/game.ts'); return new Function('g', 'a', c)(g, a); }, [code, a]);
    const today = await g('return g.dailyNumber()');
    if (!first) {
      const save = livedIn(today, saveOpts);
      if (race) {
        // A seven-word personal best with a recorded solve time for each word.
        save.best['race-3'] = { solved: 7, guesses: 25 };
        save.raceSplits = { 3: [19600, 43900, 76900, 98300, 125200, 151000, 173800] };
      }
      await page.evaluate(async (s) => {
        if (s.rally) {
          const { freshMissions, missionsFor } = await import('/src/missions.ts');
          s.missions = freshMissions(s.rally.day);
          s.missions.progress = missionsFor(s.rally.day).map(({ goal }, i) => i ? Math.floor(goal * 0.65) : goal);
        }
        localStorage.setItem('word-race', JSON.stringify(s));
      }, save);
      await page.reload();
    }
    await sleep(900);
    const type = async (w) => { await page.keyboard.type(w, { delay: 25 }); await page.keyboard.press('Enter'); };
    const shot = async (name) => { shots[name] = await page.screenshot({ type: 'png' }); };
    return { ctx, page, g, today, type, shot };
  }

  // Play both dailies on the sample profile. The graph uses the game's offline
  // pace car and solve times recorded on the board, with no posted scores.
  if (ONLY?.includes('pair')) {
    const { ctx, page, g, today, type, shot } = await phone(undefined, { pair: true });
    const button = name => page.getByRole('button', { name, exact: true });
    async function solve(kind, thinking) {
      const seed = await g('return g.dailySeed(a[0], a[1])', kind, today);
      const boards = [];
      for (const seconds of thinking) {
        const word = await g('return g.nextWord(a[0], a[1], a[2])', kind, seed, boards);
        await page.getByRole('group', { name: `Word ${boards.length + 1}, ${word.length} letters` }).waitFor();
        if (kind === 'race') await type(word === 'crane' ? 'pilot' : 'crane');
        await page.clock.fastForward(seconds * 1000);
        await type(word);
        await page.locator('.row.won').waitFor();
        boards.push({ word, solved: true, guesses: kind === 'race' ? 2 : 1 });
        await page.clock.fastForward(2000);
      }
    }
    await button('Start climbing').click();
    await solve('tower', [6, 10, 14, 22, 24, 30, 35]);
    await page.locator('main.done .tower-view').waitFor();
    await page.reload();
    await button('Race').click();
    // Hold the clock between guesses so the three devices tell the same story.
    await page.clock.pauseAt(new Date('2026-12-20T12:10:00'));
    await button('Start daily race').click();
    for (const light of ['3', '2', '1', 'GO!']) {
      await page.locator('.countdown').getByText(light, { exact: true }).waitFor();
      await page.clock.fastForward(1000);
    }
    await page.locator('.countdown').waitFor({ state: 'hidden' });
    await solve('race', [19, 28, 13, 25, 30, 12, 23]);
    await page.clock.fastForward(180000);
    await page.locator('main.done .race-finish').waitFor();
    await page.clock.resume();
    await page.reload();
    await button('Share both').click();
    const preview = page.locator('.share-both .share-preview');
    await preview.waitFor();
    await preview.evaluate(image => image.decode());
    await preview.click();
    await page.locator('.share-both.enlarged .share-preview').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await sleep(500);
    await shot('pair');
    await ctx.close();
  }

  if (want('duel')) {
    const { ctx, page, shot } = await phone(undefined, { first: true });
    await page.getByRole('button', { name: 'Race', exact: true }).click();
    await page.getByRole('button', { name: /^Pass & play/ }).click();
    await page.getByLabel('First player nickname').fill('Sky');
    await page.getByLabel('Second player nickname').fill('Jay');
    await page.getByRole('heading', { name: 'Pass & play' }).click();
    await page.evaluate(() => document.fonts.ready);
    await sleep(550);
    await shot('duel');
    await ctx.close();
  }

  // Home.
  if (want('home')) {
    const { ctx, page, shot } = await phone(undefined, { first: true });
    await page.getByRole('button', { name: 'Climb today’s tower' }).waitFor();
    await sleep(600);
    await shot('home');
    await ctx.close();
  }

  // The daily tower: mid-climb, then the fall.
  if (want('climb', 'fall')) {
    const { ctx, page, g, today, type, shot } = await phone({ returning: true });
    const seed = await g('return g.dailySeed("tower", a[0])', today);
    await page.getByText('Start climbing').click();
    await sleep(800);
    const boards = [];
    for (let f = 0; f < 4; f++) {
      const w = await g('return g.nextWord("tower", a[0], a[1])', seed, boards);
      await type(w);
      boards.push({ word: w, solved: true, guesses: 1 });
      await sleep(1900);
    }
    const w = await g('return g.nextWord("tower", a[0], a[1])', seed, boards);
    const pool = await g('return g.wordsForSeed(a[0], a[1])', seed, w.length);
    // Near misses look best: words sharing letters with the answer.
    const score = (x) => [...x].filter((c, i) => w.includes(c) + (w[i] === c)).length;
    const wrong = pool.filter((x) => x !== w).sort((a, b) => score(b) - score(a)).slice(0, 6);
    for (let i = 0; i < 3; i++) { await type(wrong[i]); await sleep(1200); }
    await page.keyboard.type(w.slice(0, 2), { delay: 40 });
    await sleep(300);
    await shot('climb');
    for (let i = 0; i < 2; i++) await page.keyboard.press('Backspace');
    for (let i = 3; i < 6; i++) { await type(wrong[i]); await sleep(i < 5 ? 1200 : 0); }
    // Capture the settled tower, never the transition between the fall and its reveal.
    await page.locator('main.done .floor-meaning.on').waitFor();
    await page.getByRole('button', { name: 'Clear floor 5' }).waitFor();
    await sleep(3200);
    await shot('fall');
    await ctx.close();
  }

  // An anytime tower climbed to the top.
  if (want('top')) {
    const { ctx, page, g, type, shot } = await phone(undefined, { stubRandom: true });
    const seed = await g('return g.newSeed()');
    await page.getByText('Start an anytime tower').click();
    await page.evaluate(() => { Math.random = window.__random; });
    await sleep(800);
    const boards = [];
    for (let f = 0; f < 7; f++) {
      const w = await g('return g.nextWord("tower", a[0], a[1])', seed, boards);
      await type(w);
      boards.push({ word: w, solved: true, guesses: 1 });
      await sleep(f === 6 ? 3400 : 1900);
    }
    await sleep(800);
    await page.locator('main.done .tower-view').waitFor();
    await shot('top');
    await ctx.close();
  }

  // Sky Climb: a record height, with the tower it built.
  if (want('sky')) {
    const { ctx, page, g, type, shot } = await phone(undefined, { stubRandom: true });
    const seed = await g('return g.newSeed()');
    await page.locator('.daily.climb').click();
    await page.evaluate(() => { Math.random = window.__random; });
    await sleep(900);
    const boards = [];
    for (let f = 0; f < 17; f++) {
      const w = await g('return g.nextWord("tower", a[0], a[1], g.CLIMB_LENGTHS)', seed, boards);
      // A real climb: most floors take a guess or two first.
      const tries = f % 4 === 0 ? 0 : f % 4 === 3 ? 2 : 1;
      const pool = tries ? await g('return g.wordsForSeed(a[0], a[1])', seed, w.length) : [];
      for (const x of pool.filter((x) => x !== w).slice(0, tries)) { await type(x); await sleep(1100); }
      await type(w);
      boards.push({ word: w, solved: true, guesses: tries + 1 });
      await sleep(2300);
    }
    // Then a fall: the record stands at 17.
    const w = await g('return g.nextWord("tower", a[0], a[1], g.CLIMB_LENGTHS)', seed, boards);
    const pool = await g('return g.wordsForSeed(a[0], a[1])', seed, w.length);
    const rows = await page.locator('.board .row').count();
    for (const x of pool.filter((x) => x !== w).slice(0, rows)) { await type(x); await sleep(500); }
    await sleep(2600);
    await page.locator('.reveal').click();
    await sleep(3200);
    await shot('sky');
    await ctx.close();
  }

  // Tower City.
  if (want('city')) {
    const { ctx, page, shot } = await phone();
    await page.locator('.tabbar').getByText('City').click();
    await sleep(1200);
    await shot('city');
    await ctx.close();
  }

  // The fourth word of a quick race, just ahead of a replay of the player's best.
  if (want('race')) {
    const { ctx, page, g, type, shot } = await phone(undefined, { stubRandom: true, race: true });
    const seed = await g('return g.newSeed()');
    await page.getByRole('group', { name: 'Game' }).getByRole('button', { name: 'Race' }).click();
    await page.getByRole('button', { name: 'Start 3-min race' }).click();
    await page.evaluate(() => { Math.random = window.__random; });
    await page.locator('.race-course .rival-lane:not(.fixed)').waitFor();
    await page.locator('.countdown').waitFor({ state: 'hidden' });
    const boards = [];
    for (let i = 0; i < 3; i++) {
      const w = await g('return g.nextWord("race", a[0], a[1])', seed, boards);
      // Advance thinking time between keyboard guesses without waiting a full minute.
      await type('crane');
      await page.clock.fastForward(13400);
      await type(w);
      boards.push({ word: w, solved: true, guesses: 2 });
      await page.locator(`.board[aria-label="Word ${i + 2}, 5 letters"]`).waitFor();
    }
    const answer = await g('return g.nextWord("race", a[0], a[1])', seed, boards);
    if (answer !== 'tower') throw new Error('Update the screenshot guesses for the new race word list');
    for (const x of ['trace', 'tries', 'toner']) {
      await type(x);
      await page.clock.fastForward(2700);
      await sleep(900);
    }
    await page.keyboard.type('tow', { delay: 40 });
    await page.locator('.race-names').getByText('Your best').waitFor();
    await sleep(450);
    await shot('race');
    await ctx.close();
  }

  // The daily rally and missions, with the full set of stamps ready to claim.
  if (want('rewards')) {
    const { ctx, page, shot } = await phone({ spun: false, rally: true });
    await page.locator('.tabbar').getByText('Rewards').click();
    await page.getByRole('button', { name: 'Claim 65 daily rally coins' }).waitFor();
    await sleep(1300);
    await shot('rewards');
    await ctx.close();
  }

  // The word book, open on Profile.
  if (want('book')) {
    const { ctx, page, shot } = await phone({ book: true });
    await page.locator('.tabbar').getByText('Profile').click();
    await sleep(900);
    await page.locator('.word-book-card').click();
    await sleep(1600);
    await shot('book');
    await ctx.close();
  }

  await browser.close();
  return shots;
}

// Rendered icons that float around each phone, breaking out of the frame: [name, left %, top %, size % of width, tilt].
const PROPS = {
  pair: [['envelope', -6, 24, 21, -14], ['flag-checkered', 85, 67, 20, 12]],
  duel: [['flag-checkered', 81, 23, 22, 12], ['bolt', -7, 61, 24, -15]],
  home: [['coin', -6, 15, 24, -14], ['flame', 84, 42, 20, 10], ['star', -4, 66, 17, -12]],
  climb: [['bulb', -8, 39, 21, -12], ['star', 87, 24, 19, 14], ['plus', 84, 61, 19, 8]],
  fall: [['heart', -7, 29, 21, -10], ['flag', 84, 55, 20, 12]],
  top: [['trophy', -6, 28, 28, -10], ['crown', 84, 44, 21, 12], ['buddy-cheer', -7, 74, 29, -4]],
  sky: [['balloon', -6, 24, 25, -10], ['skyclimb', 77, 46, 27, 8], ['chest-star', -7, 74, 26, -6]],
  city: [['star', 79, 26, 23, 12], ['chest-star', -7, 58, 28, -8], ['heart', 80, 80, 21, 10]],
  race: [['bolt', -6, 28, 21, -12], ['stopwatch', 84, 48, 20, 10], ['racer', -4, 60, 26, -12]],
  rewards: [['coins-pile', 82, 31, 23, 10], ['chest-star', -7, 62, 23, -10], ['star', 82, 80, 19, 12]],
  book: [['books', 77, 12, 24, 10], ['bulb', -6, 50, 24, -12], ['grad-cap', 79, 74, 24, 10]],
};

const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
const ART_DIR = path.join(__dirname, '..', 'src', 'art');
const FONT_URL = dataUrl(require.resolve('@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2'), 'font/woff2');

/** Put each shot in a phone frame under a big caption, at the store's size. */
async function frame(platform, shots) {
  const { out, tablet } = PLATFORMS[platform];
  // Caption size and device frame for each slot (sizes in CSS px of a half-size page).
  const look = tablet
    ? { font: 66, width: '72%', radius: 40, inner: 30, pad: 14 }
    : { font: platform === 'ios' ? 44 : 38, width: '78%', radius: 44, inner: 34, pad: 10 };
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: out.width / 2, height: out.height / 2 }, deviceScaleFactor: 2 });
  // Google Play takes 8 phone shots; the App Store takes 10.
  const order = ['home', 'climb', 'fall', 'top', 'sky', 'city', 'race', 'rewards', 'book'].filter((n) => !(platform === 'android' && n === 'rewards'));
  // Android's eight main images already include Book. Keep Rewards as an optional swap.
  if (platform === 'android' && shots.rewards) order.push('rewards');
  if (shots.duel) order.push('duel');
  if (shots.pair) order.push('pair');
  for (const [i, name] of order.entries()) {
    if (!shots[name]) continue;
    const src = `data:image/png;base64,${shots[name].toString('base64')}`;
    const [a, b] = CAPTIONS[name];
    const world = ['race', 'duel'].includes(name) ? 'circuit' : 'sky';
    const backdrop = dataUrl(path.join(ART_DIR, world + '.webp'), 'image/webp');
    const props = (PROPS[name] || [])
      .map(([art, x, y, size, tilt]) => `<img class="prop" src="${dataUrl(path.join(ART_DIR, `${art}.webp`), 'image/webp')}" style="left:${x}%;top:${y}%;width:${size}%;transform:rotate(${tilt}deg)">`)
      .join('');
    await page.setContent(`<!doctype html><html><head><style>
      @font-face{font-family:Fredoka;src:url(${FONT_URL}) format('woff2');font-weight:300 700}
      html,body{margin:0;height:100%}
      body{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4%;padding-top:7%;box-sizing:border-box;
        background:linear-gradient(#2513759c,#5c2bc475 58%,#270c6dad),url(${backdrop}) center / 100% 100%,#371589;font-family:Fredoka,system-ui,sans-serif;color:#fff;overflow:hidden}
      body::before{content:'';position:absolute;inset:-50%;z-index:0;
        background:repeating-conic-gradient(from 0deg at 50% 38%,rgba(255,255,255,.05) 0deg 11.25deg,transparent 11.25deg 22.5deg);
        -webkit-mask:radial-gradient(closest-side at 50% 38%,#000 30%,transparent 90%);mask:radial-gradient(closest-side at 50% 38%,#000 30%,transparent 90%)}
      h1,.phone{position:relative;z-index:1}
      h1{margin:0;font-size:${look.font}px;line-height:1.08;text-align:center;font-weight:700;letter-spacing:-0.5px;text-shadow:0 .063em 0 #1c075ea6,0 .08em .3em #18094958}
      h1 span{color:#ffd84d}
      .phone{width:${look.width};border-radius:${look.radius}px;padding:${look.pad}px;background:#1b0d4a;box-shadow:0 30px 60px rgba(0,0,0,.35),inset 0 0 0 2px rgba(255,255,255,.12)}
      .phone img{display:block;width:100%;border-radius:${look.inner}px}
      .prop{position:absolute;z-index:2;filter:drop-shadow(0 10px 12px rgba(20,5,70,.45))}
    </style></head><body><h1>${a}<br><span>${b}</span></h1><div class="phone"><img src="${src}"></div>${props}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle').catch(() => {});
    await sleep(300);
    const alternate = name === 'pair' || (platform === 'android' && ['rewards', 'duel'].includes(name));
    const file = alternate
      ? path.join(OUT, platform, 'alternates', `${platform === 'android' ? 8 : 10}-${name}.jpg`)
      : path.join(OUT, platform, `${i + 1}-${name}.jpg`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    console.log('wrote', path.relative(process.cwd(), file));
  }
  await browser.close();
}

(async () => {
  for (const platform of process.argv[3] ? [process.argv[3]] : Object.keys(PLATFORMS)) {
    const shots = await capture(platform);
    await frame(platform, shots);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

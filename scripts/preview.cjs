// App preview video: plays a daily tower from the home screen to the top and
// records it at the App Store's 886 × 1920 (also fine to upload to YouTube for
// Google Play's promo video).
//
//   npx vite --port 5199 --strictPort   (in another terminal)
//   node scripts/preview.cjs [http://localhost:5199/]
//
// Needs ffmpeg on the PATH. Writes docs/preview/word-tower-preview.mp4.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const URL = process.argv[2] ?? 'http://localhost:5199/';
const OUT = path.join(__dirname, '..', 'docs', 'preview');
const VIEW = { width: 390, height: 845 };
// Frames are captured at the App Store preview width.
const SCALE = 886 / VIEW.width;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A save that looks like someone who's been playing a couple of weeks. */
function livedIn(today) {
  const history = {};
  for (let d = today - 12; d < today; d++) history[d] = { floors: 7, top: true, powers: d % 3 === 0 ? 1 : 0 };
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
    shields: 1,
    history,
    lastSpin: today,
    spinStreak: 6,
    lastSeen: today,
    badges: { first: today - 12, streak7: today - 5, top: today - 12, combo3: today - 3 },
    city: { stars, lives: 5, nextAt: 0, streak: 3, hotBest: 4, shown: 24 },
    event: { week: Math.floor((today - 1) / 7), points: 186, claimed: [0, 1, 2] },
    kind: 'tower',
    minutes: 3,
  };
}

(async () => {
  // The window itself runs at the preview's pixel density: the screencast sends frames at the
  // window's real resolution, whereas an emulated density would come out at 390 px wide.
  const browser = await chromium.launch({ args: [`--force-device-scale-factor=${SCALE}`, `--window-size=${VIEW.width},${VIEW.height}`] });
  const ctx = await browser.newContext({ viewport: null });
  const page = await ctx.newPage();
  await page.goto(URL);
  const g = (code, ...a) => page.evaluate(async ([c, a]) => { const g = await import('/src/game.ts'); return new Function('g', 'a', c)(g, a); }, [code, a]);
  const today = await g('return g.dailyNumber()');
  await page.evaluate((s) => localStorage.setItem('word-race', JSON.stringify(s)), livedIn(today));
  // Load every word list before recording, so nothing stalls mid-climb.
  await page.evaluate(async () => { for (const n of [3, 4, 5, 6, 7, 8, 9]) await import(`/src/words/allowed/${n}.ts`).catch(() => {}); });
  await page.reload();
  await sleep(1500);

  // Record with the DevTools screencast: every frame the page paints, with its time.
  const frames = [];
  const cdp = await ctx.newCDPSession(page);
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    frames.push({ data, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });

  /** Tap the on-screen keys, like a player would. */
  const tap = async (word, gap = 85) => {
    for (const c of word) {
      await page.locator(`.key[data-k="${c}"]`).click({ delay: 20 });
      await sleep(gap);
    }
    await page.locator('.key.enter').click({ delay: 20 });
  };

  await sleep(1300);
  await page.getByText('Start climbing').click({ delay: 60 });
  await sleep(1000);

  const seed = await g('return g.dailySeed("tower", a[0])', today);
  const boards = [];
  // The floor that takes a near miss first: enough to show the colours, and under 30 seconds in all.
  const missFirst = new Set([5]);
  for (let f = 0; f < 7; f++) {
    const w = await g('return g.nextWord("tower", a[0], a[1])', seed, boards);
    let guesses = 1;
    if (missFirst.has(f)) {
      const pool = await g('return g.wordsForSeed(a[0], a[1])', seed, w.length);
      const score = (x) => [...x].filter((c, i) => w.includes(c) + (w[i] === c)).length;
      const wrong = pool.filter((x) => x !== w).sort((a, b) => score(b) - score(a))[0];
      await tap(wrong, 45);
      await sleep(1250);
      guesses = 2;
    }
    await tap(w, 45);
    boards.push({ word: w, solved: true, guesses });
    await sleep(f === 6 ? 800 : 1150);
    // A lucky chest pops on first-guess solves; it clears itself, but a tap hurries it along.
    if (f < 6 && (await page.locator('.chest-pop').count())) {
      await sleep(250);
      await page.mouse.click(VIEW.width / 2, VIEW.height * 0.55);
      await sleep(300);
    }
  }
  // The results: the finished tower and the confetti, then a glance at the rewards.
  await sleep(3300);
  await page.mouse.wheel(0, 260);
  await sleep(1300);
  const floors = await page.locator('.done').count() ? await page.evaluate(() => document.querySelector('.done')?.textContent?.match(/(\d)\s*\/\s*7/)?.[1]) : null;
  console.log('reached the results:', !!floors, 'floors:', floors);

  await cdp.send('Page.stopScreencast');
  await browser.close();

  // Hold each frame until the next one, then resample to a steady 30 fps.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'preview-'));
  const list = [];
  frames.forEach((f, i) => {
    const file = path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    const next = frames[i + 1]?.t ?? f.t + 1 / 30;
    list.push(`file '${file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
  });
  list.push(`file '${path.join(tmp, `f${String(frames.length - 1).padStart(5, '0')}.jpg`)}'`);
  fs.writeFileSync(path.join(tmp, 'list.txt'), list.join('\n'));
  const seconds = frames.at(-1).t - frames[0].t;
  // App Store previews run 15 to 30 seconds: if the take ran long, play it back a touch faster.
  const speed = Math.max(1, seconds / 29.5);
  console.log(`${frames.length} frames over ${seconds.toFixed(1)} s, played at ${speed.toFixed(3)}x`);

  fs.mkdirSync(OUT, { recursive: true });
  const encode = (out, vf) =>
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'),
      // A silent stereo track: App Store previews are expected to carry audio.
      '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
      '-vf', vf, '-r', '30', '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p', '-crf', '21',
      '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out,
    ]);
  // App Store: 886 × 1920 (6.5"–6.9" iPhones), 15–30 s.
  encode(path.join(OUT, 'word-tower-preview.mp4'), `setpts=PTS/${speed.toFixed(4)},fps=30,scale=886:1920:flags=lanczos,setsar=1`);
  // Google Play takes its promo video as a YouTube link: upload this same file there.
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('wrote', fs.readdirSync(OUT).join(', '));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

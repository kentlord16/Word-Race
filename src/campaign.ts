// Tower City: the level map. Hundreds of towers, each a fixed climb with the
// same words for everyone, getting longer and harder as the city grows. Levels
// are worth 1–3 stars, and playing them costs lives that refill over time.
import type { ArtName } from './art';
import { type Board, DAILY_FLOORS, baseGuesses } from './game';

export const LEVEL_COUNT = 500;

export type Twist = 'none' | 'tight' | 'pure' | 'hard';

export interface Level {
  n: number;
  /** Word length of each floor, bottom to top. */
  lengths: number[];
  /** A rule that makes this level different. */
  twist: Twist;
  /** Fewer guesses per word ('tight' levels). */
  guessCap?: number;
  district: number;
  /** The district's last level: the tallest climb, and a big coin prize. */
  boss: boolean;
  /** A short, easy level between harder ones. */
  breather: boolean;
}

export const TWISTS: Record<Twist, { icon: string; art: ArtName | null; name: string; help: string }> = {
  none: { icon: '', art: null, name: '', help: '' },
  tight: { icon: '⏳', art: 'stopwatch', name: 'Tight', help: 'Only 5 guesses a word' },
  pure: { icon: '💪', art: 'gem', name: 'No power-ups', help: 'Power-ups are switched off' },
  hard: { icon: '🧠', art: 'target', name: 'Hard', help: 'Revealed letters must be used' },
};

/**
 * Each district: its banner colors (`sky`), the softer wash behind its stretch of the map (`wash`, picked to sit well
 * on violet), the time of day its levels start at (`dusk`, 0 morning to 1 night) and, for some, its own scenery
 * (`props`) beside the path.
 */
// Each district: its name, its prop art on the map, its landmark (a little 3D diorama for banners and cards),
// and the colors of its sky and the wash behind its stretch of the map.
export const DISTRICTS = [
  { name: 'Sandbox Square', art: 'beachball' as ArtName, landmark: 'sandcastle' as ArtName, icon: '🏖️', sky: ['#5aa9ff', '#8f63ff'], wash: ['#4aa3ff', '#7f5cff'], props: ['beachball', 'pail', 'cloud', 'beachball', 'tree'] as ArtName[], dusk: 0 },
  { name: 'Brick Lane', art: 'bricks' as ArtName, landmark: 'brickhouse' as ArtName, icon: '🧱', sky: ['#ff9a6b', '#a44be0'], wash: ['#ff7a59', '#c04bd6'], dusk: 0.25 },
  { name: 'Garden Gate', art: 'tulip' as ArtName, landmark: 'gardengate' as ArtName, icon: '🌷', sky: ['#3ddc84', '#6a3df0'], wash: ['#22c98a', '#5b6cf0'], props: ['tulip', 'tree', 'leaf', 'tulip', 'pine'] as ArtName[], dusk: 0 },
  { name: 'Glass Heights', art: 'city' as ArtName, landmark: 'glasstowers' as ArtName, icon: '🏙️', sky: ['#7fd4ff', '#4a22c4'], wash: ['#56c8ff', '#4a6cf0'], props: ['city', 'cloud', 'tree', 'city', 'cloud'] as ArtName[], dusk: 0.1 },
  { name: 'Neon Row', art: 'moon' as ArtName, landmark: 'neonsign' as ArtName, icon: '🌃', sky: ['#ff4fd8', '#2a1080'], wash: ['#ff3fc8', '#7a2bd6'], props: ['moon', 'city', 'sparkle', 'lantern', 'city'] as ArtName[], dusk: 0.72 },
  { name: 'Harbor Lights', art: 'anchor' as ArtName, landmark: 'lighthouse' as ArtName, icon: '⚓', sky: ['#3ee0d0', '#1d2d8a'], wash: ['#14c8c0', '#2a4cc8'], props: ['sailboat', 'cloud', 'lantern', 'anchor', 'sailboat'] as ArtName[], dusk: 0.45 },
  { name: 'Sky Gardens', art: 'leaf' as ArtName, landmark: 'floatisland' as ArtName, icon: '🌿', sky: ['#b6ff3b', '#3a8a6a'], wash: ['#2fd67a', '#16a8a0'], props: ['leaf', 'balloon', 'cloud', 'tulip', 'tree'] as ArtName[], dusk: 0 },
  { name: 'Cloud Nine', art: 'cloud' as ArtName, landmark: 'cloudcastle' as ArtName, icon: '☁️', sky: ['#e3e6f0', '#6b7bd6'], wash: ['#d8dcff', '#8fa0ff'], props: ['cloud', 'balloon', 'cloud', 'sparkle', 'cloud'] as ArtName[], dusk: 0.15 },
  { name: 'Starlight Spire', art: 'sparkle' as ArtName, landmark: 'starspire' as ArtName, icon: '✨', sky: ['#1c1060', '#070b2e'], wash: ['#120a50', '#05082a'], props: ['sparkle', 'moon', 'star', 'sparkle', 'cloud'] as ArtName[], dusk: 0.8 },
  { name: 'Golden Summit', art: 'crown' as ArtName, landmark: 'goldpeak' as ArtName, icon: '👑', sky: ['#ffd34d', '#b8860b'], wash: ['#ffb02e', '#ff6a8a'], props: ['crown', 'peak', 'coins-pile', 'sparkle', 'peak'] as ArtName[], dusk: 0.38 },
];
export const LEVELS_PER_DISTRICT = 25;

/** A small integer hash, so level properties don't repeat in a short cycle. */
function mix(n: number, salt: number): number {
  let h = Math.imul(n ^ (salt * 0x9e3779b9), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
export const districtOf = (n: number) => DISTRICTS[Math.floor((n - 1) / LEVELS_PER_DISTRICT) % DISTRICTS.length];

/**
 * Level n. The first 40 levels teach: floors grow from 3 to 6, climbing one
 * letter at a time. After that, levels vary in shape (4–6 floors until level
 * 75, then up to 7), order (up,
 * down or zig-zag) and twists, which come more often district by district. The
 * longest word grows with the city: up to 8 letters until level 75, then 9, and
 * past level 150 every climb reaches 8 or 9. Every fifth level is a breather
 * (3–4 short floors, no twist), and every 25th is a boss: the full climb, no twist.
 */
export function levelFor(n: number): Level {
  const district = Math.floor((n - 1) / LEVELS_PER_DISTRICT);
  const boss = n % LEVELS_PER_DISTRICT === 0;
  const breather = n > 40 && !boss && n % 5 === 3;
  let lengths: number[];
  if (boss) {
    // The first boss stops at 8 letters; the rest are the daily tower's 3 to 9.
    lengths = n === LEVELS_PER_DISTRICT ? [3, 4, 5, 6, 7, 8] : [3, 4, 5, 6, 7, 8, 9];
  } else if (n <= 40) {
    const floors = Math.min(DAILY_FLOORS, 3 + Math.floor((n - 1) / 10));
    const wobble = n <= 10 ? 0 : [0, 1, 0, 0, 1, 0, 1, 0][n % 8];
    const start = Math.min(9 - floors + 1, 3 + wobble);
    lengths = Array.from({ length: floors }, (_, i) => start + i);
  } else if (breather) {
    const floors = 3 + (mix(n, 1) % 2);
    const start = 3 + (mix(n, 2) % 2);
    lengths = Array.from({ length: floors }, (_, i) => start + i);
  } else {
    const minTop = district < 6 ? 7 : 8;
    const maxTop = district < 3 ? 8 : 9;
    const floors = 4 + (mix(n, 1) % (maxTop - 5)); // 4 floors up to (longest word − 2)
    // Never below 3 letters at the bottom.
    const top = Math.min(9, Math.max(floors + 2, minTop + (mix(n, 2) % (maxTop - minTop + 1))));
    const up = Array.from({ length: floors }, (_, i) => top - floors + 1 + i);
    const shape = mix(n, 3) % 4; // 0 and 3: up, 1: down, 2: zig-zag
    lengths =
      shape === 1
        ? [...up].reverse()
        : shape === 2
          ? up.map((_, i) => (i % 2 ? up[up.length - 1 - Math.floor(i / 2)] : up[Math.floor(i / 2)]))
          : up;
  }
  // Twists start at level 10 and come more often further into the city; never on bosses or breathers.
  const every = Math.max(2, 5 - Math.floor(district / 2));
  let twist: Twist = 'none';
  if (n >= 10 && !boss && !breather && n % every === 0) twist = (['tight', 'pure', 'hard'] as const)[Math.floor(n / every) % 3];
  return { n, lengths, twist, guessCap: twist === 'tight' ? 5 : undefined, district, boss, breather };
}

/** Guesses a word on this level gets before power-ups. */
export const levelGuesses = (level: Level, length: number) => Math.min(level.guessCap ?? 99, baseGuesses(length));

/**
 * Stars for a cleared level: 3 for an average of 3.5 guesses a floor or fewer,
 * 2 for 4.5 or fewer, else 1. Using power-ups costs a star (never below 1).
 */
export function starsFor(boards: Board[], powersUsed: number): number {
  const solved = boards.filter((b) => b.solved);
  if (!solved.length) return 0;
  const avg = solved.reduce((n, b) => n + b.guesses, 0) / solved.length;
  const stars = avg <= 3.5 ? 3 : avg <= 4.5 ? 2 : 1;
  // Power-ups cost a star; so does a word forgiven by a continue (ad or coins).
  const penalty = (powersUsed > 0 ? 1 : 0) + (boards.some((b) => b.forgiven) ? 1 : 0);
  return Math.max(1, stars - penalty);
}

/** Extra coins for clearing a district's boss level the first time. */
export const BOSS_BONUS = 100;

/** Coins for clearing a level: a first-clear bonus (more for a boss) plus 10 for each new star. */
export function levelCoins(n: number, stars: number, previousStars: number): number {
  const first = previousStars === 0 ? 20 + (n % LEVELS_PER_DISTRICT === 0 ? BOSS_BONUS : 0) : 0;
  return first + 10 * Math.max(0, stars - previousStars);
}

// --- Lives: playing a level costs one; they refill over time. ---

export const MAX_LIVES = 5;
export const LIFE_REFILL_MS = 20 * 60_000;
export const LIFE_PRICE = 120;
/** What a gifted life pays in coins when your lives are already full. */
export const LIFE_COINS = Math.ceil(LIFE_PRICE / MAX_LIVES);

export interface Lives {
  lives: number;
  /** When the next life arrives (ms), if not full. */
  nextAt: number;
}

/** Lives as of `now`, adding any that refilled since. */
export function livesNow({ lives, nextAt }: Lives, now: number): Lives {
  if (lives >= MAX_LIVES) return { lives, nextAt: 0 };
  let l = lives;
  let at = nextAt || now + LIFE_REFILL_MS;
  while (l < MAX_LIVES && now >= at) {
    l++;
    at += LIFE_REFILL_MS;
  }
  return { lives: l, nextAt: l >= MAX_LIVES ? 0 : at };
}

/** Spend a life (to start a level). Returns null if there are none. */
export function spendLife(state: Lives, now: number): Lives | null {
  const cur = livesNow(state, now);
  if (cur.lives <= 0) return null;
  const lives = cur.lives - 1;
  return { lives, nextAt: cur.nextAt || now + LIFE_REFILL_MS };
}

/** Give a life back (a level was cleared, or one was bought or earned). */
export function addLife(state: Lives, now: number, n = 1): Lives {
  const cur = livesNow(state, now);
  const lives = Math.min(MAX_LIVES, cur.lives + n);
  return { lives, nextAt: lives >= MAX_LIVES ? 0 : cur.nextAt };
}

// --- Unlimited lives: an hour of levels that spend no lives. ---

export const UNLIMITED_PRICE = 300;
export const UNLIMITED_MS = 60 * 60_000;

/** Whether unlimited lives are running at `now`. */
export const unlimitedLives = (city: { unlimitedUntil?: number }, now: number) => (city.unlimitedUntil ?? 0) > now;

/** When unlimited lives end after buying an hour: buying again while they run adds an hour on top. */
export const unlimitedAfterBuy = (until: number | undefined, now: number, ms = UNLIMITED_MS) => Math.max(until ?? 0, now) + ms;

// --- Star chest: every few stars on the map fills a chest. ---

export const STAR_CHEST = 20;

/** All the stars on the map. */
export const starTotal = (stars: Record<number, number>) => Object.values(stars).reduce((a, b) => a + b, 0);

/**
 * The star chest after `opened` chests: stars in the one filling now (up to STAR_CHEST)
 * and how many full ones are waiting. Stars only ever go up, so a chest never empties.
 */
export function starChest(totalStars: number, opened: number) {
  const full = Math.floor(totalStars / STAR_CHEST) - opened;
  return { stars: Math.min(STAR_CHEST, Math.max(0, totalStars - opened * STAR_CHEST)), ready: Math.max(0, full) };
}

/** What the k-th star chest (from 0) holds: coins, and every other chest half an hour of unlimited lives. */
export function starChestPrize(k: number) {
  return { coins: [100, 150, 120, 200][k % 4], unlimitedMin: k % 2 === 1 ? 30 : 0 };
}

// --- Hot streak: levels cleared in a row give the next level a head start. ---

/**
 * Hot streak tiers: levels cleared in a row needed, and how many letters that aren't in
 * the word are swept off the keyboard on every floor of the next level. Failing a level,
 * giving up or leaving one ends the streak. Swept letters aren't a power-up: stars still count.
 */
export const HOT_TIERS = [
  { wins: 1, sweep: 2 },
  { wins: 3, sweep: 3 },
  { wins: 5, sweep: 4 },
] as const;

/** The hot streak tier (0 = none, up to 3) for this many levels cleared in a row. */
export const hotTier = (streak: number) => HOT_TIERS.filter((t) => streak >= t.wins).length;

/** Letters swept on every floor of the next level, for this streak. */
export const headStart = (streak: number) => (hotTier(streak) ? HOT_TIERS[hotTier(streak) - 1].sweep : 0);

// --- Head start: a booster bought on the level sheet. ---

export const HEAD_START_PRICE = 80;
/** Letters a head start sweeps off the keyboard on every floor of the level, on top of any hot streak's. */
export const HEAD_START_SWEEP = 3;

/** Letters swept on every floor of a level: the hot streak's head start, plus a bought one. */
export const sweepFor = (stake: number, boosted: boolean) => headStart(stake) + (boosted ? HEAD_START_SWEEP : 0);

/** Clears still needed to reach the next tier, or 0 at the top tier. */
export function toNextTier(streak: number): number {
  const next = HOT_TIERS[hotTier(streak)];
  return next ? next.wins - streak : 0;
}

/**
 * Starting a level puts the streak at stake: it reads 0 until the level is cleared, so
 * only resuming and clearing this same level can return it.
 */
export const stakeStreak = (streak: number) => ({ streak: 0, stake: streak });

/** After a level: cleared adds one to the streak at stake; anything else loses it. */
export const settleStreak = (stake: number, cleared: boolean) => ({ streak: cleared ? stake + 1 : 0, stake: 0 });

// Coins, combos, lucky chests and the daily spin: the little surprises that
// make "one more game" hard to resist. Everything here is pure and takes its
// randomness as an argument, so it can be tested.
import { type Board, DAILY_FLOORS, TIER_FLOORS, type Result, scoreOf } from './game';

// --- Combo: solve words back to back and the multiplier climbs. ---

const COMBO: [run: number, multiplier: number][] = [
  [8, 4],
  [6, 3],
  [4, 2],
  [2, 1.5],
];

/** Multiplier for a solve that makes a run of `run` solves in a row. */
export const comboFor = (run: number) => COMBO.find(([n]) => run >= n)?.[1] ?? 1;

/** The run length at which the next multiplier kicks in, or null at the top. */
export function nextComboAt(run: number): number | null {
  const next = [...COMBO].reverse().find(([n]) => n > run);
  return next ? next[0] : null;
}

// --- Coins ---

/** Coins for one solved word: one per letter, times the combo, doubled in a frenzy (chests are counted separately). */
export const coinsForBoard = (b: Board) => (b.solved ? Math.round(b.word.length * (b.combo ?? 1) * (b.frenzy ? 2 : 1)) : 0);

/** The last this-many seconds of a timed game pay double coins. */
export const FRENZY_SECONDS = 30;

/** Today's ⭐ bonus floor in the daily tower (never the first): solving it always drops a chest. */
export const bonusFloorFor = (day: number) => 1 + ((day * 5 + 2) % (DAILY_FLOORS - 1));

export interface CoinGain {
  total: number;
  parts: { label: string; coins: number }[];
}

export function coinsForGame(result: Result, wonChallenge: boolean): CoinGain {
  const words = result.boards.reduce((n, b) => n + coinsForBoard(b), 0);
  const chests = result.boards.reduce((n, b) => n + (b.chest ?? 0), 0);
  const top = result.kind === 'tower' && !!result.daily && scoreOf(result).solved >= DAILY_FLOORS;
  const tiers = result.endless ? Math.floor(scoreOf(result).solved / TIER_FLOORS) : 0;
  const parts = [
    { label: result.kind === 'tower' ? 'Floors' : 'Words', coins: words },
    { label: 'Lucky chests', coins: chests },
    { label: tiers === 1 ? 'Sky Climb tier' : 'Sky Climb tiers', coins: tiers * TIER_COINS },
    { label: 'Top of the tower', coins: top ? 50 : 0 },
    { label: 'Flawless', coins: top && result.powers.length === 0 ? 25 : 0 },
    { label: 'Challenge won', coins: wonChallenge ? 30 : 0 },
  ].filter((p) => p.coins > 0);
  return { total: parts.reduce((n, p) => n + p.coins, 0), parts };
}

// --- Streak milestones: the daily tower streak pays out as it grows. ---

export interface StreakPrize {
  days: number;
  coins: number;
  shields: number;
}

const STREAK_PRIZES: [days: number, coins: number, shields: number][] = [
  [3, 50, 0],
  [7, 100, 1],
  [14, 150, 1],
  [30, 300, 1],
  [50, 400, 1],
  [100, 750, 2],
  [365, 2000, 2],
];

/** The prize for a streak that has just reached `days`, if that's a milestone (every 100 days past a year). */
export function streakPrizeFor(days: number): StreakPrize | null {
  const hit = STREAK_PRIZES.find(([d]) => d === days);
  if (hit) return { days, coins: hit[1], shields: hit[2] };
  return days > 365 && days % 100 === 0 ? { days, coins: 750, shields: 2 } : null;
}

/** The next milestone after a streak of `days`, and its prize. */
export function nextStreakPrize(days: number): StreakPrize {
  for (let d = days + 1; ; d++) {
    const prize = streakPrizeFor(d);
    if (prize) return prize;
  }
}

/** Coins for each full tier (7 floors) of a Sky Climb. */
export const TIER_COINS = 25;

/** Coins for each floor a Sky Climb builds above your old best height. */
export const CLIMB_RECORD_COINS = 5;

/** Coins for reaching a new level, and for each new badge. */
export const levelUpCoins = (level: number) => 10 * level;
export const BADGE_COINS = 20;

/** Add level-up and badge rewards to a game's coins. */
export function withExtras(gain: CoinGain, levelsReached: number[], badges: number): CoinGain {
  const parts = [...gain.parts];
  const levels = levelsReached.reduce((n, l) => n + levelUpCoins(l), 0);
  if (levels) parts.push({ label: 'Level up', coins: levels });
  if (badges) parts.push({ label: badges === 1 ? 'New badge' : 'New badges', coins: badges * BADGE_COINS });
  return { total: parts.reduce((n, p) => n + p.coins, 0), parts };
}

/** What another use of a spent power-up costs. */
export const POWER_PRICE = 60;

/** Keep climbing after a fall, paid in coins instead of watching an ad (still once per climb). */
export const CONTINUE_PRICE = 150;

// --- Lucky chests: a solve sometimes drops one. ---

export type Rarity = 'common' | 'rare' | 'epic' | 'jackpot';
export interface Chest {
  rarity: Rarity;
  coins: number;
}

export const CHEST_CHANCE = 0.18;
const CHESTS: { rarity: Rarity; weight: number; min: number; max: number }[] = [
  { rarity: 'common', weight: 68, min: 10, max: 25 },
  { rarity: 'rare', weight: 23, min: 40, max: 70 },
  { rarity: 'epic', weight: 8, min: 100, max: 150 },
  { rarity: 'jackpot', weight: 1, min: 500, max: 500 },
];

/** Roll for a chest after a solve; first-guess solves always drop one. */
export function rollChest(random: () => number, firstGuess = false): Chest | null {
  if (!firstGuess && random() >= CHEST_CHANCE) return null;
  let pick = random() * CHESTS.reduce((n, c) => n + c.weight, 0);
  const tier = CHESTS.find((c) => (pick -= c.weight) < 0) ?? CHESTS[0];
  return { rarity: tier.rarity, coins: Math.round(tier.min + random() * (tier.max - tier.min)) };
}

// --- The daily spin ---

export interface Slice {
  label: string;
  coins: number;
  xp: number;
  weight: number;
  color: string;
}

export const WHEEL: Slice[] = [
  { label: '25', coins: 25, xp: 0, weight: 22, color: '#2be0ae' },
  { label: '100', coins: 100, xp: 0, weight: 8, color: '#ff5fa2' },
  { label: '40', coins: 40, xp: 0, weight: 18, color: '#ffab2e' },
  { label: '+50 XP', coins: 0, xp: 50, weight: 14, color: '#7fd4ff' },
  { label: '60', coins: 60, xp: 0, weight: 14, color: '#ffd84d' },
  { label: '250', coins: 250, xp: 0, weight: 2, color: '#b99cff' },
  { label: '30', coins: 30, xp: 0, weight: 16, color: '#2be0ae' },
  { label: '+100 XP', coins: 0, xp: 100, weight: 6, color: '#ff5fa2' },
];

/** Index of the slice the wheel lands on. */
export function spinWheel(random: () => number): number {
  let pick = random() * WHEEL.reduce((n, s) => n + s.weight, 0);
  const i = WHEEL.findIndex((s) => (pick -= s.weight) < 0);
  return i < 0 ? 0 : i;
}

/** Spinning on consecutive days multiplies the prize: day 1 ×1 up to day 5+ ×2. */
export const spinBonusFor = (spinStreak: number) => Math.min(2, 1 + 0.25 * Math.max(0, spinStreak - 1));

// --- Near misses ---

/** True when the last guess on a missed word had all but one letter right. */
export function nearMiss(answer: string, lastGuess: string | undefined): boolean {
  if (!lastGuess || lastGuess === answer) return false;
  let right = 0;
  for (let i = 0; i < answer.length; i++) if (lastGuess[i] === answer[i]) right++;
  return right === answer.length - 1;
}

// --- Mystery chest (shop): spend coins for a surprise. ---

export const MYSTERY_PRICE = 150;

export type MysteryPrize =
  | { kind: 'coins'; amount: number }
  | { kind: 'shield' }
  | { kind: 'theme'; id: string }
  | { kind: 'style'; id: string };

/**
 * Open a mystery chest. Shields, tile themes and tower styles fall back to coins
 * when they can't be given (shields full, everything owned). Average value is a
 * bit under the price in coins, plus the chance of a theme or style.
 */
export function openMystery(
  random: () => number,
  opts: { shieldsFull: boolean; unownedThemes: string[]; unownedStyles?: string[] },
): MysteryPrize {
  const roll = random();
  if (roll < 0.55) return { kind: 'coins', amount: Math.round(40 + random() * 80) };
  if (roll < 0.7) return { kind: 'coins', amount: Math.round(200 + random() * 200) };
  if (roll < 0.88) return opts.shieldsFull ? { kind: 'coins', amount: 200 } : { kind: 'shield' };
  const pool: MysteryPrize[] = [
    ...opts.unownedThemes.map((id) => ({ kind: 'theme' as const, id })),
    ...(opts.unownedStyles ?? []).map((id) => ({ kind: 'style' as const, id })),
  ];
  if (!pool.length) return { kind: 'coins', amount: 300 };
  return pool[Math.floor(random() * pool.length)];
}

/** Gift for coming back after three or more days away. */
export const WELCOME_BACK_COINS = 100;

/** A streak this long is worth offering to save when the daily tower falls. */
export const STREAK_SAVE_MIN = 2;
/** Saving with an ad (for players short of coins) is allowed once a week. */
export const STREAK_AD_GAP_DAYS = 7;

/**
 * When today's tower falls on a streak and no shield was held: save it with a
 * shield (one bought since), a shield's worth of coins, or (now and then) an ad.
 */
export type StreakSaveOffer = { via: 'shield' } | { via: 'coins'; cost: number } | { via: 'ad' };

export function streakSaveOffer(o: { lost: number; shields: number; coins: number; price: number; today: number; lastAdDay: number }): StreakSaveOffer | null {
  if (o.lost < STREAK_SAVE_MIN) return null;
  // A shield bought after the fall can still cover it.
  if (o.shields > 0) return { via: 'shield' };
  if (o.coins >= o.price) return { via: 'coins', cost: o.price };
  if (o.today - o.lastAdDay >= STREAK_AD_GAP_DAYS) return { via: 'ad' };
  return null;
}

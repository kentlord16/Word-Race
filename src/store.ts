import { readPrint, type TowerPrint } from './towerPrint';
import { readPace, type CityPace } from './cityBreaks';
import { type CitySave, readCitySave } from './citySave';
import { type RescueReviews, loadReviews } from './rescueReview';
import { rescueQueue } from './rescue';
import { NO_STATS, type Stats } from './badges';
import type { MissionState } from './missions';
import type { EventState } from './events';
import type { Rival, Rivals } from './rivals';
import type { Book } from './book';
import type { PastResult } from './past';
import type { RallyState } from './rally';
import type { RaceOpponent } from './racePace';
import type { Result, Challenge } from './game';
import type { Board, Boost, DayResult, Kind, Minutes, PowerUp, Score } from './game';

export interface DailyTower {
  draft?: string;
  challenge?: Challenge;
  /** Answer lists the climb was saved with (see WORDS_VERSION). */
  words?: string;
  day: number;
  boards: Board[];
  guesses: string[];
  powers: PowerUp[];
  boost: Boost;
  done: boolean;
}

export interface Saved {
  name: string;
  sound: boolean;
  /** Last picked game and length, so Start does what it did last time. */
  kind: Kind;
  minutes: Minutes;
  /** Best timed score, keyed `${kind}-${minutes}`. */
  best: Record<string, Score>;
  /** Lifetime totals. */
  games: number;
  solved: number;
  /** Today's daily race, so it can only be raced once. */
  dailyRace: { day: number; solved: number; result?: Result; opponent?: RaceOpponent } | null;
  /** Last complete three-minute quick race, available for an opt-in challenge. */
  lastSprint: Result | null;
  lastSprintOpponent: RaceOpponent | null;
  raceSplits: Partial<Record<Minutes, number[]>>;
  rescue: string[];
  rescueReviews: RescueReviews;
  rally: RallyState | null;
  /** The unfinished daily sprint resumes on its original board and clock. */
  dailyRaceHeld: (Omit<DailyTower, 'done'> & {
    elapsedMs?: number; boardStartedMs?: number; bought?: PowerUp[]; hardBoard?: boolean;
  }) | null;
  /** Today's daily tower, saved after every move. */
  dailyTower: DailyTower | null;
  /** Every daily tower played, by day number, for streaks. */
  history: Record<number, DayResult>;
  /** Shown the power-up tip once. */
  seenPowerTip: boolean;
  /** Daily races played, by day number: words solved. */
  raceHistory: Record<number, number>;
  /** Counters behind the badges. */
  stats: Stats;
  /** Badges earned: id → day number earned. */
  badges: Record<string, number>;
  /** Experience points; see levels.ts. */
  xp: number;
  /** Coins; see rewards.ts. */
  coins: number;
  /** Day number of the last daily spin, and how many days in a row it's been spun. */
  lastSpin: number;
  spinStreak: number;
  /** Today's missions; replaced with fresh ones when the day changes. */
  missions: MissionState | null;
  /** This week's event track; replaced when the week changes. */
  event: EventState | null;
  /** Tower style in use (see towerStyles.ts); bought ones go in `owned`. */
  towerStyle: string;
  towerPrint?: TowerPrint;
  /** Tile theme in use, and the ones bought. */
  theme: string;
  owned: string[];
  /** Streak shields held. */
  shields: number;
  /** An anytime tower left part-way, to pick up later. */
  anytimeTower: AnytimeTower | null;
  hardMode: boolean;
  /** Last day the app was opened, for the welcome-back gift. */
  lastSeen: number;
  /** Coins waiting to be collected from a welcome-back gift. */
  welcomeGift: number;
  /** Finished the first-word coaching. */
  seenTutorial: boolean;
  /** Vibration on supported phones. */
  haptics: boolean;
  /** The music bed (only heard while Sound is on too). */
  music: boolean;
  /** Tower City: best stars per level, and lives. */
  city: CityState;
  cityHeld: CitySave | null;
  /** A random id for this install, put on gift links so you can't collect your own. */
  installId: string;
  /** Day numbers a gift-a-life link was last sent, and last collected. */
  giftSent: number;
  giftCollected: number;
  /** Friends whose challenges you've answered, with your record against each. */
  rivals: Rivals;
  /** Bought the one-time starter pack. */
  starterPack: boolean;
  /** Bought "Remove ads" (or a pack that includes it): no between-game ads. */
  noAds: boolean;
  /** Tower Club subscription: active until this time (ms); 0 = not a member. */
  clubUntil: number;
  /** Day the legacy Club bonus spin was last used. */
  bonusSpinDay: number;
  /** When the last between-game ad was shown (ms). */
  lastInterstitial: number;
  cityPace: CityPace;
  /** Reminder notifications in the native app. */
  reminders: boolean;
  /** Store-review prompts: how many have been asked, and when the last was (ms). */
  reviewAsks: number;
  reviewAskedAt: number;
  /** Day a fallen streak was last saved by watching an ad. */
  streakAdDay: number;
  /** The game's own "remind me?" card: times shown, and the day it last was. */
  reminderAsks: number;
  reminderAskDay: number;
  /** Legacy jar retained for old saves. No new deposits. */
  jar: number;
  /** The word book: every word solved, with the day it was first solved (see book.ts). */
  book: Book;
  /** A Sky Climb left part-way, to pick up later (its best height is in `best.climb`). */
  climb: AnytimeTower | null;
  /** Past towers climbed from the calendar: the best climb of each day (see past.ts). */
  past: Record<number, PastResult>;
  /** The day today's free catch-up was used. */
  pastFree: number;
  /** A catch-up climb left part-way (already paid for), to pick up later. */
  pastTower: PastTower | null;
}

export interface PastTower extends Omit<AnytimeTower, 'seed' | 'challenge'> {
  /** The daily tower being caught up on. */
  day: number;
}

export interface CityState {
  stars: Record<number, number>;
  lives: number;
  /** When the next life arrives (ms since epoch); 0 when full. */
  nextAt: number;
  /** Hot streak: levels cleared in a row (0 while one is being played). */
  streak?: number;
  /** The streak riding on the level being played, given back plus one if it's cleared. */
  stake?: number;
  /** The newest level the map has shown unlocking (it animates the next one). */
  shown?: number;
  /** The longest hot streak reached. */
  hotBest?: number;
  /** Unlimited lives run until this time (ms); levels started before it spend no life. */
  unlimitedUntil?: number;
  /** Star chests opened on the map. */
  chests?: number;
}

export interface AnytimeTower {
  words?: string;
  seed: string;
  boards: Board[];
  guesses: string[];
  powers: PowerUp[];
  bought?: PowerUp[];
  boost: Boost;
  /** Optional next floor to aim for in an Anytime replay. */
  personalGoal?: number;
  /** The friend's score, when this climb answers a challenge. */
  challenge: Challenge | null;
}

export const bestKey = (kind: Kind, minutes: Minutes) => `${kind}-${minutes}`;

const KEY = 'word-race';
/** Where the save lives in localStorage (and in the native backups, see backup.ts). */
export const SAVE_KEY = KEY;
const DEFAULTS: Saved = {
  name: '',
  sound: true,
  kind: 'tower',
  minutes: 3,
  best: {},
  games: 0,
  solved: 0,
  dailyRace: null,
  dailyRaceHeld: null,
  lastSprint: null,
  lastSprintOpponent: null,
  raceSplits: {},
  rescue: [],
  rescueReviews: {},
  rally: null,
  dailyTower: null,
  history: {},
  seenPowerTip: false,
  raceHistory: {},
  stats: NO_STATS,
  badges: {},
  xp: 0,
  coins: 100,
  lastSpin: 0,
  spinStreak: 0,
  missions: null,
  event: null,
  theme: 'classic',
  towerStyle: 'tower-candy',
  owned: ['classic', 'contrast'],
  shields: 0,
  anytimeTower: null,
  hardMode: false,
  lastSeen: 0,
  welcomeGift: 0,
  seenTutorial: false,
  haptics: true,
  music: true,
  city: { stars: {}, lives: 5, nextAt: 0, shown: 1 },
  noAds: false,
  starterPack: false,
  rivals: {},
  giftSent: 0,
  installId: '',
  giftCollected: 0,
  clubUntil: 0,
  bonusSpinDay: 0,
  lastInterstitial: 0,
  cityPace: readPace(),
  reminders: true,
  reviewAsks: 0,
  reviewAskedAt: 0,
  streakAdDay: 0,
  reminderAsks: 0,
  reminderAskDay: 0,
  jar: 0,
  book: {},
  climb: null,
  cityHeld: null,
  past: {},
  pastFree: 0,
  pastTower: null,
};

const isObj = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // Before towers existed, bests were keyed by minutes alone and totals had other names.
    const best: Record<string, Score> = {};
    for (const [k, v] of Object.entries(raw.best ?? {})) best[/^\d+$/.test(k) ? `race-${k}` : k] = v as Score;
    return {
      ...DEFAULTS,
      ...raw,
      cityPace: readPace(raw.cityPace),
      towerPrint: readPrint(raw.towerPrint),
      owned: Array.isArray(raw.owned) ? raw.owned.filter((id: unknown) => typeof id === 'string') : DEFAULTS.owned,
      noAds: raw.noAds === true,
      starterPack: raw.starterPack === true,
      best,
      games: raw.games ?? raw.races ?? 0,
      solved: raw.solved ?? raw.words ?? 0,
      dailyRace: raw.dailyRace ?? raw.daily ?? null,
      dailyRaceHeld: Array.isArray(raw.dailyRaceHeld?.boards) && Array.isArray(raw.dailyRaceHeld?.guesses) &&
        Number.isFinite(raw.dailyRaceHeld.elapsedMs) && raw.dailyRaceHeld.elapsedMs >= 0 && raw.dailyRaceHeld.elapsedMs <= 180000
        ? raw.dailyRaceHeld : null,
      lastSprint: raw.lastSprint?.kind === 'race' && Array.isArray(raw.lastSprint.boards) ? raw.lastSprint : null,
      lastSprintOpponent: raw.lastSprintOpponent ?? null,
      raceSplits: isObj(raw.raceSplits) ? raw.raceSplits : {},
      rescue: rescueQueue(raw.rescue),
      cityHeld: readCitySave(raw.cityHeld),
      rescueReviews: loadReviews(raw.rescueReviews),
      rally: raw.rally ?? null,
      // Towers saved before power-ups existed used hearts; they can't be resumed.
      dailyTower: raw.dailyTower?.powers ? raw.dailyTower : null,
      stats: { ...NO_STATS, ...raw.stats },
      book: isObj(raw.book) ? raw.book : {},
      past: isObj(raw.past) ? raw.past : {},
      // Only well-formed rivals: one bad entry (from a hand-edited code, say) shouldn't break the Profile tab.
      rivals: Object.fromEntries(
        Object.entries(isObj(raw.rivals) ? raw.rivals : {}).filter(
          ([, r]) => isObj(r) && typeof (r as Rival).name === 'string' && ['wins', 'losses', 'ties', 'last'].every((k) => typeof (r as Record<string, unknown>)[k] === 'number'),
        ),
      ) as Rivals,
      // Anyone who has already played doesn't need the coaching.
      seenTutorial: raw.seenTutorial ?? (raw.games ?? raw.races ?? 0) > 0,
      // Words cracked before XP existed still count for something.
      xp: raw.xp ?? (raw.solved ?? raw.words ?? 0) * 40,
    };
  } catch {
    return DEFAULTS;
  }
}

let afterSave: ((json: string) => void) | null = null;
/** Hear about every save (the phone apps keep a backup copy: see backup.ts). */
export const setAfterSave = (fn: (json: string) => void) => (afterSave = fn);

/** Also replace the snapshot queued for native backup, including on transfers and restores. */
export function replaceSave(json: string) {
  localStorage.setItem(KEY, json);
  afterSave?.(json);
}

export function save(saved: Saved) {
  try {
    const { name, sound, kind, minutes, best, games, solved, dailyRace, dailyTower, history, seenPowerTip } = saved;
    const { raceHistory, stats, badges, xp, coins, lastSpin, spinStreak } = saved;
    const data = {
      ...{ name, sound, kind, minutes, best, games, solved, dailyRace, dailyTower, history, seenPowerTip },
      ...{ raceHistory, stats, badges, xp, coins, lastSpin, spinStreak, missions: saved.missions, theme: saved.theme, owned: saved.owned, shields: saved.shields, anytimeTower: saved.anytimeTower, hardMode: saved.hardMode, lastSeen: saved.lastSeen, welcomeGift: saved.welcomeGift, seenTutorial: saved.seenTutorial, haptics: saved.haptics, music: saved.music, city: saved.city },
      ...{ noAds: saved.noAds, clubUntil: saved.clubUntil, bonusSpinDay: saved.bonusSpinDay, lastInterstitial: saved.lastInterstitial, cityPace: saved.cityPace, reminders: saved.reminders, event: saved.event, starterPack: saved.starterPack, giftSent: saved.giftSent, giftCollected: saved.giftCollected, rivals: saved.rivals, installId: saved.installId, towerStyle: saved.towerStyle, reviewAsks: saved.reviewAsks, reviewAskedAt: saved.reviewAskedAt, streakAdDay: saved.streakAdDay, reminderAsks: saved.reminderAsks, reminderAskDay: saved.reminderAskDay, jar: saved.jar, book: saved.book, climb: saved.climb },
      towerPrint: saved.towerPrint,
      rescue: saved.rescue,
      cityHeld: saved.cityHeld,
      rescueReviews: saved.rescueReviews,
      dailyRaceHeld: saved.dailyRaceHeld, rally: saved.rally, lastSprint: saved.lastSprint, lastSprintOpponent: saved.lastSprintOpponent, raceSplits: saved.raceSplits,
      ...{ past: saved.past, pastFree: saved.pastFree, pastTower: saved.pastTower },
    };
    replaceSave(JSON.stringify(data));
    return true;
  } catch {
    // Private mode or full storage: play on without ads.
    return false;
  }
}

// --- Moving progress to another device (until accounts exist) ---

// WT1- codes are gzipped; WT0- codes are plain, for older phones without CompressionStream (iOS before 16.4).
const CODE_PREFIX = 'WT1-';
const PLAIN_PREFIX = 'WT0-';
const canZip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

function toB64(bytes: Uint8Array): string {
  // In slices: spreading a big save into one call can pass too many arguments.
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x2000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** A transfer code holding all progress, to paste into Word Tower on another device. */
export async function exportCode(): Promise<string> {
  const json = localStorage.getItem(KEY) ?? '{}';
  const bytes = new TextEncoder().encode(json);
  if (!canZip) return PLAIN_PREFIX + toB64(bytes);
  return CODE_PREFIX + toB64(await pipe(bytes, new CompressionStream('gzip')));
}

/** A sanity check before a pasted save replaces this one: the parts the game reads at start-up have the right shape. */
function looksLikeSave(d: unknown): boolean {
  if (!isObj(d)) return false;
  const s = d as Record<string, unknown>;
  const objects = ['best', 'history', 'stats', 'badges', 'city', 'raceHistory', 'rivals', 'book'];
  const numbers = ['coins', 'xp', 'games', 'solved', 'shields'];
  if (objects.some((k) => k in s && !isObj(s[k]))) return false;
  if (numbers.some((k) => k in s && typeof s[k] !== 'number')) return false;
  if (isObj(s.city) && !isObj((s.city as Record<string, unknown>).stars)) return false;
  return true;
}

/** The save inside a transfer code (as JSON), or null if the code isn't valid. */
export async function decodeCode(code: string): Promise<string | null> {
  const clean = code.trim().replace(/\s+/g, '');
  const zipped = clean.startsWith(CODE_PREFIX);
  if (!zipped && !clean.startsWith(PLAIN_PREFIX)) return null;
  if (zipped && !canZip) return null;
  try {
    const bytes = fromB64(clean.slice(4));
    const json = new TextDecoder().decode(zipped ? await pipe(bytes, new DecompressionStream('gzip')) : bytes);
    return validSave(json) ? json : null;
  } catch {
    return null;
  }
}

/** Whether some JSON is a save the game can load. */
export function validSave(json: string | null | undefined): json is string {
  try {
    return !!json && looksLikeSave(JSON.parse(json));
  } catch {
    return false;
  }
}

/** Load progress from a transfer code. Returns false if the code isn't valid. */
export async function importCode(code: string): Promise<boolean> {
  const json = await decodeCode(code);
  if (!json) return false;
  try {
    replaceSave(json);
    return true;
  } catch {
    return false;
  }
}

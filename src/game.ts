import { ANSWERS } from './words/answers';

export const MAX_GUESSES = 6;
/** Words this long get one more guess: they're harder to pin down. */
export const LONG_WORD = 9;
/** Guesses a word gets before power-ups. */
export const baseGuesses = (length: number) => MAX_GUESSES + (length >= LONG_WORD ? 1 : 0);
export const MODES = [3, 5] as const;
export type Minutes = (typeof MODES)[number];

/** Tower climbs through these lengths; a timed tower then starts over, one level up. */
export const TOWER_LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10] as const;
export const RACE_LENGTH = 5;
/** The daily tower is one climb to the top: 7 floors, 3 letters up to 9. */
export const DAILY_FLOORS = 7;
export const DAILY_LENGTHS = TOWER_LENGTHS.slice(0, DAILY_FLOORS);

/**
 * Sky Climb: a tower with no top. Floors run 3 letters up to 9, then start over
 * a tier higher, for as long as you keep solving; one miss and it falls.
 */
export const TIER_FLOORS = DAILY_FLOORS;
export const CLIMB_LENGTHS: readonly number[] = Array.from({ length: 100 * TIER_FLOORS }, (_, i) => DAILY_LENGTHS[i % TIER_FLOORS]);
/** The tier a floor (1 = the first) is on, counting from 1. */
export const tierOf = (floor: number) => Math.floor((Math.max(1, floor) - 1) / TIER_FLOORS) + 1;

export type Kind = 'tower' | 'race';
export const KINDS: Kind[] = ['tower', 'race'];

/** Word length for the next board, given how many have been solved so far. */
export const lengthFor = (kind: Kind, solved: number) =>
  kind === 'race' ? RACE_LENGTH : TOWER_LENGTHS[solved % TOWER_LENGTHS.length];

/** hit = right letter, right spot · near = right letter, wrong spot · miss = not in the word */
export type Mark = 'hit' | 'near' | 'miss';

export function scoreGuess(guess: string, answer: string): Mark[] {
  const marks: Mark[] = Array(answer.length).fill('miss');
  const spare = new Map<string, number>();
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) marks[i] = 'hit';
    else spare.set(answer[i], (spare.get(answer[i]) ?? 0) + 1);
  }
  for (let i = 0; i < answer.length; i++) {
    const left = spare.get(guess[i]) ?? 0;
    if (marks[i] !== 'hit' && left > 0) {
      marks[i] = 'near';
      spare.set(guess[i], left - 1);
    }
  }
  return marks;
}

const RANK: Record<Mark, number> = { miss: 0, near: 1, hit: 2 };

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];

/**
 * Hard mode: letters already revealed must be used. Right-spot letters stay put,
 * wrong-spot letters must appear somewhere. Returns what's wrong, or null.
 */
export function hardModeProblem(guess: string, previous: string[], answer: string): string | null {
  for (const prev of previous) {
    const marks = scoreGuess(prev, answer);
    for (let i = 0; i < marks.length; i++) {
      if (marks[i] === 'hit' && guess[i] !== prev[i]) return `${ORDINAL[i]} letter must be ${prev[i].toUpperCase()}`;
    }
    const need = new Map<string, number>();
    marks.forEach((m, i) => m !== 'miss' && need.set(prev[i], (need.get(prev[i]) ?? 0) + 1));
    for (const [letter, n] of need) {
      if ([...guess].filter((c) => c === letter).length < n) return `Guess must contain ${letter.toUpperCase()}`;
    }
  }
  return null;
}

/** Best mark seen so far for each letter, for colouring the keyboard. */
export function letterMarks(guesses: string[], answer: string): Map<string, Mark> {
  const best = new Map<string, Mark>();
  for (const guess of guesses) {
    scoreGuess(guess, answer).forEach((mark, i) => {
      const prev = best.get(guess[i]);
      if (!prev || RANK[mark] > RANK[prev]) best.set(guess[i], mark);
    });
  }
  return best;
}

// --- Seeded word order: the same seed gives every player the same words. ---

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const orders = new Map<string, string[]>();

/** Every answer of one length, shuffled by the seed. */
export function wordsForSeed(seed: string, length = RACE_LENGTH): string[] {
  const key = `${seed}/${length}`;
  let words = orders.get(key);
  if (!words) {
    const random = mulberry32(hashSeed(length === RACE_LENGTH ? seed : key));
    words = [...ANSWERS[length]];
    for (let i = words.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [words[i], words[j]] = [words[j], words[i]];
    }
    orders.set(key, words);
  }
  return words;
}

export function newSeed(): string {
  const seed = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return /^(day|tower)\d+$/.test(seed) ? 'x' + seed.slice(1) : seed;
}

// --- Boards, results, scores ---

export interface Board {
  word: string;
  solved: boolean;
  guesses: number;
  /** How long this word took, in ms. */
  ms?: number;
  /** When it ended, in ms since a timed game's clock started. */
  at?: number;
  /** Qualified for today’s gems when solved without a power-up. */
  gem?: boolean;
  /** Combo multiplier when it was solved. */
  combo?: number;
  /** Coins from a lucky chest this solve dropped. */
  chest?: number;
  /** Solved during a timed game's final frenzy (double coins). */
  frenzy?: boolean;
  /** Played in hard mode (+25% XP). */
  hard?: boolean;
  /** Missed, but forgiven by a continue (an ad or coins): the climb carried on. */
  forgiven?: boolean;
}

/** The word the next board asks for: the next unused word of the right length. */
export function nextWord(kind: Kind, seed: string, boards: Board[], lengths?: readonly number[]): string {
  const solved = boards.filter((b) => b.solved).length;
  // A level can set its own floor lengths; otherwise the standard climb.
  const length = lengths ? lengths[Math.min(solved, lengths.length - 1)] : lengthFor(kind, solved);
  const used = boards.filter((b) => b.word.length === length).length;
  const words = wordsForSeed(seed, length);
  return words[used % words.length];
}

export interface Result {
  kind: Kind;
  seed: string;
  /** null for the untimed daily tower. */
  minutes: Minutes | null;
  boards: Board[];
  /** Set when this was a daily game. */
  daily?: number;
  /** Set when this was a past day's daily tower, climbed later from the calendar. */
  past?: number;
  /** Set when this was a Tower City level. */
  level?: number;
  /** A tower's floor lengths, when not the standard 3-to-9 climb (levels). */
  floors?: readonly number[];
  /** Stars earned on a cleared level. */
  stars?: number;
  /** The word on screen when the clock ran out, unsolved. */
  unfinished?: string;
  /** Power-ups used. */
  powers: PowerUp[];
  /** The player gave up the daily tower. */
  gaveUp?: boolean;
  /** The player ended a timed game before the clock ran out. */
  endedEarly?: boolean;
  /** Race time actually played, excluding pauses. */
  elapsedMs?: number;
  /** A Sky Climb: no top, as high as it goes. */
  endless?: boolean;
}

/** The floor lengths of a tower result, and how many floors make the top. */
export const floorsOf = (r: { floors?: readonly number[]; endless?: boolean }) => r.floors ?? (r.endless ? CLIMB_LENGTHS : DAILY_LENGTHS);
/** Floors to the top; a Sky Climb has none (Infinity, so it's never reached). */
export const goalOf = (r: { floors?: readonly number[]; endless?: boolean }) => (r.endless ? Infinity : floorsOf(r).length);

export interface Score {
  solved: number;
  /** Guesses spent on solved boards; fewer breaks a tie. */
  guesses: number;
}

export function scoreOf(result: { boards: Board[] }): Score {
  const solved = result.boards.filter((b) => b.solved);
  return { solved: solved.length, guesses: solved.reduce((n, b) => n + b.guesses, 0) };
}

/** Positive when `a` is the better score. */
export function compareScores(a: Score, b: Score): number {
  return a.solved - b.solved || b.guesses - a.guesses;
}

/** Consecutive solves at the end of the list. */
export function runOf(boards: Board[]): number {
  let n = 0;
  for (let i = boards.length - 1; i >= 0 && boards[i].solved; i--) n++;
  return n;
}

// --- Power-ups: one of each per game. ---

export type PowerUp = 'letter' | 'clean' | 'extra';
export const POWER_UPS: { id: PowerUp; icon: string; art: 'bulb' | 'broom' | 'plus'; name: string; help: string }[] = [
  { id: 'letter', icon: '💡', art: 'bulb', name: 'Letter', help: 'Shows one letter in its spot' },
  { id: 'clean', icon: '🧹', art: 'broom', name: 'Sweep', help: 'Grays out five letters that aren’t in the word' },
  { id: 'extra', icon: '➕', art: 'plus', name: 'Extra', help: 'One more guess on this word' },
];

/** Effects of power-ups on the current word. */
export interface Boost {
  /** Positions shown by 💡. */
  revealed: number[];
  /** Letters ruled out by 🧹. */
  swept: string[];
  /** ➕ was used on this word. */
  extra: boolean;
}
export const NO_BOOST: Boost = { revealed: [], swept: [], extra: false };
export const guessesAllowed = (length: number, boost: Boost) => baseGuesses(length) + (boost.extra ? 1 : 0);

/** A spot the player hasn't found yet, for 💡; null if every spot is known. */
export function letterToReveal(answer: string, guesses: string[], revealed: number[], random = Math.random): number | null {
  const unknown = [...answer].map((_, i) => i).filter((i) => !revealed.includes(i) && !guesses.some((g) => g[i] === answer[i]));
  return unknown.length ? unknown[Math.floor(random() * unknown.length)] : null;
}

// Most common letters first, so 🧹 rules out the letters people actually try.
const BY_FREQUENCY = 'etaoinsrhldcumfpgwybvkxjqz';

/** Up to `count` letters not in the answer that the player hasn't already ruled out, for 🧹. */
export function lettersToSweep(answer: string, guesses: string[], swept: string[], count = 5): string[] {
  const tried = new Set(guesses.join(''));
  return [...BY_FREQUENCY].filter((l) => !answer.includes(l) && !tried.has(l) && !swept.includes(l)).slice(0, count);
}

// --- Daily streaks ---

export interface DayResult {
  floors: number;
  /** Reached the top of the daily tower. */
  top: boolean;
  powers: number;
  /** A streak shield covered this day (a fall or a missed day): the streak carries on through it. */
  shielded?: boolean;
}

const kept = (d: DayResult | undefined) => !!d && (d.top || !!d.shielded);

export const SHIELD_PRICE = 300;
export const MAX_SHIELDS = 2;

/**
 * Spend shields on days missed since the last climb, if there is a streak to
 * save and enough shields to cover every missed day.
 */
export function shieldMissedDays(history: Record<number, DayResult>, today: number, shields: number): [Record<number, DayResult>, number] {
  // Once today's tower is in, the gap before it is history: a shield bought later can't fill it.
  if (history[today]) return [history, shields];
  const days = Object.keys(history).map(Number).filter((d) => d < today);
  if (!days.length) return [history, shields];
  const last = Math.max(...days);
  const missed = today - 1 - last;
  if (missed <= 0 || missed > shields || !kept(history[last])) return [history, shields];
  const filled = { ...history };
  for (let d = last + 1; d < today; d++) filled[d] = { floors: 0, top: false, powers: 0, shielded: true };
  return [filled, shields - missed];
}

/**
 * Days in a row the top was reached, counting back from today. A tower that
 * hasn't been finished today doesn't break the streak yet; one that fell does.
 */
export function streakOf(history: Record<number, DayResult>, today: number): number {
  if (history[today] && !kept(history[today])) return 0;
  let day = history[today] ? today : today - 1;
  let n = 0;
  // Shielded days keep the streak alive without adding to it.
  while (kept(history[day])) {
    if (history[day].top) n++;
    day--;
  }
  return n;
}

export function bestStreakOf(history: Record<number, DayResult>): number {
  let best = 0;
  for (const day of Object.keys(history).map(Number)) {
    if (!kept(history[day]) || kept(history[day - 1])) continue;
    let n = 0;
    for (let d = day; kept(history[d]); d++) if (history[d].top) n++;
    best = Math.max(best, n);
  }
  return best;
}

// --- Daily games: one shared word order per calendar day. ---

const FIRST_DAY = Date.UTC(2026, 10, 16);

/** Daily number for a local calendar date; #1 is 16 Nov 2026. */
export function dailyNumber(date = new Date()): number {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((day - FIRST_DAY) / 86_400_000) + 1;
}

export const dailySeed = (kind: Kind, n: number) => (kind === 'race' ? `day${n}` : `tower${n}`);
export const DAILY_RACE_MINUTES: Minutes = 3;

// --- Challenges ---

export interface Challenge extends Score {
  kind: Kind;
  seed: string;
  /** null for a tower: towers have no clock. */
  minutes: Minutes | null;
  name: string;
  /** Cumulative solve times, without word or guess data. */
  splits?: number[];
  daily?: number;
  /** A recorded run supplied by matchmaking, never set from a URL. */
  random?: boolean;
  /** A Sky Climb: no top, the higher wins. */
  endless?: boolean;
}

export function encodeChallenge(c: Challenge): string {
  const params = new URLSearchParams({ c: c.seed, m: String(c.minutes ?? 0), s: String(c.solved), g: String(c.guesses) });
  if (c.kind === 'tower') params.set('t', c.endless ? 'climb' : 'tower');
  if (c.name) params.set('n', c.name);
  if (c.daily) params.set('d', String(c.daily));
  if (c.kind === 'race' && c.splits?.length === c.solved && c.solved > 0)
    params.set('p', c.splits.map(ms => Math.round(ms).toString(36)).join('.'));
  return params.toString();
}

export function decodeChallenge(hash: string): Challenge | null {
  if (hash.length > 4096) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const seed = params.get('c') ?? '';
  const minutes = Number(params.get('m'));
  const solved = Number(params.get('s'));
  const guesses = Number(params.get('g'));
  const t = params.get('t');
  const kind: Kind = t === 'tower' || t === 'climb' ? 'tower' : 'race';
  // Towers are untimed (m=0); races need a valid length. Old timed-tower links still open, as untimed towers.
  if (!/^[a-z0-9]{1,12}$/.test(seed) || (kind === 'race' && !MODES.includes(minutes as Minutes))) return null;
  if (!params.has('s') || !params.has('g') || !Number.isInteger(solved) || solved < 0 ||
      solved > (kind === 'race' ? 300 : 10000) ||
      !Number.isInteger(guesses) || guesses < solved || guesses > solved * 8) return null;
  // Recognize a daily by its reserved seed even if the link lost its day parameter.
  const day = Number(seed.match(/^(?:day|tower)([1-9]\d*)$/)?.[1]);
  const daily = !!day && seed === dailySeed(kind, day);
  if ((day && (!daily || t === 'climb' || (kind === 'tower' ? solved > DAILY_FLOORS : minutes !== DAILY_RACE_MINUTES))) ||
      (params.has('d') && (!daily || params.get('d') !== String(day)))) return null;
  const pace = params.get('p');
  const splits = pace?.split('.').map(value => /^[a-z0-9]{1,4}$/.test(value) ? parseInt(value, 36) : NaN);
  if (splits && (kind !== 'race' || splits.length !== solved ||
      !splits.every((ms, i) => ms > (splits[i - 1] ?? 0) && ms <= minutes * 60000))) return null;
  return {
    kind,
    seed,
    minutes: kind === 'tower' ? null : (minutes as Minutes),
    solved,
    guesses,
    name: (params.get('n') ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16),
    ...(daily && { daily: day }),
    ...(splits && { splits }),
    ...(t === 'climb' && { endless: true }),
  };
}

// --- Words for people ---

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const unit = (kind: Kind, n: number) => plural(n, kind === 'tower' ? 'floor' : 'word');

const PRAISE = ['', 'Unreal!', 'Genius!', 'Brilliant!', 'Great!', 'Nice!'];
/** Cheer for a solve: the last regular guess is a "Phew!", the ➕ bonus guess a "Clutch!". */
export function praiseFor(guesses: number, length: number): string {
  const base = baseGuesses(length);
  if (guesses > base) return 'Clutch!';
  if (guesses === base) return 'Phew!';
  return PRAISE[guesses] ?? 'Nice!';
}

const BRICKS = ['🟩', '🟨', '🟧', '🟥', '🟪', '🟦', '🟫', '⬜'];

/** The brag text for a finished game. `streak` is a daily streak; `hot` a Tower City hot streak. */
export function shareText(result: Result, streak = 0, hot = 0): string {
  const { solved } = scoreOf(result);
  const when = result.minutes ? `in ${result.minutes} minutes` : 'today';
  const extras = [
    result.powers.length ? `${result.powers.map((p) => POWER_UPS.find((x) => x.id === p)?.icon ?? '').join('')} used` : 'No power-ups',
    ...(streak > 1 ? [`🔥 ${streak}-day streak`] : []),
  ].join(' · ');
  if (result.kind === 'tower') {
    const floors = result.boards.filter((b) => b.solved);
    // The tower itself, top floor first: one brick per letter.
    const art = floors.map((b, i) => BRICKS[i % BRICKS.length].repeat(b.word.length)).slice(-8).reverse();
    if (floors.length > art.length) art.push('⋮');
    if (result.level) {
      const goal = goalOf(result);
      const line =
        solved >= goal
          ? `${'⭐'.repeat(result.stars ?? 1)}${'☆'.repeat(3 - (result.stars ?? 1))} Cleared ${goal}/${goal} floors!`
          : `Fell on floor ${solved + 1} of ${goal}`;
      const hotLine = hot > 1 && solved >= goal ? ` · 🔥 ${hot} levels in a row` : '';
      return [`🏙️ Word Tower · Level ${result.level}`, line, ...art, extras + hotLine, 'Can you beat it?'].join('\n');
    }
    if (result.endless) {
      const tier = solved > 0 ? ` · tier ${tierOf(solved)}` : '';
      return [`☁️ Word Tower · Sky Climb`, `I built ${unit('tower', solved)} high${tier}!`, ...art, extras, 'Same words. How high can you go?'].join('\n');
    }
    if (result.daily || result.past) {
      const flawless = result.powers.length === 0 ? ' Flawless 💪' : '';
      const line =
        solved >= DAILY_FLOORS ? `🏆 I reached the top! ${DAILY_FLOORS}/${DAILY_FLOORS}${flawless}` : `I climbed ${solved}/${DAILY_FLOORS} floors`;
      const title = result.daily ? `🏗️ Word Tower Daily #${result.daily}` : `🏗️ Word Tower Daily #${result.past} · caught up`;
      return [title, line, ...art, extras, 'Can you reach the top?'].join('\n');
    }
    const line = solved >= DAILY_FLOORS ? `🏆 I reached the top! ${DAILY_FLOORS}/${DAILY_FLOORS}` : `I climbed ${solved}/${DAILY_FLOORS} floors`;
    return [`🏗️ Word Tower`, line, ...art, extras, 'Same words. Can you climb higher?'].join('\n');
  }
  const title = result.daily ? `Word Tower · Daily Race #${result.daily}` : 'Word Tower · Race';
  const shown = result.boards.slice(0, 24);
  const bar = shown.map((b) => (b.solved ? '🟩' : '⬛')).join('') + (result.boards.length > shown.length ? '…' : '');
  return [`⚡ ${title}`, `I solved ${unit('race', solved)} ${when}!`, ...(bar ? [bar] : []), extras, 'Same words, same clock. Beat me:'].join(
    '\n',
  );
}

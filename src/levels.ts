// XP and levels: every solved word earns XP, with bonuses for doing it well.
import { type Board, DAILY_FLOORS, TIER_FLOORS, type Result, baseGuesses, scoreOf } from './game';

/** XP for one solved word: longer words and fewer guesses earn more. */
export function xpForBoard(b: Board): number {
  if (!b.solved) return 0;
  const base = 10 * b.word.length + 5 * Math.max(0, baseGuesses(b.word.length) - b.guesses);
  // Combos count for half on XP (×4 → ×2.5), so levels don't fly by; hard mode adds a quarter.
  return Math.round(base * (1 + ((b.combo ?? 1) - 1) / 2) * (b.hard ? 1.25 : 1));
}

export interface XpGain {
  total: number;
  parts: { label: string; xp: number }[];
}

export function xpForGame(result: Result, wonChallenge: boolean): XpGain {
  const words = result.boards.reduce((n, b) => n + xpForBoard(b), 0);
  const top = result.kind === 'tower' && !!result.daily && scoreOf(result).solved >= DAILY_FLOORS;
  const tiers = result.endless ? Math.floor(scoreOf(result).solved / TIER_FLOORS) : 0;
  const parts = [
    { label: result.kind === 'tower' ? 'Floors' : 'Words', xp: words },
    { label: tiers === 1 ? 'Sky Climb tier' : 'Sky Climb tiers', xp: tiers * 60 },
    { label: 'Reached the top', xp: top ? 100 : 0 },
    { label: 'Flawless', xp: top && result.powers.length === 0 ? 50 : 0 },
    { label: 'Challenge won', xp: wonChallenge ? 50 : 0 },
  ].filter((p) => p.xp > 0);
  return { total: parts.reduce((n, p) => n + p.xp, 0), parts };
}

const TITLES: [level: number, title: string][] = [
  [1, 'Rookie'],
  [3, 'Apprentice'],
  [5, 'Builder'],
  [8, 'Architect'],
  [12, 'Master Builder'],
  [16, 'High-Riser'],
  [20, 'Word Legend'],
  [30, 'Mythic'],
];

/** XP needed to go from `level` to the next: 150, 225, 300, … */
const stepFor = (level: number) => 150 + 75 * (level - 1);

export interface Level {
  level: number;
  title: string;
  /** XP earned inside this level, and how much this level takes. */
  into: number;
  need: number;
}

export function levelOf(xp: number): Level {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  while (left >= stepFor(level)) {
    left -= stepFor(level);
    level++;
  }
  const title = [...TITLES].reverse().find(([l]) => level >= l)![1];
  return { level, title, into: left, need: stepFor(level) };
}

// Achievements. Each badge reads one number from the player's stats and
// unlocks when it reaches the badge's target, so progress bars come for free.
import type { ArtName } from './art';
import { DAILY_FLOORS, type Result, type Score, baseGuesses, compareScores, scoreOf } from './game';

export interface Stats {
  /** Head-to-head challenges won. */
  wins: number;
  shares: number;
  /** Daily towers climbed to the top, and how many of those used no power-ups. */
  topOuts: number;
  flawless: number;
  holeInOnes: number;
  clutches: number;
  /** Longest word solved. */
  longest: number;
  /** Fastest solve in a timed game, in ms (0 = none yet). */
  fastest: number;
  /** Most words solved in the first 30 seconds of a timed game. */
  quickStart: number;
  /** Days both dailies were finished. */
  doubles: number;
  /** Most daily races played on consecutive days. */
  raceStreak: number;
  /** Anytime towers climbed to the top, and tower challenges won. */
  anytimeTops: number;
  towerWins: number;
  /** Solved words by guesses used: index 1 = first guess … 8. */
  dist: number[];
}

export const NO_STATS: Stats = {
  wins: 0,
  shares: 0,
  topOuts: 0,
  flawless: 0,
  holeInOnes: 0,
  clutches: 0,
  longest: 0,
  fastest: 0,
  quickStart: 0,
  doubles: 0,
  raceStreak: 0,
  anytimeTops: 0,
  towerWins: 0,
  dist: [0, 0, 0, 0, 0, 0, 0, 0, 0],
};

/** Everything badges can look at. */
export interface Progress {
  stats: Stats;
  solved: number;
  best: Record<string, Score>;
  bestStreak: number;
  /** Tower City: stars earned, levels and boss levels cleared, best hot streak. */
  city?: { stars: number; cleared: number; bosses: number; hotBest: number };
  /** Past towers topped from the calendar, and calendar months with every day topped. */
  past?: { tops: number; months: number };
}

export type Group = 'Daily' | 'Tower' | 'Tower City' | 'Race' | 'Head to head' | 'Skill' | 'Milestones';
export const GROUPS: Group[] = ['Daily', 'Tower', 'Tower City', 'Race', 'Head to head', 'Skill', 'Milestones'];

export interface Badge {
  id: string;
  group: Group;
  icon: string;
  /** Rendered icon (src/art); `icon` is the emoji fallback for share text. */
  art: ArtName;
  name: string;
  desc: string;
  target: number;
  value: (p: Progress) => number;
  /** How to show progress, e.g. "4/7 days". */
  unit?: string;
}

const best = (p: Progress, key: string) => p.best[key]?.solved ?? 0;

export const BADGES: Badge[] = [
  // Daily
  { id: 'top-out', group: 'Daily', art: 'trophy', icon: '🏆', name: 'Top Out', desc: 'Reach the top of a daily tower', target: 1, value: (p) => p.stats.topOuts },
  { id: 'flawless', group: 'Daily', art: 'gem', icon: '💎', name: 'Flawless', desc: 'Reach the top with no power-ups', target: 1, value: (p) => p.stats.flawless },
  { id: 'streak-3', group: 'Daily', art: 'flame', icon: '🔥', name: 'On a Roll', desc: 'Reach the top 3 days in a row', target: 3, unit: 'days', value: (p) => p.bestStreak },
  { id: 'streak-7', group: 'Daily', art: 'star', icon: '🌟', name: 'Week Warrior', desc: 'Reach the top 7 days in a row', target: 7, unit: 'days', value: (p) => p.bestStreak },
  { id: 'streak-14', group: 'Daily', art: 'rocket', icon: '🚀', name: 'Fortnight', desc: 'Reach the top 14 days in a row', target: 14, unit: 'days', value: (p) => p.bestStreak },
  { id: 'streak-30', group: 'Daily', art: 'crown', icon: '👑', name: 'Unstoppable', desc: 'Reach the top 30 days in a row', target: 30, unit: 'days', value: (p) => p.bestStreak },
  { id: 'race-streak', group: 'Daily', art: 'calendar', icon: '📅', name: 'Regular', desc: 'Play the daily race 7 days in a row', target: 7, unit: 'days', value: (p) => p.stats.raceStreak },
  { id: 'catch-up', group: 'Daily', art: 'calendar', icon: '🗓️', name: 'Catch Up', desc: 'Reach the top of a past tower from the calendar', target: 1, value: (p) => p.past?.tops ?? 0 },
  { id: 'full-month', group: 'Daily', art: 'calendar-star', icon: '📆', name: 'Full Month', desc: 'Top every tower of a month (catch-ups count)', target: 1, value: (p) => p.past?.months ?? 0 },
  { id: 'double', group: 'Daily', art: 'target', icon: '🎯', name: 'Daily Double', desc: 'Finish both dailies in one day', target: 1, value: (p) => p.stats.doubles },

  // Tower
  { id: 'first-floor', group: 'Tower', art: 'tower', icon: '🧱', name: 'First Floor', desc: 'Solve your first word', target: 1, value: (p) => p.solved },
  { id: 'ten-letters', group: 'Tower', art: 'tiles', icon: '📏', name: 'Nine Letters', desc: 'Solve a 9-letter word', target: 9, unit: 'letters', value: (p) => p.stats.longest },
  { id: 'sky-high', group: 'Tower', art: 'city', icon: '🏙️', name: 'Sky High', desc: 'Reach the top of an anytime tower', target: 1, value: (p) => p.stats.anytimeTops },
  { id: 'climb-14', group: 'Tower', art: 'balloon', icon: '🎈', name: 'Cloud Climber', desc: 'Build 14 floors in a Sky Climb', target: 14, unit: 'floors', value: (p) => best(p, 'climb') },
  { id: 'climb-35', group: 'Tower', art: 'skyclimb', icon: '☁️', name: 'Skyscraper', desc: 'Build 35 floors in a Sky Climb', target: 35, unit: 'floors', value: (p) => best(p, 'climb') },
  { id: 'level-two', group: 'Tower', art: 'swords', icon: '🛸', name: 'Tower Rival', desc: "Beat a friend's tower challenge", target: 1, value: (p) => p.stats.towerWins },

  // Tower City
  { id: 'city-stars', group: 'Tower City', art: 'sparkle', icon: '✨', name: 'Star Collector', desc: 'Earn 50 stars in Tower City', target: 50, unit: 'stars', value: (p) => p.city?.stars ?? 0 },
  { id: 'hot-5', group: 'Tower City', art: 'comet', icon: '☄️', name: 'On Fire', desc: 'Clear 5 levels in a row', target: 5, unit: 'in a row', value: (p) => p.city?.hotBest ?? 0 },
  { id: 'city-boss', group: 'Tower City', art: 'peak', icon: '🏔️', name: 'Boss Buster', desc: "Clear a district's boss level", target: 1, value: (p) => p.city?.bosses ?? 0 },
  { id: 'city-100', group: 'Tower City', art: 'bricks', icon: '🧱', name: 'City Builder', desc: 'Clear 100 levels in Tower City', target: 100, unit: 'levels', value: (p) => p.city?.cleared ?? 0 },

  // Race
  { id: 'speed-demon', group: 'Race', art: 'bolt', icon: '⚡', name: 'Speed Demon', desc: 'Solve a word in under 10 seconds', target: 1, value: (p) => (p.stats.fastest > 0 && p.stats.fastest < 10_000 ? 1 : 0) },
  { id: 'sprinter', group: 'Race', art: 'stopwatch', icon: '🏃', name: 'Sprinter', desc: 'Solve 3 words in the first 30 seconds', target: 3, unit: 'words', value: (p) => p.stats.quickStart },
  { id: 'fast-lane', group: 'Race', art: 'flag-checkered', icon: '🏎️', name: 'Fast Lane', desc: 'Solve 8 words in a 3-minute race', target: 8, unit: 'words', value: (p) => best(p, 'race-3') },
  { id: 'marathoner', group: 'Race', art: 'medal', icon: '🏅', name: 'Marathoner', desc: 'Solve 12 words in a 5-minute race', target: 12, unit: 'words', value: (p) => best(p, 'race-5') },

  // Head to head
  { id: 'first-win', group: 'Head to head', art: 'rosette', icon: '🥊', name: 'Challenger', desc: 'Win a head-to-head challenge', target: 1, value: (p) => p.stats.wins },
  { id: 'wins-10', group: 'Head to head', art: 'podium', icon: '🥇', name: 'Champion', desc: 'Win 10 head-to-head challenges', target: 10, unit: 'wins', value: (p) => p.stats.wins },
  { id: 'wins-25', group: 'Head to head', art: 'laurel', icon: '🏟️', name: 'Legend', desc: 'Win 25 head-to-head challenges', target: 25, unit: 'wins', value: (p) => p.stats.wins },
  { id: 'show-off', group: 'Head to head', art: 'megaphone', icon: '📣', name: 'Show-off', desc: 'Share a result with a friend', target: 1, value: (p) => p.stats.shares },

  // Skill
  { id: 'hole-in-one', group: 'Skill', art: 'golf', icon: '⛳', name: 'Hole in One', desc: 'Solve a word on your first guess', target: 1, value: (p) => p.stats.holeInOnes },
  { id: 'clutch', group: 'Skill', art: 'plus', icon: '😅', name: 'Clutch', desc: 'Solve a word on an Extra guess', target: 1, value: (p) => p.stats.clutches },

  // Milestones
  { id: 'words-100', group: 'Milestones', art: 'books', icon: '📚', name: 'Bookworm', desc: 'Crack 100 words', target: 100, unit: 'words', value: (p) => p.solved },
  { id: 'words-500', group: 'Milestones', art: 'quill', icon: '🧠', name: 'Wordsmith', desc: 'Crack 500 words', target: 500, unit: 'words', value: (p) => p.solved },
  { id: 'words-1000', group: 'Milestones', art: 'grad-cap', icon: '🦉', name: 'Lexicon', desc: 'Crack 1,000 words', target: 1000, unit: 'words', value: (p) => p.solved },
];

/** Locked badges the player has made progress on, closest to done first. */
export function closestBadges(p: Progress, recorded: Record<string, number>, count = 1): Badge[] {
  return BADGES.filter((b) => !recorded[b.id] && b.target > 1 && b.value(p) > 0 && !isEarned(b, p))
    .sort((a, b) => b.value(p) / b.target - a.value(p) / a.target)
    .slice(0, count);
}

export const isEarned = (b: Badge, p: Progress) => b.value(p) >= b.target;

/** Badges earned now that weren't already recorded. */
export const newlyEarned = (p: Progress, recorded: Record<string, number>) =>
  BADGES.filter((b) => !recorded[b.id] && isEarned(b, p));

export interface GameContext {
  result: Result;
  /** The challenge this game answered, if any. */
  challenge?: Score | null;
  /** Today's daily race was also finished (for Daily Double). */
  otherDailyDone: boolean;
  raceHistory: Record<number, number>;
}

/** Fold one finished game into the stats. */
export function addGame(stats: Stats, { result, challenge, otherDailyDone, raceHistory }: GameContext): Stats {
  const solved = result.boards.filter((b) => b.solved);
  const score = scoreOf(result);
  const timedSolves = solved.filter((b) => result.minutes && b.ms !== undefined).map((b) => b.ms!);
  const quick = result.minutes ? solved.filter((b) => b.at !== undefined && b.at <= 30_000).length : 0;
  const dailyTower = result.kind === 'tower' && !!result.daily;
  const top = dailyTower && score.solved >= DAILY_FLOORS;
  const fastest = Math.min(...[stats.fastest || Infinity, ...timedSolves]);
  return {
    ...stats,
    wins: stats.wins + (challenge && compareScores(score, challenge) > 0 ? 1 : 0),
    topOuts: stats.topOuts + (top ? 1 : 0),
    flawless: stats.flawless + (top && result.powers.length === 0 ? 1 : 0),
    holeInOnes: stats.holeInOnes + solved.filter((b) => b.guesses === 1).length,
    clutches: stats.clutches + solved.filter((b) => b.guesses > baseGuesses(b.word.length)).length,
    longest: Math.max(stats.longest, ...solved.map((b) => b.word.length)),
    fastest: Number.isFinite(fastest) ? fastest : 0,
    quickStart: Math.max(stats.quickStart, quick),
    doubles: stats.doubles + (result.daily && otherDailyDone ? 1 : 0),
    raceStreak: Math.max(stats.raceStreak, runOfDays(raceHistory)),
    dist: (() => {
      const d = [...(stats.dist ?? NO_STATS.dist)];
      for (const b of solved) d[Math.min(8, b.guesses)]++;
      return d;
    })(),
    anytimeTops: stats.anytimeTops + (result.kind === 'tower' && !result.daily && !result.past && !result.level && !result.endless && score.solved >= DAILY_FLOORS ? 1 : 0),
    towerWins: stats.towerWins + (result.kind === 'tower' && challenge && compareScores(score, challenge) > 0 ? 1 : 0),
  };
}

/** Longest run of consecutive day numbers in a history. */
export function runOfDays(history: Record<number, unknown>): number {
  let best = 0;
  for (const day of Object.keys(history).map(Number)) {
    if (history[day - 1] !== undefined) continue;
    let n = 0;
    while (history[day + n] !== undefined) n++;
    best = Math.max(best, n);
  }
  return best;
}

export const STREAK_TARGETS = [3, 7, 14, 30, 50, 100, 365];

/**
 * The next streak milestone and the day you'd hit it by reaching the top every
 * day from now. `doneToday` is whether today's tower already counts.
 */
export function nextStreakTarget(streak: number, today: number, doneToday: boolean): { target: number; day: number } {
  const target = STREAK_TARGETS.find((t) => t > streak) ?? (Math.floor(streak / 100) + 1) * 100;
  const toGo = target - streak;
  return { target, day: today + toGo - (doneToday ? 0 : 1) };
}

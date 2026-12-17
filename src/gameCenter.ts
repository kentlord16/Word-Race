// Game Center (iPhone and iPad): leaderboards for the things players brag about, and the
// game's badges as achievements. Leaderboards give the game real competition without
// accounts of our own, and Game Center games show up in Apple's Games app.
//
// The native side is ios/App/App/GameCenter.swift. Each ID below must exist in App Store
// Connect (Features → Game Center); docs/game-center.md lists them with names and points.
import { Capacitor, registerPlugin } from '@capacitor/core';
import { BADGES, type Progress } from './badges';

interface GameCenterPlugin {
  signIn(): Promise<{ signedIn: boolean }>;
  submitScores(o: { scores: Score[] }): Promise<{ sent: boolean }>;
  reportAchievements(o: { achievements: Achievement[] }): Promise<{ sent: boolean }>;
  showDashboard(o: { view: 'leaderboards' | 'achievements' }): Promise<{ shown: boolean }>;
}

export interface Score {
  leaderboard: string;
  score: number;
}

export interface Achievement {
  id: string;
  /** 0–100. */
  percent: number;
}

const PREFIX = 'wordtower';

/** The leaderboards: all "high score wins", all-time, integer scores. */
export const LEADERBOARDS = {
  climb: { id: `${PREFIX}.climb`, name: 'Sky Climb: Highest Tower', unit: 'floors' },
  streak: { id: `${PREFIX}.streak`, name: 'Longest Daily Streak', unit: 'days' },
  race3: { id: `${PREFIX}.race3`, name: '3-Minute Race', unit: 'words' },
  race5: { id: `${PREFIX}.race5`, name: '5-Minute Race', unit: 'words' },
  stars: { id: `${PREFIX}.citystars`, name: 'Tower City Stars', unit: 'stars' },
  words: { id: `${PREFIX}.words`, name: 'Words Cracked', unit: 'words' },
} as const;

/** A badge's Game Center achievement ID (Game Center IDs take letters, digits, dots and underscores). */
export const achievementId = (badgeId: string) => `${PREFIX}.badge.${badgeId.replace(/-/g, '_')}`;

/** Everything Game Center should know about the player now. */
export function report(p: Progress): { scores: Score[]; achievements: Achievement[] } {
  const scores: Score[] = [
    { leaderboard: LEADERBOARDS.climb.id, score: p.best.climb?.solved ?? 0 },
    { leaderboard: LEADERBOARDS.streak.id, score: p.bestStreak },
    { leaderboard: LEADERBOARDS.race3.id, score: p.best['race-3']?.solved ?? 0 },
    { leaderboard: LEADERBOARDS.race5.id, score: p.best['race-5']?.solved ?? 0 },
    { leaderboard: LEADERBOARDS.stars.id, score: p.city?.stars ?? 0 },
    { leaderboard: LEADERBOARDS.words.id, score: p.solved },
  ].filter((s) => s.score > 0);
  const achievements = BADGES.map((b) => ({ id: achievementId(b.id), percent: Math.min(100, Math.floor((b.value(p) / b.target) * 100)) })).filter(
    (a) => a.percent > 0,
  );
  return { scores, achievements };
}

/** Only what went up since the last time it was sent. */
export function changes(now: ReturnType<typeof report>, sent: Record<string, number>): ReturnType<typeof report> {
  return {
    scores: now.scores.filter((s) => s.score > (sent[s.leaderboard] ?? 0)),
    achievements: now.achievements.filter((a) => a.percent > (sent[a.id] ?? 0)),
  };
}

const SENT_KEY = 'word-tower-gc';
const plugin = registerPlugin<GameCenterPlugin>('GameCenter');
let signedIn: Promise<boolean> | null = null;

export const gameCenterAvailable = () => Capacitor.getPlatform() === 'ios';

/** Sign in once per launch (Game Center shows its own sheet or a "Welcome back" banner). */
export function signInGameCenter(): Promise<boolean> {
  if (!gameCenterAvailable()) return Promise.resolve(false);
  signedIn ??= plugin
    .signIn()
    .then((r) => r.signedIn)
    .catch(() => false);
  return signedIn;
}

/** Send new bests and badge progress. Safe to call often: only changes go out. */
export async function syncGameCenter(p: Progress): Promise<void> {
  if (!(await signInGameCenter())) return;
  let sent: Record<string, number> = {};
  try {
    sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}');
  } catch {
    // Start over: Game Center keeps the higher value anyway.
  }
  const todo = changes(report(p), sent);
  if (!todo.scores.length && !todo.achievements.length) return;
  try {
    const [s, a] = await Promise.all([
      todo.scores.length ? plugin.submitScores({ scores: todo.scores }) : { sent: true },
      todo.achievements.length ? plugin.reportAchievements({ achievements: todo.achievements }) : { sent: true },
    ]);
    const next = { ...sent };
    if (s.sent) for (const x of todo.scores) next[x.leaderboard] = x.score;
    if (a.sent) for (const x of todo.achievements) next[x.id] = x.percent;
    localStorage.setItem(SENT_KEY, JSON.stringify(next));
  } catch {
    // Offline or not set up yet: try again after the next game.
  }
}

/** Open Game Center's own leaderboards or achievements screen. */
export async function showGameCenter(view: 'leaderboards' | 'achievements' = 'leaderboards'): Promise<boolean> {
  if (!(await signInGameCenter())) return false;
  try {
    return (await plugin.showDashboard({ view })).shown;
  } catch {
    return false;
  }
}

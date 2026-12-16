// Weekly events: a free points track that runs Monday to Sunday. Every solved
// word scores its length in points; each week has a theme that doubles one kind
// of word. Milestones along the track pay coins, lives and a shield.
import { type Board, type Result } from './game';
import { type ArtName } from './art';

export interface EventTheme {
  id: string;
  name: string;
  icon: string;
  /** The rendered icon for this week's theme. */
  art: ArtName;
  /** One line on what scores double this week. */
  rule: string;
  /** Whether a solved board scores double this week. */
  doubles: (b: Board, r: Result) => boolean;
}

export const THEMES: EventTheme[] = [
  { id: 'lantern', name: 'Lantern Week', icon: '🏮', art: 'lantern', rule: 'Words of 7+ letters score double', doubles: (b) => b.word.length >= 7 },
  { id: 'storm', name: 'Storm Week', icon: '⚡', art: 'bolt', rule: 'Words solved in 3 guesses or fewer score double', doubles: (b) => b.guesses <= 3 },
  { id: 'candy', name: 'Candy Week', icon: '🍬', art: 'sweet', rule: 'Race words score double', doubles: (_, r) => r.kind === 'race' },
  { id: 'skyline', name: 'Skyline Week', icon: '🏙️', art: 'city', rule: 'Tower City levels score double', doubles: (_, r) => !!r.level },
  { id: 'blaze', name: 'Blaze Week', icon: '🔥', art: 'flame', rule: 'Combo words score double', doubles: (b) => (b.combo ?? 1) >= 2 },
  { id: 'summit', name: 'Summit Week', icon: '🏔️', art: 'peak', rule: 'Daily tower words score double', doubles: (_, r) => !!r.daily && r.kind === 'tower' },
];

export type Prize = { coins: number } | { lives: number } | { shield: true };

export interface Milestone {
  at: number;
  prize: Prize;
}

/** A daily-tower-a-day player reaches about 300; three games a day reaches the top. */
export const MILESTONES: Milestone[] = [
  { at: 40, prize: { coins: 50 } },
  { at: 100, prize: { lives: 2 } },
  { at: 180, prize: { coins: 100 } },
  { at: 280, prize: { shield: true } },
  { at: 400, prize: { coins: 200 } },
  { at: 550, prize: { coins: 350 } },
];

export const EVENT_TOP = MILESTONES[MILESTONES.length - 1].at;

/**
 * How far along the prize track a score sits (0–1). Prizes are evenly spaced,
 * so the early ones don't crowd together; points fill the gap to the next one.
 */
export function trackPos(points: number): number {
  let prev = 0;
  for (const [i, m] of MILESTONES.entries()) {
    if (points <= m.at) return (i + Math.max(0, points - prev) / (m.at - prev)) / MILESTONES.length;
    prev = m.at;
  }
  return 1;
}

/** Day 1 (16 Nov 2026) is a Monday, so weeks run Monday to Sunday. */
export const weekOf = (day: number) => Math.floor((day - 1) / 7);
export const daysLeft = (day: number) => 7 - ((((day - 1) % 7) + 7) % 7);
export const themeFor = (week: number) => THEMES[((week % THEMES.length) + THEMES.length) % THEMES.length];

/** Points a finished game adds to this week's track, and how many came from the theme. */
export function pointsFor(result: Result, theme: EventTheme): { points: number; bonus: number } {
  let points = 0;
  let bonus = 0;
  for (const b of result.boards) {
    if (!b.solved) continue;
    points += b.word.length;
    if (theme.doubles(b, result)) bonus += b.word.length;
  }
  return { points: points + bonus, bonus };
}

export interface EventState {
  week: number;
  points: number;
  /** Indexes into MILESTONES already claimed. */
  claimed: number[];
}

export const freshEvent = (week: number): EventState => ({ week, points: 0, claimed: [] });

/** This week's state, starting fresh when the week has rolled over. */
export const currentEvent = (state: EventState | null | undefined, day: number) =>
  state && state.week === weekOf(day) ? state : freshEvent(weekOf(day));

/** Milestones reached but not yet claimed. */
export const claimable = (state: EventState) =>
  MILESTONES.flatMap((m, i) => (state.points >= m.at && !state.claimed.includes(i) ? [i] : []));

/** A prize in words, for labels, tooltips and analytics. */
export function prizeText(p: Prize): string {
  if ('coins' in p) return `${p.coins} coins`;
  if ('lives' in p) return p.lives === 1 ? '1 life' : `${p.lives} lives`;
  return 'a streak shield';
}

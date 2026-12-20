import type { Minutes, Result } from './game';

/** A replay, a practice pace or a score-only goal from an older save/link. */
export interface RaceOpponent {
  label: string;
  solved: number;
  source: 'friend' | 'pace' | 'best' | 'player';
  /** Cumulative time in ms at each solve. Skips advance the clock, never the car. */
  splits?: number[];
}

/** A missing split makes the whole replay unreliable. Keep the final score instead. */
export function checkedSplits(splits: number[] | undefined, solved: number, limit: number): number[] | undefined {
  if (!solved) return [];
  if (!Array.isArray(splits) || splits.length !== solved) return undefined;
  return splits.every((at, i) => Number.isFinite(at) && at > (splits[i - 1] ?? 0) && at <= limit) ? splits : undefined;
}

export function raceSplits(result: Result): number[] {
  if (result.kind !== 'race' || !result.minutes) return [];
  const limit = Math.min(result.minutes * 60_000, result.elapsedMs ?? Infinity);
  const times = result.boards.filter(b => b.solved).map(b => b.at ?? NaN);
  return checkedSplits(times, times.length, limit) ?? [];
}

/** A daily benchmark everyone can chase offline. Its rhythm is independent of the words. */
export function racePace(minutes: Minutes, seed: string): RaceOpponent {
  let state = 1;
  for (const c of seed) state = (Math.imul(31, state) + c.charCodeAt(0)) >>> 0;
  const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  random();
  random(); // Diffuse a one-digit change between adjacent daily seeds.
  // A mix of short and long legs. Leave a little time after the final one to catch up.
  const solved = (minutes === 3 ? 4 : 7) + Math.floor(random() * 3);
  const finish = minutes * 60_000 * (0.88 + random() * 0.1);
  const legs = Array.from({ length: solved }, () => 0.7 + random() * 0.6);
  const scale = finish / legs.reduce((sum, leg) => sum + leg, 0);
  let elapsed = 0;
  const splits = legs.map((leg) => Math.round((elapsed += leg * scale)));
  return { source: 'pace', label: 'Pace car', solved, splits };
}

/**
 * The car glides between recorded solves. Only completed words count on the
 * scoreboard, so floor the distance for the live score. Without timing data
 * there's only a stationary target, never an invented replay.
 */
export function paceAt(opponent: RaceOpponent, elapsedMs: number, durationMs: number): number {
  const { solved } = opponent;
  const splits = checkedSplits(opponent.splits, solved, durationMs);
  if (!splits?.length) return solved;
  const now = Math.max(0, Math.min(elapsedMs, durationMs));
  const next = splits.findIndex((t) => t > now);
  if (next === -1) return solved;
  const prev = splits[next - 1] ?? 0;
  return next + (now - prev) / (splits[next] - prev);
}

import { dailySeed, scoreOf, type Result, type Challenge, type Minutes } from './game';
import { racePace, raceSplits, type RaceOpponent } from './racePace';
import { bestKey, type Saved } from './store';
import type { RaceField } from './raceChart';

// Static web and native builds stay local unless they explicitly ship with this service.
export const competitionEnabled = import.meta.env.VITE_COMPETITION === 'true';

export function opponentFor(saved: Saved, seed: string, minutes: Minutes, from: Challenge | null): RaceOpponent {
  if (from) return {
    label: from.name || 'Friend', source: from.random ? 'player' : 'friend',
    solved: from.solved, splits: from.splits,
  };
  const best = saved.best[bestKey('race', minutes)];
  if (best?.solved && !/^day\d+$/.test(seed)) {
    const splits = saved.raceSplits[minutes];
    return { label: 'Your best', source: 'best', solved: best.solved, splits: Array.isArray(splits) ? splits : undefined };
  }
  return racePace(minutes, seed);
}

export interface Standing {
  field: RaceField;
  opponent?: RaceOpponent;
}

export function recordOf(result: Result) {
  return { seed: result.seed, minutes: result.minutes, ...scoreOf(result), splits: raceSplits(result).map(Math.round) };
}

function validRecord(run: ReturnType<typeof recordOf>, day?: number) {
  if (!run || run.minutes !== 3 || typeof run.seed !== 'string') return false;
  const { seed, solved, guesses, splits } = run;
  if (day ? seed !== dailySeed('race', day) : !/^[a-z0-9]{6}$/.test(seed) || /^day\d+$/.test(seed)) return false;
  return Number.isInteger(solved) && solved >= (day ? 0 : 1) && solved <= 180 &&
    Number.isInteger(guesses) && guesses >= solved && guesses <= solved * 7 &&
    Array.isArray(splits) && splits.length === solved &&
    splits.every((ms, i) => Number.isInteger(ms) && ms > (splits[i - 1] ?? 0) && ms <= 180000);
}

export function eligibleSprint(result: Result) {
  return result.kind === 'race' && !result.daily && !result.endedEarly && validRecord(recordOf(result));
}

// Keep the competition ID out of challenge links, cloud saves and transfer codes.
// Create it only after a player chooses an online action.
function playerId() {
  const key = 'word-race-competition';
  const id = localStorage.getItem(key);
  if (id) return id;
  const created = crypto.randomUUID();
  localStorage.setItem(key, created);
  return created;
}

export class AlreadyPosted extends Error {}

async function request(body: object) {
  if (!competitionEnabled) throw new Error('Offline build');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch('/api/races', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal,
      body: JSON.stringify({ ...body, id: playerId() }),
    });
    if (response.status === 409) throw new AlreadyPosted();
    if (!response.ok) throw new Error('Race service unavailable');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Submit just the timed solves from a finished Daily. The first score sticks. */
export async function postDaily(result: Result): Promise<Standing> {
  const day = result.daily;
  const run = recordOf(result);
  if (!day || result.endedEarly || !validRecord(run, day)) throw new Error('Daily race required');
  const { rank, total, opponent } = await request({ action: 'daily', day, run });
  if (!Number.isInteger(rank) || !Number.isInteger(total) || rank < 1 || rank > total ||
      (opponent !== null && !validRecord(opponent, day))) throw new Error('Incomplete field');
  return {
    field: { rank, total },
    opponent: opponent ? { source: 'player', label: 'Top rival', solved: opponent.solved, splits: opponent.splits } : undefined,
  };
}

/** Matchmaking is asynchronous. Reading the pool never posts a score. */
export async function matchRace(result?: Result): Promise<Challenge | null> {
  if (result && !eligibleSprint(result)) throw new Error('Sprint required');
  const { opponent } = await request({ action: 'match', run: result && recordOf(result) });
  if (opponent === null) return null;
  if (!validRecord(opponent)) throw new Error('Incomplete replay');
  const { seed, solved, guesses, splits } = opponent;
  return { seed, solved, guesses, splits, kind: 'race', minutes: 3, name: 'Rival', random: true };
}

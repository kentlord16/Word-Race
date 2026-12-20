import { compareScores, nextWord, scoreOf, type Result } from './game';
import { raceSplits, type RaceOpponent } from './racePace';

export const DUEL_MINUTES = 3;
export type Players = [string, string];

interface Round {
  round: number;
  players: Players;
  seed: string;
}

export type DuelState =
  | { stage: 'setup'; players: Players; round: number; previousSeed?: string }
  | (Round & { stage: 'first' })
  | (Round & { stage: 'handoff' | 'second'; first: Result })
  | (Round & { stage: 'finish'; first: Result; second: Result });

export const INITIAL_DUEL: DuelState = { stage: 'setup', players: ['', ''], round: 1 };

type DuelAction =
  | { type: 'start'; players: Players; seed: string }
  | { type: 'done'; turn: 'first' | 'second'; result: Result }
  | { type: 'ready' }
  | { type: 'rematch' };

function names([a, b]: Players): Players {
  const first = a.trim() || 'Player 1';
  const second = b.trim() || 'Player 2';
  // Prefix duplicates so even a narrow, truncated chart key tells them apart.
  return first.toLowerCase() === second.toLowerCase() ? [`1 · ${first}`, `2 · ${second}`] : [first, second];
}

/** Both turns use a single seed. Even when a rematch rolls the same opener, deal a new one. */
function freshSeed(seed: string, round: number, previous?: string) {
  if (!previous) return seed;
  const opener = nextWord('race', previous, []);
  let fresh = seed + 'd' + round;
  for (let i = 1; nextWord('race', fresh, []) === opener; i++) fresh = seed + 'd' + round + 'x' + i;
  return fresh;
}

/** This match lives only in its screen. Neither turn enters single-player settlement. */
export function duelReducer(state: DuelState, action: DuelAction): DuelState {
  switch (action.type) {
    case 'start':
      if (state.stage !== 'setup') return state;
      return {
        stage: 'first', round: state.round, players: names(action.players),
        seed: freshSeed(action.seed, state.round, state.previousSeed),
      };
    case 'done': {
      const { result } = action;
      if (state.stage !== action.turn || result.kind !== 'race' || result.minutes !== DUEL_MINUTES || result.seed !== state.seed) return state;
      return state.stage === 'first'
        ? { ...state, stage: 'handoff', first: result }
        : { ...state, stage: 'finish', second: result };
    }
    case 'ready':
      return state.stage === 'handoff' ? { ...state, stage: 'second' } : state;
    case 'rematch':
      if (state.stage !== 'finish') return state;
      return {
        stage: 'setup', round: state.round + 1, previousSeed: state.seed,
        players: [state.players[1], state.players[0]],
      };
  }
}

/** The second player sees the first player's progress, never guesses or answer words. */
export function duelOpponent(label: string, result: Result): RaceOpponent {
  return { source: 'friend', label, solved: scoreOf(result).solved, splits: raceSplits(result) };
}

export function duelDecision(first: Result, second: Result) {
  const scores = [scoreOf(first), scoreOf(second)] as const;
  const comparison = compareScores(scores[0], scores[1]);
  const winner = comparison === 0 ? null : comparison > 0 ? 0 : 1;
  const margin = Math.abs(comparison);
  const sameWords = scores[0].solved === scores[1].solved;
  const reason = winner === null ? 'Equal word and guess counts'
    : sameWords ? `${margin} fewer ${margin === 1 ? 'guess' : 'guesses'} on solved words`
    : `By ${margin} ${margin === 1 ? 'word' : 'words'}`;
  return { scores, winner, reason };
}

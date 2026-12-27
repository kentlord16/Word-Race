// A small, device-only leaderboard from links the player accepts. No uploads,
// identifiers, answers, or changes to the daily attempt, wallet or online rank.
import { compareScores, DAILY_FLOORS, DAILY_RACE_MINUTES, dailySeed, decodeChallenge, type Challenge, type Kind, type Score } from './game';
import { checkedSplits } from './racePace';

const KEY = 'word-tower-daily-friends';
const LIMIT = 24;
export type Friend = Score & { name: string; splits?: number[] };
type Board = { day: number; tower: Friend[]; race: Friend[] };
const key = (name: string) => name.normalize('NFKC').trim().toLowerCase();
const empty = (day: number): Board => ({ day, tower: [], race: [] });

function valid(person: Friend, kind: Kind) {
  return person && typeof person.name === 'string' && person.name.length <= 16 && !!key(person.name)
    && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(person.name)
    && Number.isInteger(person.solved) && person.solved >= 0 && person.solved <= (kind === 'tower' ? DAILY_FLOORS : 300)
    && Number.isInteger(person.guesses) && person.guesses >= person.solved && person.guesses <= person.solved * 8;
}

function friendFrom(row: Friend, kind: Kind): Friend {
  const splits = kind === 'race' && row.solved && Array.isArray(row.splits)
    ? checkedSplits(row.splits, row.solved, DAILY_RACE_MINUTES * 60_000) : undefined;
  return { name: row.name.trim(), solved: row.solved, guesses: row.guesses, ...(splits && { splits }) };
}

export function readFriends(day: number): Board {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const board = empty(day);
    if (raw?.day !== day) return board;
    for (const kind of ['tower', 'race'] as const) {
      if (!Array.isArray(raw[kind])) continue;
      for (const row of raw[kind].slice(0, LIMIT)) {
        if (valid(row, kind) && !board[kind].some(f => key(f.name) === key(row.name))) {
          board[kind].push(friendFrom(row, kind));
        }
      }
    }
    return board;
  } catch { return empty(day); }
}

export function linkError(c: Challenge | null, kind: Kind, day: number, me: string) {
  if (!c || c.random || c.endless || c.kind !== kind || c.daily !== day || c.seed !== dailySeed(kind, day)
    || c.minutes !== (kind === 'tower' ? null : DAILY_RACE_MINUTES))
    return 'Use a link from today’s ' + (kind === 'tower' ? 'Tower.' : 'Race.');
  if (!valid(c, kind)) return 'Ask your friend to include a nickname.';
  if (key(c.name) === key(me)) return 'Use different nicknames to compare scores.';
  return '';
}

/** Accept the URL alone or the whole copied invitation. Never navigate to pasted URLs. */
export function pastedScore(input: string) {
  const first = input.trim().split('#').pop()?.split(/\s/)[0];
  return first ? decodeChallenge(first) : null;
}

export function saveFriend(c: Challenge | null, kind: Kind, day: number, me: string) {
  const error = linkError(c, kind, day, me);
  if (!c || error) return error;
  const board = readFriends(day);
  const list = board[kind];
  const prev = list.find(f => key(f.name) === key(c.name));
  const next = friendFrom(c, kind);
  const upgrade = prev && !prev.splits && next.splits && compareScores(prev, c) === 0;
  if (prev && !upgrade && compareScores(prev, c) >= 0) return 'That score or better is already here.';
  board[kind] = [next,
    ...list.filter(f => f !== prev)].slice(0, LIMIT);
  try { localStorage.setItem(KEY, JSON.stringify(board)); }
  catch { return 'Couldn’t save on this device.'; }
  return '';
}

export function friendRanks(mine: Score, friends: Friend[]) {
  const list = [{ name: 'You', mine: true, splits: undefined, ...mine }, ...friends.map(f => ({ ...f, mine: false }))]
    .sort((a, b) => compareScores(b, a));
  let rank = 1;
  return list.map((row, i) => {
    if (i && compareScores(row, list[i - 1]) !== 0) rank = i + 1;
    return { ...row, rank };
  });
}

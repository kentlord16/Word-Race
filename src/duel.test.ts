import { describe, expect, it } from 'vitest';
import { duelDecision, duelOpponent, duelReducer, INITIAL_DUEL, type DuelState } from './duel';
import { nextWord, type Result } from './game';

const first: Result = {
  kind: 'race', minutes: 3, seed: '4fzyo8', powers: [], elapsedMs: 180_000,
  boards: [
    { word: 'peach', solved: false, at: 5000, guesses: 2 },
    { word: 'apple', solved: true, at: 25_000, guesses: 2 },
  ],
  unfinished: 'lemon',
};
const second: Result = {
  ...first, boards: [{ word: 'peach', solved: true, at: 15_000, guesses: 3 }],
};

const start = (state: DuelState) => duelReducer(state, { type: 'start', players: state.players, seed: first.seed });
const ready = (state: DuelState) => duelReducer(state, { type: 'ready' });
const done = (state: DuelState, turn: 'first' | 'second', result: Result) => duelReducer(state, { type: 'done', turn, result });
const playing = start(INITIAL_DUEL);

describe('pass and play', () => {
  it('uses neutral names when blank and disambiguates duplicate nicknames', () => {
    expect(playing.players).toEqual(['Player 1', 'Player 2']);
    expect(start({ ...INITIAL_DUEL, players: [' Sam ', ' '] }).players).toEqual(['Sam', 'Player 2']);
    expect(start({ ...INITIAL_DUEL, players: ['Sam', 'sam'] }).players).toEqual(['1 · Sam', '2 · sam']);
  });

  it('requires the second player to start explicitly and rejects stale game callbacks', () => {
    expect(ready(playing)).toBe(playing);
    expect(done(playing, 'second', second)).toBe(playing);
    expect(done(playing, 'first', { ...first, seed: 'old' })).toBe(playing);
    expect(done(playing, 'first', { ...first, minutes: 5 })).toBe(playing);
    const pass = done(playing, 'first', first);
    expect(pass.stage).toBe('handoff');
    expect(done(pass, 'first', first)).toBe(pass);
    expect(done(pass, 'second', second)).toBe(pass);
    expect(start(pass)).toBe(pass);
    const turn = ready(pass);
    expect(turn).toMatchObject({ stage: 'second', seed: first.seed, first });
    expect(done(turn, 'second', second)).toMatchObject({ stage: 'finish', first, second });
  });

  it('feeds only completed solve times to the replay during the second turn', () => {
    expect(duelOpponent('Sam', first)).toEqual({ label: 'Sam', source: 'friend', solved: 1, splits: [25_000] });
  });

  it('uses total solves, then guesses on solved boards, never elapsed time', () => {
    expect(duelDecision(first, second)).toMatchObject({ winner: 0, reason: '1 fewer guess on solved words' });
    expect(duelDecision(second, first).winner).toBe(1);
    expect(duelDecision(first, { ...first, elapsedMs: 40_000, endedEarly: true }).winner).toBeNull();
    expect(duelDecision(first, { ...second, boards: [...second.boards, first.boards[1]] })).toMatchObject({ winner: 1, reason: 'By 1 word' });
  });

  it('rematches swap identities, drop both old results and change the opener even with the same random seed', () => {
    const finish = done(ready(done(playing, 'first', first)), 'second', second);
    const swapped = duelReducer(finish, { type: 'rematch' });
    expect(swapped).toEqual({ stage: 'setup', players: ['Player 2', 'Player 1'], round: 2, previousSeed: first.seed, wins: [0, 1] });
    const next = start(swapped);
    if (next.stage !== 'first') throw Error('Expected a fresh first turn');
    expect(nextWord('race', next.seed, [])).not.toBe(nextWord('race', first.seed, []));
    expect(done(next, 'first', first)).toBe(next);
  });

  it('keeps wins attached to each player when turns swap and does not count a draw', () => {
    const finish = done(ready(done(playing, 'first', first)), 'second', second);
    expect(finish.wins).toEqual([1, 0]);
    const round2 = start(duelReducer(finish, { type: 'rematch' }));
    if (round2.stage !== 'first') throw Error('Missing rematch');
    const draw = { ...first, seed: round2.seed };
    const tied = done(ready(done(round2, 'first', draw)), 'second', draw);
    expect(tied.wins).toEqual([0, 1]);
    const round3 = start(duelReducer(tied, { type: 'rematch' }));
    if (round3.stage !== 'first') throw Error('Missing third round');
    expect(round3.players).toEqual(playing.players);
    const third = done(ready(done(round3, 'first', { ...second, seed: round3.seed })),
      'second', { ...first, seed: round3.seed });
    expect(third.wins).toEqual([1, 1]);
    expect(done(third, 'second', { ...first, seed: round3.seed })).toBe(third);
  });

  it('starts a fresh series when another player joins', () => {
    const finish = done(ready(done(playing, 'first', first)), 'second', second);
    const rematch = duelReducer(finish, { type: 'rematch' });
    const next = duelReducer(rematch, { type: 'start', players: ['Sam', 'Player 1'], seed: 'new' });
    expect(next).toMatchObject({ round: 1, players: ['Sam', 'Player 1'], wins: [0, 0] });
    expect(finish.wins).toEqual([1, 0]);
  });
});

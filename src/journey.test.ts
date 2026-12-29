import { expect, it } from 'vitest';
import { dailyGoal, firstClimb, goalHeadline, showGoals, nextGoal, highlight } from './journey';
import { load } from './store';
import { NO_BOOST, type Result } from './game';

const boards = ['sun','moon','stars','planet','morning','mountain','adventure'].map(word => ({word, solved:true, guesses:3}));
const daily: Result = {kind:'tower', seed:'tower12', minutes:null, boards:boards.slice(0,4), powers:[], daily:12};

it('never blocks an incoming link, existing game, or return visit', () => {
  const fresh = load();
  expect(firstClimb(fresh,false)).toBeTruthy();
  expect(firstClimb(fresh,true)).toBeNull();
  expect(firstClimb({...fresh, games:1},false)).toBeNull();
  expect(firstClimb({...fresh, anytimeTower:{seed:'abc123',boards, guesses:[], powers:[],boost:NO_BOOST, challenge:null}},false)).toBeNull();
});
it('keeps goals quiet while learning', () => {
  expect([0,1,2,3,5,10].map(showGoals)).toEqual([false,false,false,true,true,true]);
});
it('offers one achievable extra floor only on fresh replays', () => {
  expect(nextGoal(daily,false)).toBe(5);
  expect(nextGoal({...daily,boards:boards.slice(0,6)},false)).toBe(7);
  expect(nextGoal(daily,true)).toBeUndefined();
  for(const extra of [{boards:[]},{boards},{endless:true},{level:4},{past:12},{gaveUp:true},{kind:'race' as const}])
    expect(nextGoal({...daily,...extra},false)).toBeUndefined();
});
it('leads with a personal win only on a partial climb that earned it', () => {
  expect(goalHeadline(daily, 4)).toBe('You reached your goal!');
  expect(goalHeadline({ ...daily, daily: undefined }, 3)).toBe('You beat your goal!');
  expect(goalHeadline(daily, 5)).toBeNull();
  expect(goalHeadline(daily)).toBeNull();
  for (const extra of [{ boards }, { gaveUp: true }, { endless: true }, { level: 2 }, { past: 2 }, { kind: 'race' as const }])
    expect(goalHeadline({ ...daily, ...extra }, 4)).toBeNull();
});
it('celebrates an actual achievement rather than a failed word', () => {
  expect(highlight(daily,4)).toContain('Goal reached');
  expect(highlight(daily,3)).toContain('1 floor higher');
  expect(highlight(daily,2)).toContain('2 floors higher');
  expect(highlight(daily,5)).toContain('6-letter');
  expect(highlight({...daily,boards:[{...boards[0],guesses:1}]})).toContain('SUN');
  expect(highlight({...daily,boards:[{...boards[0],solved:false,guesses:1}]})).toBeNull();
});

it('sets a Daily target only after a partial climb yesterday', () => {
  const day = { floors: 3, top: false, powers: 2 };
  expect(dailyGoal(day)).toBe(4);
  expect(dailyGoal({ ...day, floors: 6 })).toBe(7);
  expect(dailyGoal()).toBeUndefined();
  for (const changed of [{ floors: 0 }, { floors: 7 }, { top: true }, { shielded: true }]) {
    expect(dailyGoal({ ...day, ...changed })).toBeUndefined();
  }
});

it('celebrates a quick long solve after personal goals and first guesses', () => {
  const climb = { ...daily, boards: [
    { ...boards[4], guesses: 2 },
    { ...boards[5], guesses: 2 },
    boards[6],
    { ...boards[6], solved: false, guesses: 2 },
  ] };
  expect(highlight(climb)).toBe('MOUNTAIN in 2 guesses!');
  expect(highlight(climb, 3)).toContain('Goal reached');
  expect(highlight({ ...climb, boards: [{ ...boards[0], guesses: 1 }, ...climb.boards] })).toContain('SUN');
  expect(highlight({ ...climb, kind: 'race' })).toBeNull();
  expect(highlight({ ...daily, boards })).toBe('ADVENTURE in 3 guesses!');
  expect(climb.boards[0].word).toBe('morning');
});

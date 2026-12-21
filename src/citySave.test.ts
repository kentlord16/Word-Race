import { expect, it } from 'vitest';
import { NO_BOOST, type Result } from './game';
import { readCitySave } from './citySave';
import { firstClimb } from './journey';
import { settleGame } from './settlement';
import { load } from './store';

const held = { level: 1, words: 'v1', free: false, boosted: true, boards: [{word:'sun',guesses:1,solved:true}],
  guesses:['bell'], draft:'mo', powers:[], boost:NO_BOOST, hardBoard:true };
const city = { ...load().city, stake: 2, lives: 0, nextAt: 50000 };
const state = { ...load(), cityHeld:held, city, seenTutorial:true };
const win:Result = { kind:'tower', level:1, seed:'lvl1', minutes:null, boards:['sun','moon','stars'].map(word => ({word,solved:true,guesses:1})), floors:[3,4,5], powers:[], stars:3 };

it('preserves a paid level through the first visit, including the final life and any head start', () => {
  expect(readCitySave(JSON.parse(JSON.stringify(held)))).toEqual(held);
  expect(firstClimb(state, false)).toBe('city');
  expect(firstClimb(state, true)).toBeNull();
  expect(firstClimb({...state,games:1},false)).toBeNull();
});
it('rejects invalid levels, boards and malformed guesses without losing the rest of a save', () => {
  for (const change of [{level:0},{level:501},{boards:[{}]},{boards:[null]},{boost:{}},{guesses:['cat']},{free:'yes'}]) {
    expect(readCitySave({...held,...change})).toBeNull();
  }
});
it('settles only the active level, reinstituting the streak and refunding only a paid win', () => {
  const settle = (result:Result, free = false) => settleGame(state,result,null,22,1000,free).updated;
  expect(settle(win)).toMatchObject({cityHeld:null,city:{lives:1,streak:3,stake:0}});
  expect(settle(win,true).city.lives).toBe(0);
  expect(settle({...win,stars:0,boards:held.boards,gaveUp:true})).toMatchObject({cityHeld:null,city:{lives:0,streak:0,stake:0}});
  expect(settle({...win,level:undefined,daily:22}).cityHeld).toEqual(held);
});

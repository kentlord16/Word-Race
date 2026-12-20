import { expect, it } from 'vitest';
import { PlayClock } from './playClock';

it('leaves out count-in and pauses without dropping time on repeated visibility events', () => {
  const clock = new PlayClock();
  expect(clock.elapsed(1250)).toBe(0);
  clock.start(2250);
  clock.start(2260);
  clock.pause(5723.75);
  clock.pause(6023);
  expect(clock.elapsed(8260)).toBe(3473);
  clock.start(19000);
  expect(clock.elapsed(19000.25)).toBe(3474);
});

it('includes a final millisecond even when a frame lands late', () => {
  const clock = new PlayClock();
  clock.start(5000);
  expect(clock.elapsed(184999.9)).toBe(179999);
  clock.pause(185000);
  expect(clock.elapsed(200000)).toBe(180000);
});

it('restores a saved split without counting time spent outside the race', () => {
  const clock = new PlayClock(76321);
  expect(clock.elapsed(1000)).toBe(76321);
  clock.start(30000);
  expect(clock.elapsed(50000)).toBe(96321);
});

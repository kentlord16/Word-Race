import { describe, expect, it } from 'vitest';
import { EXPERIMENTS, armOf, armsOf } from './experiments';

describe('experiments', () => {
  it('puts an install in the same arm every time', () => {
    expect(armOf('abc123def456', 'first_game')).toBe(armOf('abc123def456', 'first_game'));
    expect(armsOf('abc123def456')).toEqual({ exp_first_game: armOf('abc123def456', 'first_game') });
  });

  it('splits installs roughly evenly', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      const arm = armOf(`id${i}x${(i * 7919).toString(36)}`, 'first_game');
      counts.set(arm, (counts.get(arm) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([...EXPERIMENTS.first_game].sort());
    for (const n of counts.values()) expect(n).toBeGreaterThan(850);
  });
});

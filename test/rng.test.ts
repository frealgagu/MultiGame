import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';

describe('seeded random generator', () => {
  it('gives the same sequence for the same seed (the same level is always the same puzzle)', () => {
    const a = createRng('sudoku#7'), b = createRng('sudoku#7');
    const seq = (r: ReturnType<typeof createRng>) => Array.from({ length: 20 }, () => r.next());
    expect(seq(a)).toEqual(seq(b));
  });

  it('gives different sequences for different seeds', () => {
    expect(createRng('sudoku#7').next()).not.toBe(createRng('sudoku#8').next());
  });

  it('stays within [0, 1)', () => {
    const r = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const x = r.next();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { check, makeLightUp, solveLightUp } from '../src/games/light-up';
import { fleetFor, makeFleet, solveFleet } from '../src/games/battleships';
import { crossing, makeTangle } from '../src/games/untangle';

describe('light up', () => {
  it('makes puzzles with one answer, which follows every rule', () => {
    for (const n of [6, 8, 10]) for (const d of [0, 1]) {
      const { grid, bulbs } = makeLightUp(createRng(`lu${n}${d}`), n, d);
      expect(check(grid, n, bulbs).solved).toBe(true);
      const out: boolean[] = [];
      expect(solveLightUp(grid, n, 2, out)).toBe(1);
      expect(out).toEqual(bulbs);
    }
  });
  it('spots lamps that see each other', () => {
    const W = -1;
    const grid = [W, W, W, W, W, W, W, W, W];
    const r = check(grid, 3, [true, false, true, false, false, false, false, false, false]);
    expect([...r.clash].sort()).toEqual([0, 2]);
    expect(r.solved).toBe(false);
  });
});

describe('battleships', () => {
  it('makes puzzles with one fleet that fits', () => {
    for (const n of [6, 7, 8, 9]) {
      const { ship, clues } = makeFleet(createRng('bs' + n), n, 0.5);
      expect(ship.filter(Boolean).length).toBe(fleetFor(n).reduce((a, b) => a + b, 0));
      const out: boolean[] = [];
      expect(solveFleet(n, fleetFor(n), clues, 2, out)).toBe(1);
      expect(out).toEqual(ship);
    }
  });
});

describe('untangle', () => {
  it('starts tangled and has a layout with no crossings', () => {
    for (const n of [6, 12, 22]) {
      const { edges, solved, start } = makeTangle(createRng('ut' + n), n, 1.8);
      expect(crossing(solved, edges).size).toBe(0);
      expect(crossing(start, edges).size).toBeGreaterThan(0);
    }
  });
});

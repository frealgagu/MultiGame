import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { GOLD, GRAY, LAVA, WATER, STONE, makePins, pull, react, solvePins, won, type PinState } from '../src/games/pull-pins';
import { DrawWorld, inkOf, makeDrawLevel } from '../src/games/draw-line';
import { makeCourse, shotsFrom, stepBall, type Course } from '../src/games/mini-golf';

const dFor = (level: number) => Math.min(1, level / 60);

describe('pull the pins', () => {
  it('reacts materials', () => {
    const c = [0, 0, 3, 4, 0];
    expect(react(c)).toBe(false);
    expect(c[STONE]).toBe(7);
    const g = [2, 3, 0, 0, 0];
    react(g);
    expect(g[GOLD]).toBe(5);
    expect(g[GRAY]).toBe(0);
    expect(react([1, 0, 1, 0, 0])).toBe(true);
  });
  it('drops contents through open pins', () => {
    const s: PinState = { tubes: [{ comps: [[0, 0, 3, 0, 0], [4, 0, 0, 0, 0]], open: [false, false] }], cup: [0, 0, 0, 0, 0], burnt: false };
    const safe = pull(s, 0, 1);
    expect(safe.cup[GOLD]).toBe(4);
    expect(won(safe)).toBe(true);
    expect(pull(s, 0, 0).burnt).toBe(true);
    expect(pull(safe, 0, 0).burnt).toBe(true);
    expect(s.tubes[0].comps[0][LAVA]).toBe(3);
    expect(WATER).toBe(3);
  });
  it('makes levels whose solution wins', () => {
    for (let level = 1; level <= 60; level++) {
      const s = makePins(createRng(`pull-pins#${level}`), dFor(level));
      const plan = solvePins(s)!;
      expect(plan).not.toBeNull();
      const end = plan.reduce((cur, [t, i]) => pull(cur, t, i), s);
      expect(won(end)).toBe(true);
    }
  });
});

describe('draw the line', () => {
  it('makes levels the stored line solves within the ink', () => {
    for (let level = 1; level <= 40; level++) {
      const lv = makeDrawLevel(createRng(`draw-line#${level}`), dFor(level));
      expect(new DrawWorld(lv, lv.solution).run()).toBe(true);
      expect(new DrawWorld(lv, []).run()).toBe(false);
      expect(inkOf(lv.solution)).toBeLessThanOrEqual(lv.ink);
    }
  });
});

describe('mini golf', () => {
  it('makes reachable courses', () => {
    for (let level = 1; level <= 60; level++) {
      const c = makeCourse(createRng(`mini-golf#${level}`), dFor(level));
      expect(c.par).toBeGreaterThanOrEqual(2);
      expect(shotsFrom(c, c.tee)).not.toBeNull();
    }
  });
  it('sinks a straight putt and stops a short one', () => {
    const c: Course = { walls: [], sand: [], water: [], tee: { x: 200, y: 500 }, hole: { x: 200, y: 300 }, par: 2 };
    const run = (v: number) => {
      const b = { p: { ...c.tee }, v: { x: 0, y: -v } };
      for (let n = 0; n < 5000; n++) { const r = stepBall(c, b); if (r !== 'roll') return r; }
      return 'roll';
    };
    expect(run(330)).toBe('sunk');
    expect(run(150)).toBe('stop');
  });
});

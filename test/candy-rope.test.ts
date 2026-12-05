import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { CANDY_R, World, makeLevel, play } from '../src/games/candy-rope';

describe('candy drop', () => {
  it('ropes hold the candy and a cut lets it fall', () => {
    const w = new World({ candy: { x: 200, y: 200 }, anchors: [{ x: 200, y: 50, len: 150 }] });
    for (let k = 0; k < 120; k++) w.step();
    expect(w.candy.y).toBeLessThan(215);
    w.cutRope(0);
    for (let k = 0; k < 60; k++) w.step();
    expect(w.candy.y).toBeGreaterThan(300);
  });

  it('every level has a winning plan that picks up all three stars', () => {
    for (let k = 0; k < 24; k++) {
      const d = (k % 12) / 11;
      const level = makeLevel(createRng('candy' + k), d);
      const out = play(level, level.plan);
      expect(out.won).toBe(true);
      for (const s of level.stars) expect(out.path.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < 22 + CANDY_R)).toBe(true);
      expect(level.anchors.length).toBe(d < 0.2 ? 1 : d < 0.55 ? 2 : 3);
    }
  });
});

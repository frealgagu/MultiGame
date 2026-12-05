import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { makePaintMaze, roll } from '../src/games/paint-maze';
import { completeCats } from '../src/games/cat-rooms';
import { generate } from '../src/games/queens';
import { DIRT, EMPTY, GH, GW, WATER, makeLevel, stepWater } from '../src/games/water-dig';

describe('paint maze', () => {
  it('replaying the carving rolls paints every floor square', () => {
    for (let k = 0; k < 40; k++) {
      const rng = createRng('pm' + k);
      const W = 6 + (k % 6), H = W + 3;
      const { floor, start, moves } = makePaintMaze(rng, W, H, 6 + k);
      const painted = new Set([start]);
      let pos = start;
      for (const m of moves) {
        const path = roll(floor, W, H, pos, m);
        expect(path.length).toBeGreaterThan(0);
        path.forEach((c) => painted.add(c));
        pos = path[path.length - 1];
      }
      expect(painted.size).toBe(floor.filter(Boolean).length);
      expect(painted.size).toBeGreaterThan(W);
    }
  });
});

describe('cat rooms', () => {
  it('finds a placement and rejects a cat that breaks every solution', () => {
    for (const n of [5, 7, 9]) {
      const room = generate(n, createRng('cats' + n));
      const sol = completeCats(n, room, new Array(n).fill(-1))!;
      expect(sol).not.toBeNull();
      expect(new Set(sol).size).toBe(n);
      expect(new Set(sol.map((c, r) => room[r * n + c])).size).toBe(n);
      sol.forEach((c, r) => r && expect(Math.abs(c - sol[r - 1])).toBeGreaterThan(1));
      // Two cats in the same column can never both be right.
      const fixed = new Array(n).fill(-1);
      fixed[0] = sol[0]; fixed[2] = sol[0];
      expect(completeCats(n, room, fixed)).toBeNull();
    }
  });
});

describe('dig the water', () => {
  it('never creates or loses water, and a dug channel fills the pipe', () => {
    for (const [k, d] of [0, 0.3, 0.6, 1].entries()) {
      const level = makeLevel(createRng('water' + k), d);
      const grid = level.grid;
      expect(level.target).toBeLessThanOrEqual(level.water);
      // Dig the shortest channel from the reservoir to the drain, moving only down or sideways.
      const prev = new Map<number, number>();
      const queue = [...grid.keys()].filter((i) => grid[i] === WATER);
      queue.forEach((i) => prev.set(i, -1));
      let end = -1;
      while (queue.length) {
        const i = queue.shift()!;
        if (level.drain[i]) { end = i; break; }
        const x = i % GW, y = Math.floor(i / GW);
        for (const [nx, ny] of [[x, y + 1], [x - 1, y], [x + 1, y]]) {
          if (nx < 0 || nx >= GW || ny >= GH) continue;
          const j = ny * GW + nx;
          if (prev.has(j) || grid[j] === 2) continue;
          prev.set(j, i);
          queue.push(j);
        }
      }
      expect(end).toBeGreaterThanOrEqual(0);
      for (let c = end; c >= 0; c = prev.get(c)!) if (grid[c] === DIRT) grid[c] = EMPTY;
      let drained = 0;
      const rng = createRng('steps' + k);
      for (let s = 0; s < 30000 && drained < level.target; s++) {
        drained += stepWater(grid, level.drain, () => rng.next());
        if (s % 50 === 0) expect(drained + grid.filter((v) => v === WATER).length).toBe(level.water);
      }
      expect(drained).toBeGreaterThanOrEqual(level.target);
    }
  });
});

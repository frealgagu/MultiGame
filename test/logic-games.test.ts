import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { brokenIneqs } from '../src/games/futoshiki';
import { killerConflicts, makeCages } from '../src/games/killer-sudoku';
import { solve } from '../src/games/sudoku';
import { countSolutions, generate as stars, starConflicts } from '../src/games/stars';
import { cellEdges, cluesFor, edgeEnds, isSingleLoop, region } from '../src/games/loop';

describe('futoshiki', () => {
  it('spots broken signs', () => {
    expect(brokenIneqs([1, 2, 3], [{ a: 0, b: 1 }, { a: 2, b: 1 }])).toEqual([{ a: 2, b: 1 }]);
  });
});

describe('killer sudoku', () => {
  it('makes cages that the solution satisfies', () => {
    for (let k = 0; k < 6; k++) {
      const shape = { n: 9, bw: 3, bh: 3 };
      const rng = createRng(`ks${k}`);
      const sol = new Array(81).fill(0);
      solve(new Array(81).fill(0), shape, 1, rng, sol);
      const cages = makeCages(rng, sol, 9, 4);
      expect(cages.flatMap((c) => c.cells).sort((a, b) => a - b)).toEqual([...Array(81).keys()]);
      expect(killerConflicts(sol, shape, cages).size).toBe(0);
      expect(cages.filter((c) => c.cells.length === 1).length).toBeLessThan(4);
    }
  });
});

describe('star battle', () => {
  it('builds regions whose hidden stars are a valid answer', () => {
    for (let n = 5; n <= 9; n++) {
      const { regions, stars: cols } = stars(createRng(`st${n}`), n);
      const marks = new Array(n * n).fill(0);
      cols.forEach((c, r) => (marks[r * n + c] = 2));
      expect(new Set(regions).size).toBe(n);
      expect(starConflicts(marks, regions, n).size).toBe(0);
      expect(countSolutions(regions, n)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('loop', () => {
  it('outlines a region with one closed loop that matches the clues', () => {
    for (let k = 0; k < 10; k++) {
      const w = 5 + (k % 3), h = 6;
      const inside = region(createRng(`lp${k}`), w, h, 0.5);
      const clues = cluesFor(inside, w, h);
      const total = (h + 1) * w + h * (w + 1);
      const lines = new Array(total).fill(false);
      // Mark the edges with exactly one inside neighbour.
      inside.forEach((v, i) => { if (v) cellEdges(w, h, i).forEach((e) => (lines[e] = !lines[e])); });
      expect(isSingleLoop(lines, w, h)).toBe(true);
      clues.forEach((c, i) => expect(cellEdges(w, h, i).filter((e) => lines[e]).length).toBe(c));
      expect(edgeEnds(w, h, 0)).toEqual([0, 1]);
    }
  });
});

describe('lights out hint', () => {
  it('finds presses that turn every light off', async () => {
    const { solvePresses } = await import('../src/games/lights-out');
    for (const n of [3, 4, 5, 6]) {
      const on = Array.from({ length: n * n }, () => false);
      // Scramble from solved so it is always solvable.
      const press = (i: number) => {
        const x = i % n, y = Math.floor(i / n);
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < n && ny < n) on[ny * n + nx] = !on[ny * n + nx];
        }
      };
      [1, n + 2, n * n - 1].forEach(press);
      const plan = solvePresses(on, n)!;
      expect(plan).not.toBeNull();
      plan.forEach((p, i) => p && press(i));
      expect(on.some(Boolean)).toBe(false);
    }
  });
});

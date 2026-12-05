import { describe, expect, it } from 'vitest';
import { cellsAt, fitsGate, generate as colorGates, reachable } from '../src/games/color-gates';
import { cluster, floating } from '../src/games/bubbles';
import { bounce, closest } from '../src/games/pinball';
import { createRng } from '../src/core/rng';
import { carCells, exitPath, generate as carEscape } from '../src/games/car-escape';
import { cellsOf, clearLines, PIECES } from '../src/games/falling-blocks';
import { accepts, sorted } from '../src/games/parking';
import { makePuzzle, spellable } from '../src/games/word-wheel';
import { generate as yarn, solvable, take } from '../src/games/yarn';
import { wheelWords } from '../src/data/wheel-words';
import type { Lang } from '../src/core/types';

describe('car escape', () => {
  it('can always be cleared by driving the cars out in reverse order', () => {
    for (let s = 0; s < 20; s++) {
      const n = 5 + (s % 5);
      const cars = carEscape(createRng(`car${s}`), n, Math.round(n * n * 0.3));
      expect(cars.length).toBeGreaterThan(3);
      const occ = new Set(cars.flatMap((c) => carCells(c).map(([x, y]) => `${x},${y}`)));
      for (const c of [...cars].reverse()) {
        expect(exitPath(c, n).some(([x, y]) => occ.has(`${x},${y}`))).toBe(false);
        carCells(c).forEach(([x, y]) => occ.delete(`${x},${y}`));
      }
    }
  });
});

describe('yarn sort', () => {
  it('generates boards that can be cleared', () => {
    for (let s = 0; s < 10; s++) {
      const traySize = 5;
      const st = yarn(createRng(`yarn${s}`), 4 + (s % 3), 1 + (s % 2), 5, 3, traySize);
      expect(solvable(st, traySize)).toBe(true);
    }
  });
  it('puts threads on matching spools or the tray', () => {
    const s = { cols: [[0], [1]], tray: [], spools: [{ color: 0, filled: 0 }], queue: [] as number[] };
    expect(take(s, 0, 2)).toBe(true);
    expect(s.spools[0].filled).toBe(1);
    expect(take(s, 1, 2)).toBe(true);
    expect(s.tray).toEqual([1]);
    expect(take(s, 1, 2)).toBe(false);
  });
});

describe('parking sort', () => {
  it('accepts cars on empty bays or behind the same color', () => {
    expect(accepts([], 2)).toBe(true);
    expect(accepts([1, 2], 2)).toBe(true);
    expect(accepts([1, 2], 1)).toBe(false);
    expect(accepts([2, 2, 2, 2], 2)).toBe(false);
    expect(sorted([[1, 1, 1, 1], [], [0, 0, 0, 0]])).toBe(true);
    expect(sorted([[1, 1, 1], [1]])).toBe(false);
  });
});

describe('falling blocks', () => {
  it('turns pieces without changing their size', () => {
    PIECES.forEach((_, p) => {
      for (let r = 0; r < 4; r++) expect(new Set(cellsOf(p, r).map(([x, y]) => `${x},${y}`)).size).toBe(4);
      expect(cellsOf(p, 4)).toEqual(cellsOf(p, 0));
    });
  });
  it('clears full rows', () => {
    const grid = Array.from({ length: 20 }, () => new Array(10).fill(-1));
    grid[19].fill(1);
    grid[18].fill(2);
    grid[17][0] = 3;
    expect(clearLines(grid)).toBe(2);
    expect(grid[19][0]).toBe(3);
    expect(grid.length).toBe(20);
  });
});

describe('word wheel', () => {
  it('has clean word lists', () => {
    for (const lang of ['en', 'es', 'fr', 'pt'] as Lang[]) {
      const words = wheelWords(lang);
      expect(words.length).toBeGreaterThan(200);
      words.forEach((w) => expect(w).toMatch(/^[A-ZÑ]{3,8}$/));
    }
  });
  it('builds puzzles whose words all come from the wheel', () => {
    for (const lang of ['en', 'es', 'fr', 'pt'] as Lang[]) {
      for (const wheel of [5, 6, 7]) {
        const { letters, placed } = makePuzzle(createRng(`ww${lang}${wheel}`), lang, wheel, 5);
        expect(letters.length).toBe(wheel);
        expect(placed.length).toBeGreaterThanOrEqual(3);
        const pool = new Map<string, number>();
        letters.forEach((ch) => pool.set(ch, (pool.get(ch) ?? 0) + 1));
        placed.forEach((p) => expect(spellable(p.entry.word, pool)).toBe(true));
      }
    }
  });
});

describe('color gates', () => {
  it('builds boards that can be cleared one block at a time', () => {
    for (let s = 0; s < 20; s++) {
      const n = 4 + (s % 5);
      const { gates, blocks } = colorGates(createRng(`cg${s}`), n, Math.min(2 + (s % 6), 2 * n - 2), 0.7, 4);
      expect(blocks.length).toBeGreaterThan(1);
      const left = blocks.slice();
      // Blocks come out first to last; each one must reach its gate past the ones still on the board.
      while (left.length) {
        const b = left.shift()!;
        const occ = new Set(left.flatMap((o) => cellsAt(o).map(([x, y]) => `${x},${y}`)));
        const spots = [...reachable(b, b.x, b.y, occ, n).keys()].map((k) => k.split(',').map(Number));
        expect(spots.some(([x, y]) => gates.some((g) => fitsGate(b, x, y, g, n)))).toBe(true);
      }
    }
  });
});

describe('bubble shooter', () => {
  it('finds same-colored groups and loose bubbles', () => {
    const grid = { shift: 0, rows: [[0, 0, 1, -1, -1, -1, -1, -1, -1, -1], [-1, 0, -1, -1, -1, -1, -1, -1, -1, -1], [-1, 2, -1, -1, -1, -1, -1, -1, -1, -1]] };
    expect(cluster(grid, 0, 0).length).toBe(3);
    grid.rows[0][0] = grid.rows[0][1] = grid.rows[1][1] = -1;
    expect(floating(grid)).toEqual([[2, 1]]);
  });
});

describe('pinball', () => {
  it('bounces off moving surfaces', () => {
    expect(bounce({ x: 0, y: 100 }, { x: 0, y: -1 }, { x: 0, y: 0 }, 0.5)).toEqual({ x: 0, y: -50 });
    expect(bounce({ x: 0, y: -100 }, { x: 0, y: -1 }, { x: 0, y: 0 }, 0.5)).toEqual({ x: 0, y: -100 });
    expect(bounce({ x: 0, y: 0 }, { x: 0, y: -1 }, { x: 0, y: -300 }, 0).y).toBe(-300);
    expect(closest({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toEqual({ x: 5, y: 0 });
  });
});

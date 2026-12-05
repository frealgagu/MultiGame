import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { COLS, ROWS, drop, emptyGrid } from '../src/games/number-drop';
import { GAP, angleGap, makeLog } from '../src/games/knife-throw';
import { CLEAR, RADIUS, hexCells, hexNeighbors, resolve, topRun, type Stack } from '../src/games/hexa-stacks';

describe('number drop', () => {
  it('stacks without merging when values differ', () => {
    const g = emptyGrid();
    expect(drop(g, 0, 2)).toBe(0);
    expect(drop(g, 0, 4)).toBe(0);
    expect(g[0].slice(0, 2)).toEqual([2, 4]);
  });
  it('merges equal blocks and chains', () => {
    const g = emptyGrid();
    drop(g, 0, 4);
    drop(g, 0, 2);
    // 2 on 2 makes 4, which then merges with the 4 below into 8.
    const s = drop(g, 0, 2);
    expect(g[0][0]).toBe(8);
    expect(g[0][1]).toBe(0);
    expect(s).toBe(12);
  });
  it('doubles once per neighbor joined', () => {
    const g = emptyGrid();
    drop(g, 0, 2);
    drop(g, 2, 2);
    drop(g, 1, 2);
    expect(g[1][0]).toBe(8);
    expect(g[0][0] + g[2][0]).toBe(0);
  });
  it('reports a full column', () => {
    const g = emptyGrid();
    for (let r = 0; r < ROWS; r++) drop(g, 0, r % 2 ? 2 : 4);
    expect(drop(g, 0, 8)).toBe(-1);
    expect(COLS).toBe(5);
  });
});

describe('knife throw', () => {
  it('keeps knives on the log apart and leaves room for every knife', () => {
    for (let level = 1; level <= 100; level++) {
      const d = Math.min(1, level / 100);
      const { stuck, apples, knives } = makeLog(createRng(`knife-throw#${level}`), d);
      for (let i = 0; i < stuck.length; i++) for (let j = i + 1; j < stuck.length; j++) expect(angleGap(stuck[i], stuck[j])).toBeGreaterThan(GAP);
      for (const a of apples) for (const s of stuck) expect(angleGap(a, s)).toBeGreaterThan(GAP);
      expect(knives).toBeGreaterThan(0);
      expect((stuck.length + knives) * GAP * 1.6).toBeLessThanOrEqual(Math.PI * 2 + 1e-9);
    }
  });
});

describe('hexa stacks', () => {
  const cells = hexCells(RADIUS);
  const nb = hexNeighbors(cells);
  it('builds a hex board', () => {
    expect(cells.length).toBe(37);
    expect(Math.max(...nb.map((n) => n.length))).toBe(6);
  });
  it('slides matching tops together and clears ten', () => {
    const board: (Stack | null)[] = cells.map(() => null);
    const c = cells.findIndex(([q, r]) => q === 0 && r === 0);
    const [a, b] = nb[c];
    board[a] = [1, 0, 0, 0, 0];
    board[b] = [0, 0, 0, 0];
    board[c] = [2, 0, 0];
    expect(resolve(board, nb, c)).toBe(CLEAR);
    expect(board[a]).toEqual([1]);
    expect(board[b]).toBeNull();
    expect(board[c]).toEqual([2]);
    expect(topRun([3, 1, 1])).toBe(2);
  });
});

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { cageOk } from '../src/games/calcudoku';
import { makeChain } from '../src/games/chain-math';
import { marks } from '../src/games/guess-word';
import { whiteConnected } from '../src/games/hitori';
import { fewestSlides, slide } from '../src/games/ice-slide';
import { generate as kakuro } from '../src/games/kakuro';
import { latinConflicts, latinSquare } from '../src/games/latin';
import { visible } from '../src/games/skyscrapers';
import { isRun } from '../src/games/spider';
import { tentsMatch } from '../src/games/tents';

describe('latin squares', () => {
  it('have every number once per row and column', () => {
    for (const n of [4, 5, 6, 7, 9]) {
      const sq = latinSquare(createRng(`latin${n}`), n);
      expect(latinConflicts(sq, n).size).toBe(0);
      expect(new Set(sq)).toEqual(new Set(Array.from({ length: n }, (_, i) => i + 1)));
    }
  });
  it('report repeated values', () => {
    expect([...latinConflicts([1, 1, 2, 0], 2)].sort()).toEqual([0, 1]);
    expect(latinConflicts([1, 1, 2, 0], 2, (i) => i === 1).size).toBe(0);
  });
});

describe('guess the word', () => {
  const m = (g: string, w: string) => marks([...g], [...w]).join(' ');
  it('marks right, misplaced and missing letters', () => {
    expect(m('CRANE', 'CRANE')).toBe('hit hit hit hit hit');
    expect(m('ABCDE', 'EDCBA')).toBe('near near hit near near');
    expect(m('XYZZY', 'ABCDE')).toBe('miss miss miss miss miss');
  });
  it('does not count a repeated letter more times than it appears', () => {
    expect(m('LLAMA', 'HELLO')).toBe('near near miss miss miss');
    expect(m('EEEEE', 'HELLO')).toBe('miss hit miss miss miss');
  });
});

describe('calcudoku cages', () => {
  it('check every operation', () => {
    expect(cageOk([3], '', 3)).toBe(true);
    expect(cageOk([1, 2, 4], '+', 7)).toBe(true);
    expect(cageOk([2, 3, 4], '×', 24)).toBe(true);
    expect(cageOk([2, 5], '−', 3)).toBe(true);
    expect(cageOk([5, 2], '−', 3)).toBe(true);
    expect(cageOk([2, 6], '÷', 3)).toBe(true);
    expect(cageOk([6, 2], '÷', 2)).toBe(false);
  });
});

describe('kakuro', () => {
  it('builds runs whose sums match their distinct digits', () => {
    for (const N of [5, 7, 9]) {
      const p = kakuro(createRng(`kakuro${N}`), N, 0.75);
      expect(p.runs.length).toBeGreaterThan(2);
      for (const r of p.runs) {
        const vals = r.cells.map((c) => p.solution[c]);
        expect(new Set(vals).size).toBe(vals.length);
        expect(vals.every((v) => v >= 1 && v <= 9)).toBe(true);
        expect(vals.reduce((s, v) => s + v, 0)).toBe(r.sum);
      }
      p.white.forEach((w, i) => expect(!!p.solution[i]).toBe(w));
    }
  });
});

describe('skyscrapers', () => {
  it('counts the buildings seen from one side', () => {
    expect(visible([1, 2, 3, 4])).toBe(4);
    expect(visible([4, 3, 2, 1])).toBe(1);
    expect(visible([2, 1, 4, 3])).toBe(2);
  });
});

describe('tents', () => {
  it('needs one tree per tent', () => {
    const adj = (a: number, b: number) => Math.abs(a - b) === 1;
    expect(tentsMatch([1, 3], [2, 4], adj)).toBe(true);
    expect(tentsMatch([1, 3], [2, 2], adj)).toBe(false);
    expect(tentsMatch([1], [2, 4], adj)).toBe(false);
  });
});

describe('hitori', () => {
  it('checks that the white squares stay connected', () => {
    expect(whiteConnected([false, true, false, false], 2)).toBe(true);
    expect(whiteConnected([false, true, true, false], 2)).toBe(false);
  });
});

describe('ice slide', () => {
  // 3×3 with a rock in the middle.
  const rock = [false, false, false, false, true, false, false, false, false];
  it('slides until a rock or the edge, and stops on the goal', () => {
    expect(slide(rock, 3, 3, 0, [1, 0], -1)).toBe(2);
    expect(slide(rock, 3, 3, 1, [0, 1], -1)).toBe(1);
    expect(slide(rock, 3, 3, 0, [1, 0], 1)).toBe(1);
  });
  it('finds the fewest slides', () => {
    expect(fewestSlides(rock, 3, 3, 0, 8)).toBe(2);
    expect(fewestSlides(rock, 3, 3, 0, 0)).toBe(0);
  });
});

describe('spider', () => {
  it('only moves same-suit descending runs', () => {
    const c = (suit: number, rank: number, up = true) => ({ suit, rank, up });
    expect(isRun([c(0, 9), c(0, 8), c(0, 7)], 0)).toBe(true);
    expect(isRun([c(0, 9), c(1, 8)], 0)).toBe(false);
    expect(isRun([c(0, 9, false), c(0, 8)], 0)).toBe(false);
    expect(isRun([c(0, 9, false), c(0, 8)], 1)).toBe(true);
  });
});

describe('mental chain', () => {
  it('keeps every step between 1 and 99 and gets the result right', () => {
    const rng = createRng('chain');
    for (let k = 0; k < 200; k++) {
      const { start, ops, result } = makeChain(rng, 2 + (k % 8), k % 2 === 0);
      let v = start;
      for (const op of ops) {
        const [o, n] = op.split(' ');
        v = o === '+' ? v + +n : o === '−' ? v - +n : o === '×' ? v * +n : v / +n;
        expect(Number.isInteger(v) && v >= 1 && v <= 99, `${start} ${ops.join(' ')}`).toBe(true);
      }
      expect(v).toBe(result);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import * as rv from '../src/games/reversi';
import * as c4 from '../src/games/connect-four';
import * as ck from '../src/games/checkers';
import * as dm from '../src/games/dominoes';
import * as sl from '../src/games/snakes-ladders';

describe('reversi', () => {
  it('starts with four moves that each flip one disc', () => {
    const b = rv.initial();
    const moves = rv.movesFor(b, 1);
    expect(moves.length).toBe(4);
    moves.forEach((m) => expect(rv.flips(b, m, 1).length).toBe(1));
  });
  it('plays whole games without breaking the rules', () => {
    const rng = createRng('rv');
    let b = rv.initial();
    for (let turn = 0; turn < 70; turn++) {
      const who = (turn % 2 ? 2 : 1) as rv.Disc;
      const moves = rv.movesFor(b, who);
      if (!moves.length) continue;
      const m = who === 2 ? rv.bestMove(b, 3, rng) : rng.pick(moves);
      expect(moves).toContain(m);
      b = rv.play(b, m, who);
    }
    expect(b.filter(Boolean).length).toBeGreaterThan(40);
  });
});

describe('four in a row', () => {
  it('finds lines and blocks a threat', () => {
    const b: number[] = new Array(42).fill(0);
    [35, 36, 37].forEach((i) => (b[i] = 1));
    expect(c4.winLine(b, 1)).toBeNull();
    expect(c4.bestColumn(b, 2, createRng('c4'))).toBe(3);
    b[38] = 1;
    expect(c4.winLine(b, 1)).toEqual([35, 36, 37, 38]);
  });
  it('thinks fast enough at the deepest level', () => {
    const b: number[] = new Array(42).fill(0);
    const t = performance.now();
    c4.bestColumn(b, 6, createRng('x'));
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('checkers', () => {
  it('forces captures and chains jumps', () => {
    const b: number[] = new Array(64).fill(0);
    b[7 * 8 + 0] = 1; b[6 * 8 + 1] = 2; b[4 * 8 + 3] = 2;
    const moves = ck.legalMoves(b, 1);
    expect(moves.length).toBe(1);
    expect(moves[0].captured.length).toBe(2);
    expect(ck.apply(b, moves[0]).filter((p) => p === 2).length).toBe(0);
  });
  it('plays a full game quickly', () => {
    const rng = createRng('ck');
    let b = ck.initial();
    const t = performance.now();
    for (let turn = 0; turn < 60; turn++) {
      const m = ck.bestMove(b, turn % 2 ? 5 : 1, rng, 0, turn % 2 ? 2 : 1);
      if (!m) break;
      b = ck.apply(b, m);
    }
    expect(performance.now() - t).toBeLessThan(8000);
  });
});

describe('dominoes', () => {
  it('matches the ends of the line', () => {
    expect(dm.fullSet().length).toBe(28);
    let chain = dm.place([], [3, 5], 'R');
    expect(dm.sidesFor(chain, [5, 6])).toEqual(['R']);
    chain = dm.place(chain, [6, 5], 'R');
    expect(chain).toEqual([[3, 5], [5, 6]]);
    chain = dm.place(chain, [3, 2], 'L');
    expect(chain[0]).toEqual([2, 3]);
    expect(dm.choose(chain, [[1, 1]], new Set(), true, createRng('d'))).toBeNull();
  });
});

describe('snakes and ladders', () => {
  it('builds boards whose jumps never share or chain squares', () => {
    for (let level = 1; level <= 200; level++) {
      const d = Math.min(1, level / 60);
      const jumps = sl.makeJumps(createRng(`sl#${level}`), d);
      const ends = jumps.flatMap((j) => [j.from, j.to]);
      expect(new Set(ends).size).toBe(ends.length);
      for (const j of jumps) {
        expect(j.from).toBeGreaterThan(1);
        expect(j.from).toBeLessThan(100);
        expect(j.to).toBeGreaterThan(1);
        expect(j.to).toBeLessThan(100);
      }
      expect(jumps.filter((j) => j.to > j.from).length).toBeGreaterThanOrEqual(4);
      expect(jumps.filter((j) => j.to < j.from).length).toBeGreaterThanOrEqual(5);
    }
  });
  it('bounces back past 100 and follows ladders and snakes', () => {
    const jumps = [{ from: 4, to: 25 }, { from: 98, to: 60 }];
    expect(sl.moveTo(1, 3, jumps)).toEqual({ walk: 4, end: 25 });
    expect(sl.moveTo(96, 6, jumps)).toEqual({ walk: 98, end: 60 });
    expect(sl.moveTo(97, 3, jumps)).toEqual({ walk: 100, end: 100 });
  });
  it('games always end', () => {
    const rng = createRng('sl-play');
    for (let n = 0; n < 200; n++) {
      const jumps = sl.makeJumps(rng, rng.next());
      const pos = [0, 0];
      let turns = 0;
      while (!pos.includes(100) && turns < 5000) { const w = turns++ % 2; pos[w] = sl.moveTo(pos[w], rng.int(1, 6), jumps).end; }
      expect(pos).toContain(100);
    }
  });
});

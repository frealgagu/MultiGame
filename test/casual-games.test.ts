import { describe, expect, it } from 'vitest';
import { difficultyFor } from '../src/core/difficulty';
import { createRng } from '../src/core/rng';
import { canFly, makeArrows } from '../src/games/arrows-out';
import { isWon, makeScrews, solveScrews, startState, takeOut } from '../src/games/screws';
import { flood, floodPlan, isFlooded, makeFlood } from '../src/games/flood';
import { makePicture } from '../src/games/paint-numbers';
import { fits, grown, makeYard } from '../src/games/hole';
import { hoopAt, makeShots, stepBall } from '../src/games/basketball';
import { HOLE, RED, SOLID, frontSector, makeTower } from '../src/games/spiral-tower';
import { heightOf, makeGlasses, volumeAt } from '../src/games/fill-glass';
import { N, fitsAnywhere, settle, spots } from '../src/games/dice-merge';
import { area, makeCuts, split } from '../src/games/exact-cut';

const LEVELS = [1, 5, 10, 13, 17, 20, 35, 59, 60];
const dOf = (lv: number) => difficultyFor(lv).d;

describe('arrows out', () => {
  it('builds boards that can be cleared', () => {
    for (const lv of LEVELS) {
      const n = 4 + (lv % 6);
      const g = makeArrows(createRng(`arrows-out#${lv}`), n, 0.55 + dOf(lv) * 0.4);
      expect(g.filter((v) => v >= 0).length).toBeGreaterThan(n);
      for (let moved = true; moved;) {
        moved = false;
        g.forEach((v, i) => { if (v >= 0 && canFly(g, n, i)) { g[i] = -1; moved = true; } });
      }
      expect(g.every((v) => v < 0), `level ${lv}`).toBe(true);
    }
  });
});

describe('screws', () => {
  it('builds levels whose solution clears every plate', () => {
    for (const lv of LEVELS) {
      const l = makeScrews(createRng(`screws#${lv}`), dOf(lv));
      expect(l.screws.length % 3).toBe(0);
      const plan = solveScrews(l, startState(l))!;
      const end = plan.reduce((s, i) => takeOut(l, s, i), startState(l));
      expect(isWon(end), `level ${lv}`).toBe(true);
    }
  });
  it('loses when the spare slots overflow', () => {
    const l = { cols: 5, rows: 7, plates: [{ x: 0, y: 0, w: 5, h: 1 }], screws: [0, 1, 2, 3, 4, 5].map((x) => ({ plate: 0, x: x % 5, y: Math.floor(x / 5), color: x < 3 ? 2 : 0 })), queue: [0, 1, 2], spare: 1 };
    let s = startState(l);
    s = takeOut(l, s, 0);
    expect(s.lost).toBe(false);
    s = takeOut(l, s, 1);
    expect(s.lost).toBe(true);
  });
});

describe('flood it', () => {
  it('leaves enough moves for a known way to fill the board', () => {
    for (const lv of LEVELS) {
      const f = makeFlood(createRng(`flood#${lv}`), dOf(lv));
      let g = f.grid;
      const plan = floodPlan(g, f.n, f.colors);
      for (const c of plan) g = flood(g, f.n, c);
      expect(isFlooded(g)).toBe(true);
      expect(plan.length).toBeLessThanOrEqual(f.moves);
    }
  });
});

describe('paint by numbers', () => {
  it('makes complete pictures with several colors', () => {
    for (let lv = 1; lv <= 40; lv++) {
      const p = makePicture(createRng(`paint-numbers#${lv}`), lv, dOf(lv));
      expect(p.cells.length).toBe(p.w * p.h);
      expect(p.cells.every((v) => !!p.palette[v])).toBe(true);
      expect(new Set(p.cells).size).toBeGreaterThan(1);
    }
  });
});

describe('hungry hole', () => {
  it('grows big enough to swallow everything, smallest first', () => {
    for (const lv of LEVELS) {
      const { things, growth, time } = makeYard(createRng(`hole#${lv}`), dOf(lv));
      const sizes = things.map((t) => t.r).sort((a, b) => a - b);
      sizes.forEach((r, i) => expect(fits(r, grown(sizes.slice(0, i), growth)), `level ${lv}`).toBe(true));
      expect(time).toBeGreaterThan(5);
    }
  });
});

describe('basketball', () => {
  it('every hoop can be scored with some throw', () => {
    for (const lv of LEVELS) {
      if (![1, 20, 60].includes(lv)) continue;
      for (const hp of makeShots(createRng(`basketball#${lv}`), dOf(lv), 4)) {
        let scored = false;
        for (let ang = -Math.PI * 0.95; ang < -Math.PI * 0.05 && !scored; ang += 0.02) {
          for (let speed = 600; speed <= 1500 && !scored; speed += 25) {
            const b = { x: 200, y: 540, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed };
            for (let t = 0; t < 3 && !scored; t += 1 / 240) {
              const hoop = hoopAt(hp, t);
              if (stepBall(b, hoop, hoop.x > 200 ? 1 : -1, 1 / 240)) scored = true;
            }
          }
        }
        expect(scored, `level ${lv}`).toBe(true);
      }
    }
  }, 60000);
});

describe('spiral tower', () => {
  it('has a hole on every floor and a solid finish', () => {
    for (const lv of LEVELS) {
      const floors = makeTower(createRng(`spiral-tower#${lv}`), dOf(lv));
      floors.slice(0, -1).forEach((f) => expect(f.includes(HOLE)).toBe(true));
      expect(floors[floors.length - 1].every((v) => v === SOLID)).toBe(true);
      expect(floors[0].includes(RED)).toBe(false);
      floors.slice(0, -1).forEach((f, i) => f.forEach((v, k) => { if (v === HOLE) expect(floors[i + 1][k]).not.toBe(RED); }));
    }
    expect(frontSector(0)).toBe(3);
  });
});

describe('fill the glass', () => {
  it('maps volume to height both ways', () => {
    for (let shape = 0; shape < 5; shape++) {
      expect(volumeAt(shape, 1)).toBeCloseTo(1, 5);
      expect(heightOf(shape, volumeAt(shape, 0.6))).toBeCloseTo(0.6, 3);
    }
  });
  it('makes bands inside the glass', () => {
    for (const lv of LEVELS) {
      for (const gl of makeGlasses(createRng(`fill-glass#${lv}`), dOf(lv))) {
        expect(gl.low).toBeGreaterThan(0.2);
        expect(gl.high).toBeLessThan(1);
        expect(gl.speed).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('dice merge', () => {
  it('merges three equal dice into a higher one', () => {
    const b = new Array(N * N).fill(0);
    b[0] = 2; b[1] = 2; b[5] = 2;
    expect(settle(b, [5])).toBeGreaterThan(0);
    expect(b[5]).toBe(3);
    expect(b[0] + b[1]).toBe(0);
  });
  it('chains merges and clears around three sixes', () => {
    const b = new Array(N * N).fill(0);
    b[0] = 3; b[1] = 3; b[7] = 4; b[8] = 4; b[2] = 3;
    settle(b, [2]);
    expect(b[2]).toBe(5);
    expect(b[7] + b[8] + b[0] + b[1]).toBe(0);
    const c = new Array(N * N).fill(0);
    c[12] = 6; c[13] = 6; c[11] = 6; c[6] = 1;
    settle(c, [12]);
    expect(c.every((v) => v === 0)).toBe(true);
  });
  it('knows where pieces fit', () => {
    const b = new Array(N * N).fill(1);
    b[24] = 0;
    expect(fitsAnywhere(b, { dice: [2], dir: 0 })).toBe(true);
    expect(fitsAnywhere(b, { dice: [2, 3], dir: 0 })).toBe(false);
    expect(spots(new Array(N * N).fill(0), { dice: [1, 2], dir: 0 }, 4)).toBeNull();
  });
});

describe('exact cut', () => {
  it('splits shapes into shares that add up to 100', () => {
    const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    expect(area(square)).toBe(10000);
    const [a, b] = split(square, { x: 25, y: -10 }, { x: 25, y: 110 });
    expect(Math.min(a, b)).toBeCloseTo(25, 5);
    for (const lv of LEVELS) {
      for (const cut of makeCuts(createRng(`exact-cut#${lv}`), dOf(lv))) {
        expect(cut.target).toBeGreaterThanOrEqual(10);
        expect(cut.target).toBeLessThanOrEqual(50);
        const [p, q] = split(cut.shape, { x: 0, y: 330 }, { x: 400, y: 331 });
        expect(p + q).toBeCloseTo(100, 5);
      }
    }
  });
});

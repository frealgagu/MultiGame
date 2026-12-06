import { describe, expect, it } from 'vitest';
import { difficultyFor, scale } from '../src/core/difficulty';
import { occurrence } from '../src/core/sequence';

const tiers = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => difficultyFor(from + i).tier);

describe('difficulty', () => {
  it('ramps up during the first ten levels', () => {
    const ds = Array.from({ length: 10 }, (_, i) => difficultyFor(i + 1));
    expect(ds.every((d) => d.intro)).toBe(true);
    expect(ds[0].d).toBe(0);
    for (let i = 1; i < ds.length; i++) expect(ds[i].d).toBeGreaterThan(ds[i - 1].d);
    expect(ds[9].d).toBeLessThan(difficultyFor(13).d);
  });

  it('cycles every ten levels from level 11', () => {
    const cycle = ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard', 'extreme', 'extreme'];
    expect(tiers(11, 20)).toEqual(cycle);
    expect(tiers(21, 30)).toEqual(cycle);
    expect(tiers(131, 140)).toEqual(cycle);
    expect(difficultyFor(11).intro).toBe(false);
  });

  it('makes each cycle a little harder until level 51', () => {
    for (const offset of [0, 2, 5, 8]) {
      expect(difficultyFor(21 + offset).d).toBeGreaterThan(difficultyFor(11 + offset).d);
      expect(difficultyFor(51 + offset).d).toBeGreaterThan(difficultyFor(41 + offset).d);
      expect(difficultyFor(61 + offset).d).toBe(difficultyFor(51 + offset).d);
      expect(difficultyFor(991 + offset).d).toBe(difficultyFor(51 + offset).d);
    }
    for (let lv = 1; lv < 200; lv++) {
      const { d } = difficultyFor(lv);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
    }
  });

  it('keeps tiers ordered within a cycle', () => {
    for (const base of [11, 31, 51]) {
      const ds = Array.from({ length: 10 }, (_, i) => difficultyFor(base + i).d);
      // The last extreme levels reach the cap of 1.
      for (let i = 1; i < 10; i++) expect(ds[i]).toBeGreaterThanOrEqual(ds[i - 1]);
      expect(new Set(ds).size).toBeGreaterThanOrEqual(9);
    }
  });

  it('scales between the easiest and the hardest value', () => {
    expect(scale(0, 3, 11)).toBe(3);
    expect(scale(1, 3, 11)).toBe(11);
    expect(scale(0.5, 4, 8)).toBe(6);
    expect(scale(2, 4, 8)).toBe(8);
  });
});

describe('occurrence', () => {
  it('matches counting level by level', () => {
    const kind = (lv: number) => `${difficultyFor(lv).tier}${lv % 2}`;
    const weight = (lv: number) => Math.round(difficultyFor(lv).d * 5) + 1;
    for (const level of [1, 2, 10, 50, 51, 60, 61, 62, 75, 137, 1000, 1003]) {
      let n = 0, w = 0;
      for (let lv = 1; lv < level; lv++) if (kind(lv) === kind(level)) { n++; w += weight(lv); }
      expect(occurrence(level, kind), `level ${level}`).toBe(n);
      expect(occurrence(level, kind, weight), `level ${level}`).toBe(w);
    }
  });
});

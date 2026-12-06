import { describe, expect, it } from 'vitest';
import { difficultyFor } from '../src/core/difficulty';
import { createRng } from '../src/core/rng';
import type { Lang } from '../src/core/types';
import { makeBinary } from '../src/games/binary';
import { guessWordEntry } from '../src/games/guess-word';
import { hangmanEntry } from '../src/games/hangman';
import { riverLevel } from '../src/games/river-crossing';
import { scrambleEntries } from '../src/games/scramble';

const LANGS: Lang[] = ['en', 'es', 'fr', 'pt'];

/** The first level that shows something an earlier level already showed, or `levels + 1`. */
function firstRepeat(levels: number, itemsOf: (level: number) => string[]): number {
  const seen = new Set<string>();
  for (let lv = 1; lv <= levels; lv++) {
    for (const item of itemsOf(lv)) {
      if (seen.has(item)) return lv;
      seen.add(item);
    }
  }
  return levels + 1;
}

describe('word games do not repeat words early', () => {
  for (const lang of LANGS) {
    it(`walks fresh words (${lang})`, () => {
      expect(firstRepeat(300, (lv) => [hangmanEntry(lang, lv).word])).toBe(301);
      expect(firstRepeat(300, (lv) => [guessWordEntry(lang, lv).word])).toBe(301);
      expect(firstRepeat(30, (lv) => scrambleEntries(lang, lv).map((e) => e.word))).toBe(31);
    });
  }
});

describe('puzzle games do not repeat levels early', () => {
  it('binary: complete solutions and different boards', () => {
    const seen = new Set<string>();
    for (let lv = 1; lv <= 100; lv++) {
      const { solution, puzzle } = makeBinary(createRng(`binary#${lv}`), difficultyFor(lv).d);
      expect(solution.every((v) => v >= 0), `level ${lv}`).toBe(true);
      expect(seen.has(puzzle.join('')), `level ${lv}`).toBe(false);
      seen.add(puzzle.join(''));
    }
  }, 60000);

  it('river crossing: the first levels are all different, and later ones do not come back within 30 levels', async () => {
    const last = new Map<string, number>();
    for (let lv = 1; lv <= 80; lv++) {
      await new Promise((r) => setTimeout(r));
      const { counts, boats, wolvesRow } = riverLevel(lv);
      const key = JSON.stringify([counts, boats, wolvesRow]);
      const before = last.get(key);
      if (lv <= 30) expect(before, `level ${lv}`).toBeUndefined();
      else if (before) expect(lv - before, `level ${lv} repeats level ${before}`).toBeGreaterThanOrEqual(30);
      last.set(key, lv);
    }
  }, 60000);
});

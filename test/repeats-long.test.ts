import { describe, expect, it } from 'vitest';
import { difficultyFor } from '../src/core/difficulty';
import { createRng } from '../src/core/rng';
import type { Lang } from '../src/core/types';
import { makeBinary } from '../src/games/binary';
import { guessWordEntry } from '../src/games/guess-word';
import { hangmanEntry } from '../src/games/hangman';
import { scrambleEntries } from '../src/games/scramble';

/**
 * Long check that levels do not come back too soon. Skipped by `npm test`; run it
 * with `npm run test:repeats` (WORD_LEVELS for the word games, 100000 by default;
 * BINARY_LEVELS for Binary, 10000 by default; MIN_GAP, 30 by default). River
 * Crossing is checked by `npm run test:levels`, which builds the same levels.
 */
const ON = !!process.env.REPEATS;
const WORD_LEVELS = Number(process.env.WORD_LEVELS || 100000);
const BINARY_LEVELS = Number(process.env.BINARY_LEVELS || 10000);
const MIN_GAP = Number(process.env.MIN_GAP || 30);
const CHUNK = 500;
const LANGS: Lang[] = ['en', 'es', 'fr', 'pt'];

/** Checks levels from..to in order, remembering where each item was last seen. */
function checkGaps(last: Map<string, number>, from: number, to: number, itemsOf: (level: number) => string[], name: string): void {
  for (let lv = from; lv <= to; lv++) {
    for (const item of itemsOf(lv)) {
      const before = last.get(item);
      if (before !== undefined && before !== lv) expect(lv - before, `${name}: level ${lv} repeats level ${before}`).toBeGreaterThanOrEqual(MIN_GAP);
      last.set(item, lv);
    }
  }
}

describe.skipIf(!ON)('levels do not come back too soon', () => {
  for (const lang of LANGS) {
    const games: [string, (lv: number) => string[]][] = [
      ['hangman', (lv) => [hangmanEntry(lang, lv).word]],
      ['guess-word', (lv) => [guessWordEntry(lang, lv).word]],
      ['scramble', (lv) => scrambleEntries(lang, lv).map((e) => e.word)],
    ];
    for (const [name, itemsOf] of games) {
      it(`${name} (${lang}): levels 1–${WORD_LEVELS}`, async () => {
        const last = new Map<string, number>();
        for (let a = 1; a <= WORD_LEVELS; a += CHUNK) {
          // Let the test runner talk to its workers between chunks.
          await new Promise((r) => setTimeout(r));
          checkGaps(last, a, Math.min(WORD_LEVELS, a + CHUNK - 1), itemsOf, `${name} (${lang})`);
        }
      }, 3600000);
    }
  }

  it(`binary: levels 1–${BINARY_LEVELS}`, async () => {
    const last = new Map<string, number>();
    for (let lv = 1; lv <= BINARY_LEVELS; lv++) {
      await new Promise((r) => setTimeout(r));
      const { solution, puzzle } = makeBinary(createRng(`binary#${lv}`), difficultyFor(lv).d);
      expect(solution.every((v) => v >= 0), `binary: level ${lv} has a full solution`).toBe(true);
      checkGaps(last, lv, lv, () => [puzzle.join('')], 'binary');
    }
  }, 7200000);
});

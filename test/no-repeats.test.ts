import { describe, expect, it } from 'vitest';
import type { Lang } from '../src/core/types';
import { guessWordEntry } from '../src/games/guess-word';
import { hangmanEntry } from '../src/games/hangman';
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

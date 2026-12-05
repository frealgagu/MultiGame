import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import type { Lang } from '../src/core/types';
import { makeBee } from '../src/games/letter-bee';
import { makeLadder, oneApart } from '../src/games/word-ladder';
import { makeGrid, wordsInGrid } from '../src/games/letter-grid';

const LANGS: Lang[] = ['en', 'es', 'fr', 'pt'];

describe('letter bee', () => {
  it('offers enough words that all use the middle letter', () => {
    for (const lang of LANGS) {
      const bee = makeBee(createRng('bee' + lang), lang, 10);
      expect(bee.letters.length).toBe(6);
      expect(bee.words.length).toBeGreaterThanOrEqual(8);
      bee.words.forEach((w) => expect(w).toContain(bee.center));
    }
  });
});

describe('word ladder', () => {
  it('finds ladders where each step changes one letter', () => {
    for (const lang of LANGS) for (const len of [3, 4]) {
      const l = makeLadder(createRng('wl' + lang + len), lang, len, 3, 5);
      expect(l).not.toBeNull();
      l!.path.slice(1).forEach((w, k) => expect(oneApart(l!.path[k], w)).toBe(true));
    }
  });
});

describe('letter grid', () => {
  it('hides enough words that can really be traced', () => {
    for (const lang of LANGS) {
      const { grid, words } = makeGrid(createRng('lg' + lang), lang, 4, 10);
      expect(words.length).toBeGreaterThanOrEqual(6);
      expect(wordsInGrid(grid, 4, words).sort()).toEqual(words.slice().sort());
    }
  });
});

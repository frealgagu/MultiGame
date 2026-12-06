import { describe, expect, it } from 'vitest';
import { getWords, WORD_CATEGORY_NAMES, type WordCategory } from '../src/data/words';

const LANGS = ['en', 'es', 'fr', 'pt'] as const;

describe('word lists', () => {
  for (const lang of LANGS) {
    it(`${lang}: has many clean words in every category`, () => {
      const words = getWords(lang);
      expect(words.length).toBeGreaterThanOrEqual(550);
      const letters = lang === 'es' ? /^[A-ZÑ]{3,12}$/ : /^[A-Z]{3,12}$/;
      const seen = new Set<string>();
      for (const w of words) {
        expect(w.word, w.display).toMatch(letters);
        expect(w.clue?.trim().length, w.display).toBeGreaterThan(2);
        expect(seen.has(w.word), w.word).toBe(false);
        seen.add(w.word);
      }
      for (const cat of Object.keys(WORD_CATEGORY_NAMES[lang]) as WordCategory[]) {
        expect(words.filter((w) => w.category === cat).length, cat).toBeGreaterThanOrEqual(30);
      }
      // Guess the Word needs plenty of words of each length it uses.
      for (const n of [4, 5, 6, 7]) expect(words.filter((w) => w.word.length === n).length, `length ${n}`).toBeGreaterThanOrEqual(60);
    });
  }
});

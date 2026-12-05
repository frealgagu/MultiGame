import { describe, expect, it } from 'vitest';
import { COMMON } from '../src/core/i18n';
import { LANGS } from '../src/core/types';
import { GAMES } from '../src/games';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  it('the shared texts have the same keys and placeholders in every language', () => {
    const keys = Object.keys(COMMON.en).sort();
    for (const lang of LANGS) {
      expect(Object.keys(COMMON[lang]).sort(), lang).toEqual(keys);
      for (const k of keys) expect(placeholders(COMMON[lang][k]), `${lang}.${k}`).toEqual(placeholders(COMMON.en[k]));
    }
  });

  it('every game has its texts in every language', () => {
    for (const game of GAMES) {
      const keys = Object.keys(game.strings.en).sort();
      expect(keys, game.id).toEqual(expect.arrayContaining(['desc', 'help', 'name']));
      for (const lang of LANGS) {
        expect(Object.keys(game.strings[lang]).sort(), `${game.id}.${lang}`).toEqual(keys);
        for (const k of keys) {
          expect(game.strings[lang][k].trim(), `${game.id}.${lang}.${k}`).not.toBe('');
          expect(placeholders(game.strings[lang][k]), `${game.id}.${lang}.${k}`).toEqual(placeholders(game.strings.en[k]));
        }
      }
    }
  });
});

describe('games', () => {
  it('have unique ids and a category, icon and mode', () => {
    const ids = GAMES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(GAMES.length).toBeGreaterThanOrEqual(36);
    for (const g of GAMES) {
      expect(g.icon, g.id).toBeTruthy();
      expect(['levels', 'score'], g.id).toContain(g.mode);
    }
  });
});

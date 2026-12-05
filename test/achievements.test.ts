import { beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, isDone, measure, newlyDone } from '../src/core/achievements';
import { COMMON } from '../src/core/i18n';
import type { GameDef } from '../src/core/types';

const data = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, v),
  removeItem: (k: string) => void data.delete(k),
  key: (i: number) => [...data.keys()][i] ?? null,
  get length() { return data.size; },
};

const games = [
  { id: 'a', category: 'words', mode: 'levels' },
  { id: 'b', category: 'arcade', mode: 'score' },
] as GameDef[];

describe('achievements', () => {
  beforeEach(() => data.clear());

  it('has unique ids and texts in every language', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) for (const lang of Object.keys(COMMON) as (keyof typeof COMMON)[]) expect(COMMON[lang][a.text], `${lang} ${a.text}`).toBeTruthy();
  });

  it('measures saved progress', () => {
    data.set('mg:game:a:plays', '3');
    data.set('mg:game:a:wins', '2');
    data.set('mg:game:a:unlocked', '12');
    data.set('mg:game:a:medals', '[10,11]');
    data.set('mg:game:b:time', String(2 * 3600000 + 5));
    const p = measure(games, ['words', 'arcade', 'cards']);
    expect(p).toMatchObject({ plays: 3, wins: 2, levels: 11, highest: 12, medals: 2, games: 1, totalGames: 2, categories: 1, totalCategories: 2, hours: 2 });
    expect(isDone(ACHIEVEMENTS.find((a) => a.id === 'highest-10')!, p)).toBe(true);
  });

  it('announces only what is new, and nothing on the first check', () => {
    data.set('mg:game:a:plays', '1');
    expect(newlyDone(measure(games, ['words', 'arcade']))).toEqual([]);
    data.set('mg:game:a:wins', '1');
    expect(newlyDone(measure(games, ['words', 'arcade'])).map((a) => a.id)).toEqual(['wins-1']);
    expect(newlyDone(measure(games, ['words', 'arcade']))).toEqual([]);
  });
});

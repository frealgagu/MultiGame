import { readJSON, writeJSON } from './storage';
import type { Category, GameDef } from './types';

/** Totals the achievements are measured against, all worked out from what is already saved. */
export interface Progress {
  plays: number;
  wins: number;
  levels: number;
  medals: number;
  /** Highest level reached in a single game. */
  highest: number;
  /** Different games played at least once. */
  games: number;
  totalGames: number;
  /** Categories with at least one game played. */
  categories: number;
  totalCategories: number;
  hours: number;
  favorites: number;
}

export interface Achievement {
  id: string;
  icon: string;
  /** i18n key of the description; it may use {n} for the goal. */
  text: string;
  goal: (p: Progress) => number;
  value: (p: Progress) => number;
}

const fixed = (n: number) => () => n;

const ladder = (key: keyof Progress, icon: string, first: string | null, text: string, goals: number[]): Achievement[] =>
  goals.map((n, k) => ({
    id: `${key}-${n}`,
    icon,
    text: k === 0 && first ? first : text,
    goal: fixed(n),
    value: (p) => p[key],
  }));

export const ACHIEVEMENTS: Achievement[] = [
  ...ladder('plays', '🎮', 'ach.firstPlay', 'ach.plays', [1, 100, 500]),
  ...ladder('wins', '🏆', 'ach.firstWin', 'ach.wins', [1, 25, 100, 500]),
  ...ladder('games', '🧭', null, 'ach.games', [10, 40]),
  { id: 'games-all', icon: '🗺️', text: 'ach.allGames', goal: (p) => p.totalGames, value: (p) => p.games },
  { id: 'categories-all', icon: '🌈', text: 'ach.allCats', goal: (p) => p.totalCategories, value: (p) => p.categories },
  ...ladder('levels', '✅', null, 'ach.levels', [50, 250, 1000]),
  ...ladder('highest', '🔝', null, 'ach.highest', [10, 30, 60]),
  ...ladder('medals', '🏅', 'ach.firstMedal', 'ach.medals', [1, 10, 50]),
  ...ladder('hours', '⏱️', 'ach.hour', 'ach.hours', [1, 10]),
  ...ladder('favorites', '⭐', null, 'ach.favorites', [3]),
];

/** Reads every game's saved numbers. */
export function measure(games: GameDef[], categories: readonly Category[]): Progress {
  const get = <T>(id: string, key: string, fallback: T) => readJSON<T>(`game:${id}:${key}`, fallback);
  const p: Progress = {
    plays: 0, wins: 0, levels: 0, medals: 0, highest: 1, games: 0, totalGames: games.length,
    categories: 0, totalCategories: categories.filter((c) => games.some((g) => g.category === c)).length,
    hours: 0, favorites: readJSON<string[]>('favorites', []).length,
  };
  const cats = new Set<Category>();
  let ms = 0;
  for (const g of games) {
    const plays = get(g.id, 'plays', 0);
    p.plays += plays;
    p.wins += get(g.id, 'wins', 0);
    p.medals += get<number[]>(g.id, 'medals', []).length;
    ms += get(g.id, 'time', 0);
    if (g.mode === 'levels') {
      const unlocked = get(g.id, 'unlocked', 1);
      p.levels += unlocked - 1;
      p.highest = Math.max(p.highest, unlocked);
    }
    if (plays > 0) { p.games++; cats.add(g.category); }
  }
  p.categories = cats.size;
  p.hours = Math.floor(ms / 3600000);
  return p;
}

export const isDone = (a: Achievement, p: Progress) => a.value(p) >= a.goal(p);

/**
 * Achievements reached since the last check. The first check ever only records what is already
 * reached, so players updating the app are not flooded with announcements.
 */
export function newlyDone(p: Progress): Achievement[] {
  const seen = readJSON<string[] | null>('achievements', null);
  const done = ACHIEVEMENTS.filter((a) => isDone(a, p));
  writeJSON('achievements', done.map((a) => a.id));
  if (!seen) return [];
  return done.filter((a) => !seen.includes(a.id));
}

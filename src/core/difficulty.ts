// Difficulty of a level. Levels 1–10 are an introduction that ramps up from easy to medium. From level 11 on,
// every block of ten levels is a cycle: two easy, three medium, three hard and two extreme (11–12 easy, 13–15
// medium, 16–18 hard, 19–20 extreme, then 21 is easy again). Each cycle is a little harder than the one before,
// up to level 51; from there on every cycle has the same difficulty. Levels stay endless and seeded.

export type Tier = 'easy' | 'medium' | 'hard' | 'extreme';
export const TIERS: Tier[] = ['easy', 'medium', 'hard', 'extreme'];

export interface Difficulty {
  tier: Tier;
  /**
   * Overall difficulty from 0 (level 1) to 1 (the hardest extreme levels): what games use to size their puzzles.
   * Intro 0–0.36, easy ~0.2–0.33, medium ~0.45–0.61, hard ~0.7–0.86, extreme ~0.9–1.
   */
  d: number;
  /** True for levels 1–10. */
  intro: boolean;
}

const INTRO = 10;
const CYCLE: Tier[] = ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard', 'hard', 'extreme', 'extreme'];
const BASE: Record<Tier, number> = { easy: 0.2, medium: 0.45, hard: 0.7, extreme: 0.9 };
/** How much harder the last cycle with growth (levels 51–60) is than the first one (11–20). */
const GROWTH = 0.1;
const GROWTH_CYCLES = 4;
/** From this level on, `difficultyFor(level + 10)` is the same as `difficultyFor(level)`. */
export const STEADY_FROM = INTRO + GROWTH_CYCLES * 10 + 1;

export function difficultyFor(level: number): Difficulty {
  const lv = Math.max(1, Math.floor(level));
  if (lv <= INTRO) return { tier: lv <= 5 ? 'easy' : 'medium', d: (lv - 1) * 0.04, intro: true };
  const cycle = Math.floor((lv - INTRO - 1) / 10);
  const pos = (lv - INTRO - 1) % 10;
  const tier = CYCLE[pos];
  const step = pos - CYCLE.indexOf(tier);
  const growth = (Math.min(cycle, GROWTH_CYCLES) / GROWTH_CYCLES) * GROWTH;
  return { tier, d: Math.min(1, BASE[tier] + step * 0.03 + growth), intro: false };
}

/** A value between `min` (d = 0) and `max` (d = 1), rounded. */
export const scale = (d: number, min: number, max: number): number => Math.round(min + (max - min) * Math.max(0, Math.min(1, d)));

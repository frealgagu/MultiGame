import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { difficultyFor } from '../src/core/difficulty';
import { BOATMAN, DOG, KINDS, RAM, SHEEP, SHEPHERD, WOLF, canRow, isGoal, makeRiver, safe, seats, solveRiver, trips, type RiverState } from '../src/games/river-crossing';

const group = (parts: Partial<Record<number, number>>) => Array.from({ length: KINDS }, (_, k) => parts[k] ?? 0);

describe('river crossing', () => {
  it('applies the rules', () => {
    expect(safe(group({ [WOLF]: 2, [SHEEP]: 1, [SHEPHERD]: 1 }))).toBe(false);
    expect(safe(group({ [WOLF]: 2, [SHEEP]: 1, [SHEPHERD]: 1, [DOG]: 1 }))).toBe(true);
    expect(safe(group({ [WOLF]: 3, [SHEPHERD]: 1 }))).toBe(true);
    expect(safe(group({ [WOLF]: 1, [RAM]: 1, [BOATMAN]: 1 }))).toBe(false);
    expect(seats(group({ [RAM]: 1, [SHEPHERD]: 1 }))).toBe(3);
    expect(canRow(group({ [WOLF]: 1 }), false)).toBe(false);
    expect(canRow(group({ [WOLF]: 1 }), true)).toBe(true);
    expect(canRow(group({ [DOG]: 1, [SHEEP]: 1 }), false)).toBe(false);
  });
  it('solves the shepherd, wolf and sheep in three trips', () => {
    const lv = { places: 2, boats: [{ cap: 2, at: 0 }], wolvesRow: false };
    const start: RiverState = { c: [group({ [WOLF]: 1, [SHEEP]: 1, [SHEPHERD]: 1 }), group({})], at: [0] };
    expect(solveRiver(lv, start)?.length).toBe(3);
    // Only the shepherd rows, and leaving the wolf with the sheep is not allowed.
    expect(trips(lv, start).every(({ trip }) => trip.group[SHEPHERD] === 1)).toBe(true);
  });
  it('makes solvable levels that get longer', () => {
    let easy = 0, hard = 0;
    for (let level = 1; level <= 60; level++) {
      const d = difficultyFor(level).d;
      const lv = makeRiver(createRng(`river-crossing#${level}`), d);
      const start = { c: lv.counts, at: lv.boats.map((b) => b.at) };
      expect(lv.counts.every(safe)).toBe(true);
      const plan = solveRiver(lv, start)!;
      expect(plan.length).toBe(lv.best);
      // Replaying the plan only makes legal trips and ends at the goal.
      let s: RiverState = start;
      for (const t of plan) {
        const next = trips(lv, s).find(({ trip }) => trip.boat === t.boat && trip.to === t.to && trip.group.join() === t.group.join());
        expect(next).toBeDefined();
        s = next!.next;
      }
      expect(isGoal(lv, s)).toBe(true);
      if (d < 0.3) easy = Math.max(easy, lv.best); else if (d > 0.8) hard = Math.max(hard, lv.best);
    }
    expect(hard).toBeGreaterThan(easy);
  }, 60000);
});

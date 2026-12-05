import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { difficultyFor } from '../src/core/difficulty';
import { isGoal, makeRiver, safe, solveRiver, trips, type RiverState } from '../src/games/river-crossing';

/**
 * Long check that many levels can be solved. Skipped by `npm test`; run it with
 * `npm run test:levels` (LEVELS=how many, LEVEL_FROM=first level, 1 by default).
 */
const COUNT = Number(process.env.LEVELS || 0);
const FROM = Number(process.env.LEVEL_FROM || 1);
const CHUNK = 50;

describe.skipIf(!COUNT)('river crossing: every level can be solved', () => {
  for (let a = FROM; a < FROM + COUNT; a += CHUNK) {
    const b = Math.min(FROM + COUNT - 1, a + CHUNK - 1);
    it(`levels ${a}–${b}`, async () => {
      for (let level = a; level <= b; level++) {
        // Let the test runner talk to its workers between levels.
        await new Promise((r) => setTimeout(r));
        const lv = makeRiver(createRng(`river-crossing#${level}`), difficultyFor(level).d);
        expect(lv, `level ${level}`).toBeTruthy();
        const start: RiverState = { c: lv.counts, at: lv.boats.map((x) => x.at) };
        expect(lv.counts.every(safe), `level ${level} starts safe`).toBe(true);
        const plan = solveRiver(lv, start);
        expect(plan?.length, `level ${level}`).toBe(lv.best);
        let s = start;
        for (const t of plan!) {
          const next = trips(lv, s).find(({ trip }) => trip.boat === t.boat && trip.to === t.to && trip.group.join() === t.group.join());
          expect(next, `level ${level}`).toBeDefined();
          s = next!.next;
        }
        expect(isGoal(lv, s), `level ${level}`).toBe(true);
      }
    }, 600000);
  }
});

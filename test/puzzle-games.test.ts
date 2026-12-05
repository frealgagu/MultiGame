import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { separate, RADII } from '../src/games/merge-fruits';
import { addToTray, covered, generate as triple } from '../src/games/triple-tiles';
import { assignPairs, freePairs, isFree, layout } from '../src/games/mahjong';
import { deal, move, movable, solvable, sortedNuts } from '../src/games/nuts';
import { fill, findMatches, hasMove } from '../src/games/match3';

describe('fruit merge', () => {
  it('pushes overlapping fruits apart', () => {
    const a = { x: 100, y: 100, vx: 0, vy: 0, k: 2, born: 0, id: 0 };
    const b = { x: 110, y: 100, vx: 0, vy: 0, k: 2, born: 0, id: 1 };
    expect(separate(a, b)).toBe(true);
    expect(b.x - a.x).toBeCloseTo(RADII[2] * 2, 5);
  });
});

describe('triple tiles', () => {
  it('deals boards that can be cleared without filling the tray', () => {
    for (let k = 0; k < 8; k++) {
      const tiles = triple(createRng(`tt${k}`), 6 + k, 5, 3, 7, 8);
      expect(tiles.length % 3).toBe(0);
      const seen = new Set<string>();
      const solve = (left: typeof tiles, tray: number[]): boolean => {
        if (!left.length) return !tray.length;
        const key = left.map((t) => tiles.indexOf(t)).join(',') + '|' + tray.join(',');
        if (seen.has(key) || seen.size > 200000) return false;
        seen.add(key);
        // Tiles that complete a triple first, then the rest.
        const free = left.filter((t) => !covered(left, t)).sort((a, b) => tray.filter((x) => x === b.kind).length - tray.filter((x) => x === a.kind).length);
        for (const t of free) {
          const next = tray.slice();
          addToTray(next, t.kind);
          if (next.length >= 7) continue;
          if (solve(left.filter((x) => x !== t), next)) return true;
        }
        return false;
      };
      expect(solve(tiles, [])).toBe(true);
    }
  });
});

describe('mahjong', () => {
  it('deals boards that can be cleared', () => {
    for (let s = 0; s < 10; s++) {
      const rng = createRng(`mj${s}`);
      const tiles = layout(rng, 6 + (s % 3), 5 + (s % 3), 3);
      expect(tiles.length % 2).toBe(0);
      expect(assignPairs(rng, tiles, 12)).toBe(true);
      expect(tiles.every((t) => t.kind >= 0)).toBe(true);
      expect(freePairs(tiles).length).toBeGreaterThan(0);
      expect(tiles.filter((t) => isFree(tiles, t)).length).toBeGreaterThan(1);
    }
  });
});

describe('nuts and bolts', () => {
  it('moves runs of the same color and deals solvable boards', () => {
    const s = { bolts: [[0, 1, 1], [1], []], seen: [[false, true, true], [true], []] };
    expect(movable(s, 0, 1, 4)).toBe(2);
    expect(move(s, 0, 1, 4)).toBe(2);
    expect(s.seen[0][0]).toBe(true);
    for (let k = 0; k < 6; k++) {
      const d = deal(createRng(`nt${k}`), 4 + k, 4, 2);
      expect(sortedNuts(d, 4)).toBe(false);
      expect(solvable(d, 4)).toBe(true);
    }
  });
});

describe('match 3', () => {
  it('starts without lines but with a possible move', () => {
    for (let s = 0; s < 10; s++) {
      const g = fill(createRng(`m3${s}`), 8, 6);
      expect(findMatches(g, 8).length).toBe(0);
      expect(hasMove(g, 8)).toBe(true);
    }
  });
});

import { segDist } from '../src/games/fruit-slice';
import { angleDiff } from '../src/games/asteroids';

describe('arcade helpers', () => {
  it('measures swipes and turns', () => {
    expect(segDist(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(segDist(-4, 3, 0, 0, 10, 0)).toBe(5);
    expect(angleDiff(0.1, -0.1)).toBeCloseTo(-0.2);
    expect(angleDiff(3, -3)).toBeCloseTo(2 * Math.PI - 6);
  });
});

import type { Rng } from '../core/types';

/**
 * Shared logic for "rotate the tiles to connect everything" games.
 * A topology has `count` cells and `dirs` directions; `neighbor(cell, dir)`
 * returns the adjacent cell or -1. Direction d+dirs/2 is the opposite of d.
 * A tile is a bitmask of the directions it connects.
 */
export interface Topology {
  count: number;
  dirs: number;
  neighbor(cell: number, dir: number): number;
}

/** Random spanning tree grown Prim-style from `root`, which gives branchy, interesting networks. */
export function spanningTree(t: Topology, rng: Rng, root: number, maxDegree = t.dirs): number[] {
  const masks = new Array(t.count).fill(0);
  const inTree = new Array(t.count).fill(false);
  inTree[root] = true;
  const degree = (m: number) => m.toString(2).replace(/0/g, '').length;
  let frontier: [number, number][] = [];
  const addFrontier = (c: number) => {
    for (let d = 0; d < t.dirs; d++) {
      const n = t.neighbor(c, d);
      if (n >= 0 && !inTree[n]) frontier.push([c, d]);
    }
  };
  addFrontier(root);
  while (frontier.length) {
    const i = rng.int(0, frontier.length - 1);
    const [c, d] = frontier[i];
    frontier.splice(i, 1);
    const n = t.neighbor(c, d);
    if (inTree[n] || degree(masks[c]) >= maxDegree) continue;
    masks[c] |= 1 << d;
    masks[n] |= 1 << ((d + t.dirs / 2) % t.dirs);
    inTree[n] = true;
    addFrontier(n);
    frontier = frontier.filter(([fc, fd]) => !inTree[t.neighbor(fc, fd)]);
  }
  return masks;
}

/** Rotates a mask clockwise by k steps. */
export function rotate(mask: number, dirs: number, k: number): number {
  k = ((k % dirs) + dirs) % dirs;
  const full = (1 << dirs) - 1;
  return ((mask << k) | (mask >> (dirs - k))) & full;
}

/** Cells connected to `root` through mutually matching connections. */
export function connected(t: Topology, masks: number[], root: number): Set<number> {
  const seen = new Set([root]);
  const stack = [root];
  while (stack.length) {
    const c = stack.pop()!;
    for (let d = 0; d < t.dirs; d++) {
      if (!(masks[c] & (1 << d))) continue;
      const n = t.neighbor(c, d);
      if (n < 0 || seen.has(n)) continue;
      if (masks[n] & (1 << ((d + t.dirs / 2) % t.dirs))) {
        seen.add(n);
        stack.push(n);
      }
    }
  }
  return seen;
}

import type { Rng } from '../core/types';

/** A random n×n Latin square (every row and column has 1..n once), as a flat array. */
export function latinSquare(rng: Rng, n: number): number[] {
  const rows = rng.shuffle([...Array(n).keys()]);
  const cols = rng.shuffle([...Array(n).keys()]);
  const symbols = rng.shuffle([...Array(n).keys()].map((v) => v + 1));
  const out = new Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out[r * n + c] = symbols[(rows[r] + cols[c]) % n];
  // Swapping values inside random 2×2 "intercalates" breaks the cyclic look without breaking the square.
  for (let k = 0; k < n * n * 4; k++) {
    const r1 = rng.int(0, n - 1), r2 = rng.int(0, n - 1), c1 = rng.int(0, n - 1), c2 = rng.int(0, n - 1);
    const a = out[r1 * n + c1], b = out[r1 * n + c2];
    if (r1 !== r2 && c1 !== c2 && a !== b && out[r2 * n + c1] === b && out[r2 * n + c2] === a) {
      out[r1 * n + c1] = b; out[r1 * n + c2] = a; out[r2 * n + c1] = a; out[r2 * n + c2] = b;
    }
  }
  return out;
}

/** Indices of the cells that repeat a value in their row or column (zeros are ignored). */
export function latinConflicts(values: number[], n: number, skip: (i: number) => boolean = () => false): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < n * n; i++) {
    if (!values[i] || skip(i)) continue;
    const r = Math.floor(i / n), c = i % n;
    for (let k = 0; k < n; k++) {
      const j = r * n + k, m = k * n + c;
      if (j !== i && !skip(j) && values[j] === values[i]) bad.add(i);
      if (m !== i && !skip(m) && values[m] === values[i]) bad.add(i);
    }
  }
  return bad;
}

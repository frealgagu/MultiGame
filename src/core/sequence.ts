import { STEADY_FROM } from './difficulty';

const PERIOD = 10;

/**
 * How many levels before `level` share its kind (or the sum of their `weight`).
 * Games that walk a fixed shuffled list per kind (a word length, a tier...) use
 * it as the index, so nothing repeats until that list is used up.
 *
 * `kindOf` and `weight` must repeat every 10 levels from STEADY_FROM on, as
 * anything worked out from `difficultyFor` (and the level's parity) does: that
 * keeps it fast for any level.
 */
export function occurrence<K>(level: number, kindOf: (level: number) => K, weight: (level: number) => number = () => 1): number {
  const kind = kindOf(level);
  const count = (from: number, to: number) => {
    let n = 0;
    for (let lv = from; lv < to; lv++) if (kindOf(lv) === kind) n += weight(lv);
    return n;
  };
  if (level <= STEADY_FROM + PERIOD) return count(1, level);
  const periods = Math.floor((level - STEADY_FROM) / PERIOD);
  const rest = STEADY_FROM + periods * PERIOD;
  return count(1, STEADY_FROM) + periods * count(STEADY_FROM, STEADY_FROM + PERIOD) + count(rest, level);
}

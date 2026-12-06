/**
 * How many levels before `level` share its kind. Games that walk a fixed
 * shuffled list per kind (a word length, a tier...) use it as the index, so
 * nothing repeats until that list is used up.
 */
export function occurrence<K>(level: number, kindOf: (level: number) => K): number {
  const kind = kindOf(level);
  let n = 0;
  for (let lv = 1; lv < level; lv++) if (kindOf(lv) === kind) n++;
  return n;
}

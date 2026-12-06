import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

/** Checks a (possibly partial, -1 = empty) line against the rules. */
function lineOk(line: number[], n: number, complete: boolean): boolean {
  let zeros = 0, ones = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 0) zeros++;
    if (line[i] === 1) ones++;
    if (i >= 2 && line[i] >= 0 && line[i] === line[i - 1] && line[i] === line[i - 2]) return false;
  }
  if (zeros > n / 2 || ones > n / 2) return false;
  return !complete || zeros === ones;
}

/** Counts solutions up to `limit`; gives up (returns limit) after `budget` steps. */
function solve(grid: number[], n: number, limit: number, rng?: () => number, out?: number[], budget = 200000): number {
  const g = grid.slice();
  let count = 0, steps = 0;
  const row = (r: number) => g.slice(r * n, r * n + n);
  const col = (c: number) => Array.from({ length: n }, (_, r) => g[r * n + c]);
  const uniqueLines = () => {
    const rows = new Set<string>(), cols = new Set<string>();
    for (let i = 0; i < n; i++) {
      const r = row(i).join(''), c = col(i).join('');
      if (rows.has(r) || cols.has(c)) return false;
      rows.add(r); cols.add(c);
    }
    return true;
  };
  const rec = (i: number): boolean => {
    if (++steps > budget) { count = limit; return true; }
    while (i < n * n && g[i] >= 0) i++;
    if (i === n * n) {
      if (!uniqueLines()) return false;
      count++;
      if (out && count === 1) g.forEach((v, k) => (out[k] = v));
      return count >= limit;
    }
    const r = Math.floor(i / n), c = i % n;
    const vals = rng && rng() < 0.5 ? [1, 0] : [0, 1];
    for (const v of vals) {
      g[i] = v;
      const rowFull = c === n - 1, colFull = r === n - 1;
      if (lineOk(row(r), n, rowFull) && lineOk(col(c), n, colFull) && rec(i + 1)) return true;
    }
    g[i] = -1;
    return false;
  };
  rec(0);
  return count;
}

/** A puzzle with a single solution: the more difficult, the bigger and the fewer clues. */
export function makeBinary(rng: Rng, d: number): { n: number; solution: number[]; puzzle: number[] } {
  const n = d < 0.3 ? 6 : d < 0.65 ? 8 : 10;
  const solution = new Array(n * n).fill(-1);
  // The random search can run out of steps on big boards: try again until it fills the board.
  while (solution.some((v) => v < 0)) solve(new Array(n * n).fill(-1), n, 1, () => rng.next(), solution, 20000);
  const puzzle = solution.slice();
  // Extreme levels keep fewer clues.
  const keepRatio = n === 6 ? 0.42 : n === 8 ? 0.36 : d >= 0.85 ? 0.3 : 0.34;
  for (const i of rng.shuffle([...puzzle.keys()])) {
    if (puzzle.filter((v) => v >= 0).length <= n * n * keepRatio) break;
    const v = puzzle[i];
    puzzle[i] = -1;
    if (solve(puzzle, n, 2, undefined, undefined, 30000) !== 1) puzzle[i] = v;
  }
  return { n, solution, puzzle };
}

const game: GameDef = {
  id: 'binary',
  icon: '⚫',
  category: 'numbers',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Binary', desc: 'Fill the grid with two colors following simple rules', help: 'Fill every square with ● or ○:\n• No more than two of the same next to each other in a row or column.\n• Every row and column has as many ● as ○.\n• No two rows (or two columns) are the same.\nTap a square to cycle through ●, ○ and empty.', left: 'Empty squares: {n}', wrong: 'Something breaks the rules' },
    es: { name: 'Binario', desc: 'Llena la cuadrícula con dos colores siguiendo reglas', help: 'Llena cada casilla con ● u ○:\n• No puede haber más de dos iguales seguidas en una fila o columna.\n• Cada fila y columna tiene tantos ● como ○.\n• No puede haber dos filas (ni dos columnas) iguales.\nToca una casilla para alternar entre ●, ○ y vacío.', left: 'Casillas vacías: {n}', wrong: 'Algo no cumple las reglas' },
    fr: { name: 'Binaire', desc: 'Remplissez la grille de deux couleurs selon des règles', help: "Remplissez chaque case avec ● ou ○ :\n• Jamais plus de deux symboles identiques côte à côte dans une ligne ou une colonne.\n• Chaque ligne et colonne contient autant de ● que de ○.\n• Deux lignes (ou deux colonnes) ne peuvent pas être identiques.\nTouchez une case pour alterner entre ●, ○ et vide.", left: 'Cases vides : {n}', wrong: 'Quelque chose enfreint les règles' },
    pt: { name: 'Binário', desc: 'Preencha a grade com duas cores seguindo regras', help: 'Preencha cada casa com ● ou ○:\n• Nunca mais de dois iguais seguidos em uma linha ou coluna.\n• Cada linha e coluna tem tantos ● quanto ○.\n• Não pode haver duas linhas (ou duas colunas) iguais.\nToque em uma casa para alternar entre ●, ○ e vazio.', left: 'Casas vazias: {n}', wrong: 'Algo quebra as regras' },
  },
  start(ctx) {
    const d = ctx.difficulty.d;
    const { n, solution, puzzle } = makeBinary(ctx.rng, d);
    const state = ctx.saved<number[]>()?.map((v, i) => (puzzle[i] >= 0 ? puzzle[i] : v)) ?? puzzle.slice();
    ctx.autosave(() => state);
    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 4, max: 60 });
    const cells = state.map((_, i) => {
      const c = h('button', { class: 'cell bn-cell' + (puzzle[i] >= 0 ? ' given' : ''), onclick: () => {
        if (puzzle[i] >= 0) return;
        state[i] = state[i] === -1 ? 0 : state[i] === 0 ? 1 : -1;
        ctx.sfx('tap');
        render();
      } });
      c.style.fontSize = cs * 0.7 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    function render() {
      cells.forEach((c, i) => {
        c.textContent = state[i] === 0 ? '●' : state[i] === 1 ? '○' : '';
        c.dataset.v = String(state[i]);
      });
      const empty = state.filter((v) => v < 0).length;
      ctx.setInfo(ctx.t('left', { n: empty }));
      if (empty) return;
      const rows = Array.from({ length: n }, (_, r) => state.slice(r * n, r * n + n));
      const cols = Array.from({ length: n }, (_, c) => rows.map((row) => row[c]));
      const ok = [...rows, ...cols].every((l) => lineOk(l, n, true)) &&
        new Set(rows.map((r) => r.join())).size === n && new Set(cols.map((c) => c.join())).size === n;
      if (ok) ctx.win();
      else { ctx.setInfo(ctx.t('wrong')); ctx.sfx('bad'); }
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const wrong = state.findIndex((v, i) => v >= 0 && v !== solution[i]);
      const i = wrong >= 0 ? wrong : state.findIndex((v) => v < 0);
      if (i < 0) return;
      state[i] = solution[i];
      ctx.sfx('pop');
      render();
    });
    render();
  },
};

export default game;

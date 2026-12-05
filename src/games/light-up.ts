import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

/** -1 white square; 0–4 black square with that number; 5 black square without number. */
export type Cell = number;
export const WHITE = -1, BLANK = 5;

const isBlack = (c: Cell) => c >= 0;

/** For every white square, the white squares it sees (itself included) in the four directions. */
export function sightLines(grid: Cell[], n: number): number[][] {
  return grid.map((c, i) => {
    if (isBlack(c)) return [];
    const out = [i];
    const x = i % n, y = Math.floor(i / n);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let nx = x + dx, ny = y + dy; nx >= 0 && ny >= 0 && nx < n && ny < n && !isBlack(grid[ny * n + nx]); nx += dx, ny += dy) out.push(ny * n + nx);
    }
    return out;
  });
}

const around = (i: number, n: number) => {
  const x = i % n, y = Math.floor(i / n);
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n).map(([a, b]) => b * n + a);
};

/** Where bulbs break no rule: lit squares, bulbs that see each other, and numbers with too many bulbs. */
export function check(grid: Cell[], n: number, bulbs: boolean[]): { lit: boolean[]; clash: Set<number>; over: Set<number>; solved: boolean } {
  const sees = sightLines(grid, n);
  const lit = grid.map(() => false);
  const clash = new Set<number>();
  bulbs.forEach((b, i) => {
    if (!b) return;
    for (const j of sees[i]) { lit[j] = true; if (j !== i && bulbs[j]) clash.add(i); }
  });
  const over = new Set<number>();
  let numbersOk = true;
  grid.forEach((c, i) => {
    if (c < 0 || c > 4) return;
    const k = around(i, n).filter((j) => bulbs[j]).length;
    if (k > c) over.add(i);
    if (k !== c) numbersOk = false;
  });
  const solved = !clash.size && numbersOk && grid.every((c, i) => isBlack(c) || lit[i]);
  return { lit, clash, over, solved };
}

/** Counts solutions (up to `limit`); the first one found goes to `out`. */
export function solveLightUp(grid: Cell[], n: number, limit = 2, out?: boolean[]): number {
  const sees = sightLines(grid, n);
  const N = n * n;
  // 1 bulb, 0 no bulb, -1 undecided.
  const state: number[] = grid.map((c) => (isBlack(c) ? 0 : -1));
  const numbers = grid.map((c, i) => (c >= 0 && c <= 4 ? i : -1)).filter((i) => i >= 0);
  let count = 0;

  const ok = (): boolean => {
    for (const i of numbers) {
      const nb = around(i, n);
      const on = nb.filter((j) => state[j] === 1).length, maybe = nb.filter((j) => state[j] === -1).length;
      if (on > grid[i] || on + maybe < grid[i]) return false;
    }
    return true;
  };
  const place = (i: number, changed: number[]) => {
    state[i] = 1; changed.push(i);
    for (const j of sees[i]) if (j !== i && state[j] === -1) { state[j] = 0; changed.push(j); }
  };
  const rec = () => {
    if (count >= limit || !ok()) return;
    // A dark square with the fewest places left that could light it.
    let best = -1, bestOpts: number[] = [];
    const lit = new Array(N).fill(false);
    state.forEach((s, i) => { if (s === 1) for (const j of sees[i]) lit[j] = true; });
    for (let i = 0; i < N; i++) {
      if (isBlack(grid[i]) || lit[i]) continue;
      const opts = sees[i].filter((j) => state[j] === -1);
      if (!opts.length) return;
      if (best < 0 || opts.length < bestOpts.length) { best = i; bestOpts = opts; }
    }
    if (best < 0) {
      // Everything is lit: undecided squares get no bulb, numbers must be met exactly.
      const changed: number[] = [];
      state.forEach((s, i) => { if (s === -1) { state[i] = 0; changed.push(i); } });
      if (numbers.every((i) => around(i, n).filter((j) => state[j] === 1).length === grid[i])) {
        if (!count && out) state.forEach((s, i) => (out[i] = s === 1));
        count++;
      }
      changed.forEach((i) => (state[i] = -1));
      return;
    }
    for (let k = 0; k < bestOpts.length; k++) {
      const changed: number[] = [];
      // Earlier options get no bulb in this branch, so branches do not repeat.
      for (let m = 0; m < k; m++) if (state[bestOpts[m]] === -1) { state[bestOpts[m]] = 0; changed.push(bestOpts[m]); }
      if (state[bestOpts[k]] === -1) { place(bestOpts[k], changed); rec(); }
      changed.forEach((i) => (state[i] = -1));
      if (count >= limit) return;
    }
  };
  rec();
  return count;
}

export function makeLightUp(rng: Rng, n: number, d: number): { grid: Cell[]; bulbs: boolean[] } {
  for (;;) {
    const grid: Cell[] = new Array(n * n).fill(WHITE);
    // Black squares, symmetric like printed puzzles.
    const blacks = Math.round(n * n * (0.2 + rng.next() * 0.06));
    for (let k = 0; k < blacks / 2; k++) {
      const i = rng.int(0, n * n - 1);
      grid[i] = BLANK; grid[n * n - 1 - i] = BLANK;
    }
    // A random set of bulbs that lights everything.
    const sees = sightLines(grid, n);
    const bulbs = grid.map(() => false);
    const lit = grid.map((c) => isBlack(c));
    for (const i of rng.shuffle([...grid.keys()])) {
      if (lit[i]) continue;
      const opts = sees[i].filter((j) => !sees[j].some((o) => bulbs[o]));
      if (!opts.length) break;
      const b = rng.pick(opts);
      bulbs[b] = true;
      for (const j of sees[b]) lit[j] = true;
    }
    if (!lit.every(Boolean)) continue;
    // Number every black square, then hide numbers while the solution stays unique.
    grid.forEach((c, i) => { if (isBlack(c)) grid[i] = around(i, n).filter((j) => bulbs[j]).length; });
    if (solveLightUp(grid, n) !== 1) continue;
    const keepAll = 1 - d;
    for (const i of rng.shuffle([...grid.keys()])) {
      if (!isBlack(grid[i]) || rng.next() < keepAll * 0.3) continue;
      const v = grid[i];
      grid[i] = BLANK;
      if (solveLightUp(grid, n) !== 1) grid[i] = v;
    }
    return { grid, bulbs };
  }
}

const game: GameDef = {
  id: 'light-up',
  icon: '🕯️',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Light Up', desc: 'Place lamps until every white square is lit', help: 'Tap a white square to put a 💡 there; tap again to mark it with a dot, and once more to clear it. A lamp lights its whole row and column until a black square.\nLight every white square. Two lamps can never shine on each other, and a black square with a number must have exactly that many lamps right next to it (up, down, left, right).', status: 'Dark squares: {n}' },
    es: { name: 'Ilumina', desc: 'Pon lámparas hasta que todas las casillas blancas tengan luz', help: 'Toca una casilla blanca para poner una 💡; vuelve a tocar para marcarla con un punto y otra vez para borrarla. Una lámpara ilumina toda su fila y columna hasta una casilla negra.\nIlumina todas las casillas blancas. Dos lámparas nunca pueden alumbrarse entre sí, y una casilla negra con número debe tener exactamente esa cantidad de lámparas pegadas a ella (arriba, abajo, izquierda, derecha).', status: 'Casillas a oscuras: {n}' },
    fr: { name: 'Lumière', desc: 'Placez des lampes jusqu’à éclairer toutes les cases blanches', help: 'Touchez une case blanche pour y mettre une 💡 ; touchez encore pour la marquer d’un point, et une fois de plus pour l’effacer. Une lampe éclaire toute sa ligne et sa colonne jusqu’à une case noire.\nÉclairez toutes les cases blanches. Deux lampes ne peuvent jamais s’éclairer l’une l’autre, et une case noire avec un nombre doit avoir exactement autant de lampes collées à elle (haut, bas, gauche, droite).', status: 'Cases sombres : {n}' },
    pt: { name: 'Ilumine', desc: 'Ponha lâmpadas até todas as casas brancas ficarem iluminadas', help: 'Toque numa casa branca para pôr uma 💡; toque de novo para marcá-la com um ponto e mais uma vez para apagar. Uma lâmpada ilumina toda a sua linha e coluna até uma casa preta.\nIlumine todas as casas brancas. Duas lâmpadas nunca podem iluminar uma à outra, e uma casa preta com número deve ter exatamente essa quantidade de lâmpadas encostadas nela (em cima, embaixo, à esquerda, à direita).', status: 'Casas no escuro: {n}' },
  },
  start(ctx) {
    const n = ctx.scale(6, 10);
    const { grid, bulbs: solution } = makeLightUp(ctx.rng, n, ctx.difficulty.d);
    // 0 nothing, 1 lamp, 2 dot.
    let state = grid.map(() => 0);
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) state = saved.map((v, i) => (isBlack(grid[i]) ? 0 : v));
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));
    let done = false;

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 2, max: 60 });
    const cells = grid.map((c, i) => {
      const el = h('button', { class: 'cell lu-cell' + (isBlack(c) ? ' black' : ''), onclick: () => tap(i) }, c >= 0 && c <= 4 ? String(c) : '');
      el.style.fontSize = cs * 0.5 + 'px';
      board.append(el);
      return el;
    });
    ctx.root.append(board);

    function tap(i: number) {
      if (done || isBlack(grid[i])) return;
      state[i] = (state[i] + 1) % 3;
      ctx.sfx('tap');
      render();
    }
    function render() {
      const r = check(grid, n, state.map((s) => s === 1));
      cells.forEach((el, i) => {
        if (isBlack(grid[i])) { el.classList.toggle('bad', r.over.has(i)); return; }
        el.classList.toggle('lit', r.lit[i]);
        el.classList.toggle('bad', r.clash.has(i));
        el.textContent = state[i] === 1 ? '💡' : state[i] === 2 ? '·' : '';
      });
      ctx.setInfo(ctx.t('status', { n: grid.filter((c, i) => !isBlack(c) && !r.lit[i]).length }));
      if (r.solved && !done) { done = true; ctx.timeout(300, () => ctx.win()); }
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (done) return;
      // Remove a wrong lamp, otherwise put in a missing one.
      const wrong = state.findIndex((s, i) => s === 1 && !solution[i]);
      const i = wrong >= 0 ? wrong : state.findIndex((s, k) => s !== 1 && solution[k]);
      if (i < 0) return;
      state[i] = wrong >= 0 ? 2 : 1;
      ctx.sfx('pop');
      render();
    });
    render();
  },
};

export default game;

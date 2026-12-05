import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

export const fleetFor = (n: number): number[] =>
  n <= 6 ? [3, 2, 2, 1, 1, 1] : n === 7 ? [3, 3, 2, 2, 1, 1, 1] : n === 8 ? [4, 3, 2, 2, 1, 1, 1] : n === 9 ? [4, 3, 3, 2, 2, 1, 1, 1] : [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];

/** Squares of a ship of length `len` at `start`, or null if it does not fit. */
const shipCells = (n: number, start: number, len: number, down: boolean): number[] | null => {
  const x = start % n, y = Math.floor(start / n);
  if (down ? y + len > n : x + len > n) return null;
  return Array.from({ length: len }, (_, k) => (down ? start + k * n : start + k));
};
const touching = (n: number, cells: number[]): number[] => {
  const out = new Set<number>();
  for (const c of cells) {
    const x = c % n, y = Math.floor(c / n);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < n && ny < n) out.add(ny * n + nx);
    }
  }
  return [...out];
};

export interface Clues { rows: number[]; cols: number[]; /** -1 unknown, 0 water, 1 ship */ shown: number[] }

/** Counts fleet placements (up to `limit`) that match the clues. */
export function solveFleet(n: number, fleet: number[], clues: Clues, limit = 2, out?: boolean[]): number {
  const ship = new Array(n * n).fill(false);
  // How many ships touch or cover each square: a new ship may only use squares at 0.
  const block = new Array(n * n).fill(0);
  const rowLeft = clues.rows.slice(), colLeft = clues.cols.slice();
  const sizes = fleet.slice().sort((a, b) => b - a);
  let count = 0;
  const mustShip = clues.shown.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
  const rec = (k: number, minStart: number) => {
    if (count >= limit) return;
    // A shown ship square that no ship can cover any more ends this branch.
    if (mustShip.some((c) => !ship[c] && block[c])) return;
    if (k === sizes.length) {
      if (rowLeft.every((v) => !v) && colLeft.every((v) => !v) && clues.shown.every((s, i) => s !== 1 || ship[i])) {
        if (!count && out) ship.forEach((v, i) => (out[i] = v));
        count++;
      }
      return;
    }
    const len = sizes[k];
    // Same-size ships are placed in increasing order, so each fleet is counted once.
    const from = k > 0 && sizes[k - 1] === len ? minStart : 0;
    for (let start = from; start < n * n; start++) {
      for (const down of len === 1 ? [false] : [false, true]) {
        const cells = shipCells(n, start, len, down);
        if (!cells || cells.some((c) => block[c] || clues.shown[c] === 0)) continue;
        // Row and column totals must still allow it.
        const rows = new Map<number, number>(), cols = new Map<number, number>();
        cells.forEach((c) => { rows.set(Math.floor(c / n), (rows.get(Math.floor(c / n)) ?? 0) + 1); cols.set(c % n, (cols.get(c % n) ?? 0) + 1); });
        if ([...rows].some(([r, v]) => rowLeft[r] < v) || [...cols].some(([c, v]) => colLeft[c] < v)) continue;
        // A shown ship square that this ship skips over in its row... is still fine; checked at the end.
        cells.forEach((c) => (ship[c] = true));
        const near = touching(n, cells);
        near.forEach((c) => block[c]++);
        rows.forEach((v, r) => (rowLeft[r] -= v));
        cols.forEach((v, c) => (colLeft[c] -= v));
        rec(k + 1, start + 1);
        rows.forEach((v, r) => (rowLeft[r] += v));
        cols.forEach((v, c) => (colLeft[c] += v));
        near.forEach((c) => block[c]--);
        cells.forEach((c) => (ship[c] = false));
        if (count >= limit) return;
      }
    }
  };
  rec(0, 0);
  return count;
}

export function makeFleet(rng: Rng, n: number, d: number): { ship: boolean[]; clues: Clues } {
  const fleet = fleetFor(n);
  for (;;) {
    const ship = new Array(n * n).fill(false);
    const block = new Array(n * n).fill(false);
    let ok = true;
    for (const len of fleet) {
      const spots: number[][] = [];
      for (let s = 0; s < n * n; s++) for (const down of [false, true]) {
        const cells = shipCells(n, s, len, down);
        if (cells && !cells.some((c) => block[c])) spots.push(cells);
      }
      if (!spots.length) { ok = false; break; }
      const cells = rng.pick(spots);
      cells.forEach((c) => (ship[c] = true));
      touching(n, cells).forEach((c) => (block[c] = true));
    }
    if (!ok) continue;
    const rows = Array.from({ length: n }, (_, r) => ship.slice(r * n, r * n + n).filter(Boolean).length);
    const cols = Array.from({ length: n }, (_, c) => ship.filter((v, i) => v && i % n === c).length);
    const clues: Clues = { rows, cols, shown: new Array(n * n).fill(-1) };
    // Show squares until only one fleet fits; easy levels show a few more.
    // Ship squares tell more, so they are shown first more often.
    const shipSq = rng.shuffle([...ship.keys()].filter((i) => ship[i]));
    const waterSq = rng.shuffle([...ship.keys()].filter((i) => !ship[i]));
    const order: number[] = [];
    while (shipSq.length || waterSq.length) order.push(((rng.chance(0.65) && shipSq.length) || !waterSq.length ? shipSq : waterSq).pop()!);
    let k = 0;
    while (solveFleet(n, fleet, clues) > 1 && k < order.length) {
      const i = order[k++];
      clues.shown[i] = ship[i] ? 1 : 0;
    }
    for (let extra = Math.round((1 - d) * 3); extra > 0 && k < order.length; extra--) {
      const i = order[k++];
      clues.shown[i] = ship[i] ? 1 : 0;
    }
    return { ship, clues };
  }
}

const game: GameDef = {
  id: 'battleships',
  icon: '🚢',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Battleships', desc: 'Find the hidden fleet from the numbers on the edges', help: 'The whole fleet shown under the grid is hidden in it. The numbers say how many ship squares each row and column has. Ships are straight and never touch each other, not even diagonally.\nTap a square once to mark water 🌊, twice to mark a ship ■, and a third time to clear it. Squares shown at the start are already right.', status: 'Ship squares: {a}/{b}' },
    es: { name: 'Batalla naval', desc: 'Encuentra la flota escondida con los números de los bordes', help: 'Toda la flota que aparece bajo la cuadrícula está escondida en ella. Los números dicen cuántas casillas de barco tiene cada fila y columna. Los barcos son rectos y nunca se tocan, ni siquiera en diagonal.\nToca una casilla una vez para marcar agua 🌊, dos veces para marcar barco ■ y una tercera para borrarla. Las casillas que se ven al principio ya están bien.', status: 'Casillas de barco: {a}/{b}' },
    fr: { name: 'Bataille navale', desc: 'Retrouvez la flotte cachée grâce aux nombres des bords', help: 'Toute la flotte montrée sous la grille y est cachée. Les nombres indiquent combien de cases de bateau compte chaque ligne et colonne. Les bateaux sont droits et ne se touchent jamais, même en diagonale.\nTouchez une case une fois pour marquer de l’eau 🌊, deux fois pour marquer un bateau ■, et une troisième fois pour l’effacer. Les cases montrées au départ sont déjà justes.', status: 'Cases de bateau : {a}/{b}' },
    pt: { name: 'Batalha naval', desc: 'Encontre a frota escondida com os números das bordas', help: 'Toda a frota mostrada embaixo da grade está escondida nela. Os números dizem quantas casas de navio tem cada linha e coluna. Os navios são retos e nunca se tocam, nem na diagonal.\nToque numa casa uma vez para marcar água 🌊, duas vezes para marcar navio ■ e uma terceira para apagar. As casas mostradas no início já estão certas.', status: 'Casas de navio: {a}/{b}' },
  },
  start(ctx) {
    // Up to 9×9: bigger grids take too long to check for a single answer.
    const n = ctx.scale(6, 9);
    const fleet = fleetFor(n);
    const { ship, clues } = makeFleet(ctx.rng, n, ctx.difficulty.d);
    // 0 unknown, 1 water, 2 ship.
    let state: number[] = clues.shown.map((s) => (s === 1 ? 2 : s === 0 ? 1 : 0));
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) state = saved.map((v, i) => (clues.shown[i] >= 0 ? state[i] : v));
    ctx.autosave(() => state);
    const total = ship.filter(Boolean).length;
    let done = false;

    const W = n + 1;
    const { board, cs } = makeBoard(ctx.root, W, W, { gap: 2, reserveH: 60, max: 52 });
    const cells: HTMLElement[] = [];
    const rowEls: HTMLElement[] = [], colEls: HTMLElement[] = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (x === n && y === n) { board.append(h('div')); continue; }
      if (x === n) { const el = h('div', { class: 'tn-count' }, clues.rows[y]); el.style.fontSize = cs * 0.45 + 'px'; rowEls.push(el); board.append(el); continue; }
      if (y === n) { const el = h('div', { class: 'tn-count' }, clues.cols[x]); el.style.fontSize = cs * 0.45 + 'px'; colEls.push(el); board.append(el); continue; }
      const i = y * n + x;
      const el = h('button', { class: 'cell bs-cell' + (clues.shown[i] >= 0 ? ' given' : ''), onclick: () => tap(i) });
      el.style.fontSize = cs * 0.5 + 'px';
      cells.push(el);
      board.append(el);
    }
    const fleetEl = h('div', { class: 'bs-fleet' }, fleet.map((len) => h('span', { class: 'bs-ship' }, '■'.repeat(len))));
    ctx.root.append(h('div', { class: 'stack' }, board, fleetEl));

    function tap(i: number) {
      if (done || clues.shown[i] >= 0) return;
      state[i] = (state[i] + 1) % 3;
      ctx.sfx('tap');
      render();
    }
    function render() {
      const isShip = (i: number) => state[i] === 2;
      cells.forEach((el, i) => {
        el.classList.toggle('water', state[i] === 1);
        el.classList.toggle('ship', state[i] === 2);
        if (state[i] === 2) {
          const x = i % n, y = Math.floor(i / n);
          const l = x > 0 && isShip(i - 1), r = x < n - 1 && isShip(i + 1), u = y > 0 && isShip(i - n), dn = y < n - 1 && isShip(i + n);
          const R = '45%';
          el.style.setProperty('--r', `${!l && !u ? R : '3px'} ${!r && !u ? R : '3px'} ${!r && !dn ? R : '3px'} ${!l && !dn ? R : '3px'}`);
        }
      });
      const mark = (el: HTMLElement, have: number, want: number) => { el.classList.toggle('ok', have === want); el.classList.toggle('bad', have > want); };
      rowEls.forEach((el, y) => mark(el, state.slice(y * n, y * n + n).filter((s) => s === 2).length, clues.rows[y]));
      colEls.forEach((el, x) => mark(el, state.filter((s, i) => s === 2 && i % n === x).length, clues.cols[x]));
      const placed = state.filter((s) => s === 2).length;
      ctx.setInfo(ctx.t('status', { a: placed, b: total }));
      if (!done && state.every((s, i) => (s === 2) === ship[i])) { done = true; ctx.timeout(300, () => ctx.win()); }
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (done) return;
      // Fix a wrong mark, otherwise reveal a ship square.
      const wrong = state.findIndex((s, i) => (s === 2 && !ship[i]) || (s === 1 && ship[i]));
      const i = wrong >= 0 ? wrong : state.findIndex((s, k) => s !== 2 && ship[k]);
      if (i < 0) return;
      state[i] = ship[i] ? 2 : 1;
      ctx.sfx('pop');
      render();
    });
    render();
  },
};

export default game;

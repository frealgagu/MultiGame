import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { cellSize } from './shared';

export const COLS = 5, ROWS = 7;

/** Grid of values, row 0 at the bottom; 0 is empty. */
export type Grid = number[][];

export const emptyGrid = (): Grid => Array.from({ length: COLS }, () => new Array(ROWS).fill(0));

/** Lets every block fall to the bottom of its column. Returns the squares that moved. */
function settle(g: Grid): Set<string> {
  const moved = new Set<string>();
  for (let c = 0; c < COLS; c++) {
    const vals = g[c].filter(Boolean);
    for (let r = 0; r < ROWS; r++) {
      const v = vals[r] ?? 0;
      if (g[c][r] !== v && v) moved.add(`${c},${r}`);
      g[c][r] = v;
    }
  }
  return moved;
}

/**
 * Drops `value` into column `col` and merges: a block joins every touching block of its value,
 * doubling once per block joined, and chains go on until nothing more merges.
 * Returns the points scored, or -1 if the column is full.
 */
export function drop(g: Grid, col: number, value: number, merged?: Set<string>): number {
  const row = g[col].indexOf(0);
  if (row < 0) return -1;
  g[col][row] = value;
  let score = 0;
  let check: [number, number][] = [[col, row]];
  while (check.length) {
    const next: [number, number][] = [];
    // Higher blocks first, so a block that just landed merges before what sits on it.
    check.sort((a, b) => a[1] - b[1]);
    for (const [c, r] of check) {
      const v = g[c][r];
      if (!v) continue;
      const same = ([[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]] as [number, number][])
        .filter(([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS && g[x][y] === v);
      if (!same.length) continue;
      same.forEach(([x, y]) => (g[x][y] = 0));
      g[c][r] = v * 2 ** same.length;
      score += g[c][r];
      merged?.add(`${c},${r}`);
      next.push([c, r]);
    }
    const moved = settle(g);
    // Whatever fell or grew may merge again; merged blocks may have fallen too.
    check = [...moved].map((k) => k.split(',').map(Number) as [number, number]);
    for (const [c, r] of next) {
      const v = g[c].indexOf(0);
      const top = v < 0 ? ROWS - 1 : v - 1;
      const at = Math.min(r, top);
      if (g[c][at]) check.push([c, at]);
    }
    if (merged) for (const k of moved) merged.add(k);
  }
  return score;
}

const COLORS = ['#7c6cff', '#3fa9f5', '#2ec4b6', '#3ddc84', '#ffc857', '#ff9f43', '#ff6b6b', '#ff6ca8', '#c56cf0', '#5f7dff', '#00b894', '#e17055', '#d63031', '#6c5ce7'];
export const colorFor = (v: number) => COLORS[(Math.log2(v) - 1) % COLORS.length];
const label = (v: number) => (v >= 1e6 ? Math.round(v / 1e5) / 10 + 'M' : v >= 1e4 ? Math.round(v / 100) / 10 + 'K' : String(v));

const game: GameDef = {
  id: 'number-drop',
  icon: '🔟',
  category: 'numbers',
  mode: 'score',
  strings: {
    en: { name: 'Number Drop', desc: 'Drop numbered blocks and merge equal ones', help: 'Tap a column to drop the next block into it. Touching blocks with the same number merge into one: two 4s make an 8, and a block that joins two others at once is doubled twice.\nMerges can set off more merges. The game ends when a column is full and you cannot drop the block anywhere.', status: 'Score: {s} · Best block: {b}' },
    es: { name: 'Bloques numerados', desc: 'Suelta bloques con números y junta los iguales', help: 'Toca una columna para soltar en ella el siguiente bloque. Los bloques con el mismo número que se tocan se juntan en uno: dos 4 forman un 8, y un bloque que se junta con otros dos a la vez se duplica dos veces.\nUna fusión puede provocar otras. La partida termina cuando no puedes soltar el bloque en ninguna columna.', status: 'Puntos: {s} · Mayor bloque: {b}' },
    fr: { name: 'Blocs numérotés', desc: 'Lâchez des blocs numérotés et fusionnez les identiques', help: 'Touchez une colonne pour y lâcher le bloc suivant. Les blocs voisins portant le même nombre fusionnent : deux 4 donnent un 8, et un bloc qui en rejoint deux autres d’un coup est doublé deux fois.\nUne fusion peut en déclencher d’autres. La partie se termine quand vous ne pouvez plus lâcher le bloc dans aucune colonne.', status: 'Score : {s} · Plus grand bloc : {b}' },
    pt: { name: 'Blocos numerados', desc: 'Solte blocos com números e junte os iguais', help: 'Toque numa coluna para soltar nela o próximo bloco. Blocos com o mesmo número que se tocam se juntam em um: dois 4 formam um 8, e um bloco que se junta a outros dois de uma vez dobra duas vezes.\nUma fusão pode provocar outras. O jogo acaba quando você não consegue soltar o bloco em nenhuma coluna.', status: 'Pontos: {s} · Maior bloco: {b}' },
  },
  start(ctx) {
    let grid = emptyGrid();
    let score = 0;
    const nextValue = () => {
      // New blocks follow the biggest one on the board, so the game keeps moving up.
      const top = Math.max(2, ...grid.flat());
      const maxExp = Math.max(1, Math.min(6, Math.log2(top) - 2));
      return 2 ** ctx.rng.int(1, maxExp);
    };
    let next = 2, after = 4;
    const saved = ctx.saved<{ grid: Grid; score: number; next: number; after: number }>();
    if (saved) ({ grid, score, next, after } = saved);
    else { next = nextValue(); after = nextValue(); }
    ctx.autosave(() => ({ grid, score, next, after }));
    let over = false;

    const gap = 6;
    const cs = cellSize(ctx.root, COLS, ROWS + 1.6, gap, 40, 72);
    const preview = h('div', { class: 'nd-next' });
    const board = h('div', { class: 'nd-board' });
    board.style.cssText = `grid-template-columns:repeat(${COLS},${cs}px);grid-template-rows:repeat(${ROWS},${cs}px);gap:${gap}px`;
    const cells: HTMLElement[][] = Array.from({ length: COLS }, () => []);
    for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
      const el = h('div', { class: 'nd-cell' });
      el.style.fontSize = cs * 0.36 + 'px';
      cells[c][r] = el;
      board.append(el);
    }
    const cols = Array.from({ length: COLS }, (_, c) => {
      const el = h('button', { class: 'nd-col', onclick: () => play(c) });
      el.style.cssText = `left:${c * (cs + gap)}px;width:${cs}px`;
      board.append(el);
      return el;
    });
    ctx.root.append(h('div', { class: 'stack' }, preview, board));

    const block = (v: number, size: number) => {
      const el = h('div', { class: 'nd-block' }, label(v));
      el.style.cssText = `background:${colorFor(v)};width:${size}px;height:${size}px;font-size:${size * 0.36}px`;
      return el;
    };

    function render(merged = new Set<string>()) {
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const el = cells[c][r], v = grid[c][r];
        el.textContent = v ? label(v) : '';
        el.style.background = v ? colorFor(v) : '';
        el.classList.toggle('on', !!v);
        el.classList.toggle('pop', merged.has(`${c},${r}`) && !!v);
      }
      cols.forEach((el, c) => el.classList.toggle('full', grid[c].every(Boolean)));
      preview.replaceChildren(block(next, cs * 0.8), block(after, cs * 0.5));
      ctx.setInfo(ctx.t('status', { s: score, b: label(Math.max(2, ...grid.flat())) }));
    }

    function play(c: number) {
      if (over) return;
      const merged = new Set<string>();
      const gained = drop(grid, c, next, merged);
      if (gained < 0) { ctx.sfx('bad'); return; }
      score += gained;
      ctx.sfx(gained ? 'good' : 'tap');
      next = after;
      after = nextValue();
      render(merged);
      // Out of room: no column can take another block.
      if (grid.every((col) => col.every(Boolean))) { over = true; ctx.timeout(500, () => ctx.gameOver({ score })); }
    }
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { const k = Number(e.key); if (k >= 1 && k <= COLS) play(k - 1); });
    render();
  },
};

export default game;

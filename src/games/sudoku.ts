import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

export interface Shape { n: number; bw: number; bh: number }

/** 4×4 for the first levels, 6×6 for easy ones and 9×9 from medium on. */
function shapeFor(d: number): Shape {
  if (d < 0.12) return { n: 4, bw: 2, bh: 2 };
  if (d < 0.32) return { n: 6, bw: 3, bh: 2 };
  return { n: 9, bw: 3, bh: 3 };
}

/** Clues left: fewer as the difficulty grows (9×9: 36 at medium down to 24 at the top). */
function givensFor(n: number, d: number): number {
  if (n === 4) return 7;
  if (n === 6) return Math.round(20 - ((d - 0.12) / 0.2) * 6);
  return Math.round(36 - ((d - 0.32) / 0.68) * 12);
}

/** Counts solutions (up to `limit`) with a bitmask backtracking solver; fills `out` with the first. */
export function solve(grid: number[], s: Shape, limit: number, rng?: Rng, out?: number[]): number {
  const { n, bw, bh } = s;
  const g = grid.slice();
  const full = (1 << (n + 1)) - 2;
  const rows = new Array(n).fill(0), cols = new Array(n).fill(0), boxes = new Array(n).fill(0);
  const box = (i: number) => Math.floor(Math.floor(i / n) / bh) * (n / bw) + Math.floor((i % n) / bw);
  for (let i = 0; i < n * n; i++) if (g[i]) {
    const b = 1 << g[i];
    rows[Math.floor(i / n)] |= b; cols[i % n] |= b; boxes[box(i)] |= b;
  }
  let count = 0;
  const rec = (): boolean => {
    let best = -1, bestMask = 0, bestCount = 99;
    for (let i = 0; i < n * n; i++) {
      if (g[i]) continue;
      const m = full & ~(rows[Math.floor(i / n)] | cols[i % n] | boxes[box(i)]);
      let c = 0;
      for (let v = m; v; v &= v - 1) c++;
      if (c < bestCount) { best = i; bestMask = m; bestCount = c; if (c <= 1) break; }
    }
    if (best < 0) {
      count++;
      if (out && count === 1) g.forEach((v, i) => (out[i] = v));
      return count >= limit;
    }
    const vals: number[] = [];
    for (let v = 1; v <= n; v++) if (bestMask & (1 << v)) vals.push(v);
    if (rng) rng.shuffle(vals);
    const r = Math.floor(best / n), c = best % n, b = box(best);
    for (const v of vals) {
      const bit = 1 << v;
      g[best] = v; rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      if (rec()) return true;
      g[best] = 0; rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
    }
    return false;
  };
  rec();
  return count;
}

const game: GameDef = {
  id: 'sudoku',
  icon: '🔢',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Sudoku', desc: 'Classic number placement, from 4×4 to 9×9', help: 'Fill the grid so that every row, every column and every box contains each number exactly once.\nSelect a square and tap a number. Turn on Notes to write small candidates. Levels grow from 4×4 to 6×6 and 9×9.', left: 'Empty squares: {n}' },
    es: { name: 'Sudoku', desc: 'Coloca números, de 4×4 a 9×9', help: 'Rellena la cuadrícula para que cada fila, cada columna y cada caja contenga cada número una sola vez.\nSelecciona una casilla y toca un número. Activa Notas para apuntar candidatos. Los niveles pasan de 4×4 a 6×6 y 9×9.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Sudoku', desc: 'Placez les chiffres, de 4×4 à 9×9', help: 'Remplissez la grille pour que chaque ligne, chaque colonne et chaque bloc contienne chaque chiffre une seule fois.\nSélectionnez une case et touchez un chiffre. Activez Notes pour noter des candidats. Les niveaux passent de 4×4 à 6×6 puis 9×9.', left: 'Cases vides : {n}' },
    pt: { name: 'Sudoku', desc: 'Posicione números, de 4×4 a 9×9', help: 'Preencha a grade para que cada linha, cada coluna e cada bloco contenha cada número uma única vez.\nSelecione uma casa e toque em um número. Ative Notas para anotar candidatos. Os níveis vão de 4×4 a 6×6 e 9×9.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const s = shapeFor(ctx.difficulty.d);
    const { n, bw, bh } = s;
    const solution = new Array(n * n).fill(0);
    solve(new Array(n * n).fill(0), s, 1, ctx.rng, solution);
    const givensTarget = givensFor(n, ctx.difficulty.d);
    const puzzle = solution.slice();
    for (const i of ctx.rng.shuffle([...puzzle.keys()])) {
      if (puzzle.filter(Boolean).length <= givensTarget) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (solve(puzzle, s, 2) !== 1) puzzle[i] = v;
    }

    const values = puzzle.slice();
    const notes: Set<number>[] = values.map(() => new Set());
    let sel = values.indexOf(0);
    let noteMode = false;
    const saved = ctx.saved<{ values: number[]; notes: number[][] }>();
    if (saved) {
      saved.values.forEach((v, i) => { if (!puzzle[i]) values[i] = v; });
      saved.notes.forEach((list, i) => list.forEach((v) => notes[i].add(v)));
    }
    ctx.autosave(() => ({ values, notes: notes.map((s) => [...s]) }));

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 1, reserveH: 120, max: 64 });
    board.classList.add('sudoku');
    const cells = values.map((_, i) => {
      const c = h('button', { class: 'cell sd-cell' + (puzzle[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
      const r = Math.floor(i / n), col = i % n;
      if (col % bw === 0 && col) c.style.marginLeft = '3px';
      if (r % bh === 0 && r) c.style.marginTop = '3px';
      c.style.fontSize = cs * 0.55 + 'px';
      board.append(c);
      return c;
    });
    board.style.gridTemplateColumns = Array.from({ length: n }, (_, c) => `${c % bw === 0 && c ? cs + 3 : cs}px`).join(' ');
    board.style.gridTemplateRows = Array.from({ length: n }, (_, r) => `${r % bh === 0 && r ? cs + 3 : cs}px`).join(' ');
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: n }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'),
    );
    ctx.root.append(h('div', { class: 'stack' }, board, pad));
    ctx.addTool('✏️ ' + ctx.t('notes'), (b) => { noteMode = b.classList.contains('active'); }, { toggle: true });

    const conflicts = (i: number) => {
      const v = values[i];
      if (!v) return false;
      const r = Math.floor(i / n), c = i % n;
      const br = Math.floor(r / bh) * bh, bc = Math.floor(c / bw) * bw;
      for (let j = 0; j < n * n; j++) {
        if (j === i || values[j] !== v) continue;
        const jr = Math.floor(j / n), jc = j % n;
        if (jr === r || jc === c || (jr >= br && jr < br + bh && jc >= bc && jc < bc + bw)) return true;
      }
      return false;
    };

    function input(v: number) {
      if (sel < 0 || puzzle[sel]) return;
      if (noteMode && v) {
        values[sel] = 0;
        notes[sel].has(v) ? notes[sel].delete(v) : notes[sel].add(v);
      } else {
        values[sel] = values[sel] === v ? 0 : v;
        notes[sel].clear();
      }
      ctx.sfx('tap');
      render();
      if (values.every((x, i) => x === solution[i])) ctx.win();
    }

    function render() {
      const sv = values[sel];
      const sr = Math.floor(sel / n), sc = sel % n;
      cells.forEach((c, i) => {
        const r = Math.floor(i / n), col = i % n;
        const same = Math.floor(r / bh) === Math.floor(sr / bh) && Math.floor(col / bw) === Math.floor(sc / bw);
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('peer', i !== sel && (r === sr || col === sc || same));
        c.classList.toggle('same', !!sv && values[i] === sv && i !== sel);
        c.classList.toggle('bad', conflicts(i));
        if (values[i]) c.textContent = String(values[i]);
        else if (notes[i].size) {
          c.replaceChildren(h('div', { class: 'notes', style: `grid-template-columns:repeat(${bw},1fr)` },
            Array.from({ length: n }, (_, k) => h('span', {}, notes[i].has(k + 1) ? k + 1 : ''))));
        } else c.textContent = '';
      });
      ctx.setInfo(ctx.t('left', { n: values.filter((v) => !v).length }));
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Fix a wrong square if there is one, otherwise fill the selected (or first empty) one.
      const wrong = values.findIndex((v, i) => v && v !== solution[i]);
      const i = wrong >= 0 ? wrong : sel >= 0 && !values[sel] ? sel : values.findIndex((v) => !v);
      if (i < 0) return;
      values[i] = solution[i];
      notes[i].clear();
      sel = i;
      ctx.sfx('pop');
      render();
      if (values.every((x, k) => x === solution[k])) ctx.win();
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const v = Number(e.key);
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
      else if (v >= 1 && v <= n) input(v);
      else if (e.key.startsWith('Arrow')) {
        const r = Math.floor(sel / n), c = sel % n;
        const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] ?? [0, 0];
        sel = ((r + dr + n) % n) * n + ((c + dc + n) % n);
        render();
      }
    });
    render();
  },
};

export default game;

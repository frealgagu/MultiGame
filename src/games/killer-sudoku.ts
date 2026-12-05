import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { DIRS4, makeBoard } from './shared';
import { solve, type Shape } from './sudoku';

export interface KCage { cells: number[]; sum: number }

/** Cells breaking the rules: repeats in a row, column, box or cage, and full cages with the wrong sum. */
export function killerConflicts(values: number[], s: Shape, cages: KCage[]): Set<number> {
  const { n, bw, bh } = s;
  const bad = new Set<number>();
  const box = (i: number) => Math.floor(Math.floor(i / n) / bh) * (n / bw) + Math.floor((i % n) / bw);
  for (let i = 0; i < n * n; i++) {
    if (!values[i]) continue;
    for (let j = 0; j < n * n; j++) {
      if (j === i || values[j] !== values[i]) continue;
      if (Math.floor(i / n) === Math.floor(j / n) || i % n === j % n || box(i) === box(j)) bad.add(i);
    }
  }
  for (const c of cages) {
    const vals = c.cells.map((i) => values[i]);
    vals.forEach((v, k) => { if (v && vals.indexOf(v) !== k) c.cells.forEach((i) => values[i] === v && bad.add(i)); });
    if (vals.every(Boolean) && vals.reduce((a, b) => a + b, 0) !== c.sum) c.cells.forEach((i) => bad.add(i));
  }
  return bad;
}

/** Splits the grid into cages of connected cells with no repeated digit. */
export function makeCages(rng: Rng, sol: number[], n: number, maxSize: number): KCage[] {
  const cageOf = new Array(n * n).fill(-1);
  const cages: KCage[] = [];
  const nb = (c: number) => DIRS4.map(([dx, dy]) => {
    const x = (c % n) + dx, y = Math.floor(c / n) + dy;
    return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
  }).filter((x) => x >= 0);
  for (const start of rng.shuffle([...Array(n * n).keys()])) {
    if (cageOf[start] >= 0) continue;
    const size = rng.int(2, maxSize);
    const cells = [start];
    cageOf[start] = cages.length;
    while (cells.length < size) {
      const opts = cells.flatMap(nb).filter((c) => cageOf[c] < 0 && !cells.some((x) => sol[x] === sol[c]));
      if (!opts.length) break;
      const c = rng.pick(opts);
      cageOf[c] = cages.length;
      cells.push(c);
    }
    cages.push({ cells, sum: cells.reduce((s, c) => s + sol[c], 0) });
  }
  // A lone square would be a free clue: join it to a neighbouring cage when its digit allows.
  for (const c of cages.filter((x) => x.cells.length === 1)) {
    const i = c.cells[0];
    const other = nb(i).map((j) => cages[cageOf[j]]).find((o) => o !== c && o.cells.length < maxSize + 1 && !o.cells.some((x) => sol[x] === sol[i]));
    if (!other) continue;
    other.cells.push(i);
    other.sum += sol[i];
    c.cells = [];
    cageOf[i] = cages.indexOf(other);
  }
  return cages.filter((c) => c.cells.length);
}

const game: GameDef = {
  id: 'killer-sudoku',
  icon: '9️⃣',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Killer Sudoku', desc: 'Sudoku with cages that must add up', help: 'As in sudoku, every row, column and box has each number once.\nThe dashed cages show a sum: their numbers must add up to it, and they cannot repeat inside a cage. There are few or no numbers given.', left: 'Empty squares: {n}' },
    es: { name: 'Sudoku asesino', desc: 'Sudoku con jaulas que deben sumar', help: 'Como en el sudoku, cada fila, columna y bloque tiene cada número una vez.\nLas jaulas punteadas muestran una suma: sus números deben dar ese total y no pueden repetirse dentro de la jaula. Vienen pocos números puestos, o ninguno.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Killer sudoku', desc: 'Un sudoku avec des cages à additionner', help: 'Comme au sudoku, chaque ligne, colonne et bloc contient chaque nombre une fois.\nLes cages en pointillés indiquent une somme : leurs nombres doivent l’atteindre et ne se répètent pas dans une cage. Il y a peu de nombres donnés, voire aucun.', left: 'Cases vides : {n}' },
    pt: { name: 'Sudoku assassino', desc: 'Sudoku com gaiolas que precisam somar', help: 'Como no sudoku, cada linha, coluna e bloco tem cada número uma vez.\nAs gaiolas tracejadas mostram uma soma: seus números devem dar esse total e não se repetem dentro da gaiola. Vêm poucos números colocados, ou nenhum.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const shape: Shape = d < 0.15 ? { n: 4, bw: 2, bh: 2 } : d < 0.35 ? { n: 6, bw: 3, bh: 2 } : { n: 9, bw: 3, bh: 3 };
    const n = shape.n;
    const sol = new Array(n * n).fill(0);
    solve(new Array(n * n).fill(0), shape, 1, ctx.rng, sol);
    const cages = makeCages(ctx.rng, sol, n, d < 0.5 ? 3 : 4);
    const cageOf = new Array(n * n).fill(-1);
    cages.forEach((c, k) => c.cells.forEach((i) => (cageOf[i] = k)));
    const values = new Array(n * n).fill(0);
    const givens = n === 9 ? Math.round(14 * (1 - d)) : Math.round(n * (1 - d));
    ctx.rng.shuffle([...values.keys()]).slice(0, givens).forEach((i) => (values[i] = sol[i]));
    const fixed = values.map(Boolean);
    const saved = ctx.saved<number[]>();
    if (saved?.length === values.length) saved.forEach((v, i) => { if (!fixed[i]) values[i] = v; });
    ctx.autosave(() => values);
    let sel = values.findIndex((v) => !v);

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 0, reserveH: n === 9 ? 112 : 120, max: 64 });
    board.classList.add('ks-board');
    const cells = values.map((_, i) => {
      const x = i % n, y = Math.floor(i / n);
      const c = h('button', { class: 'cell ks-cell' + (fixed[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
      const thick = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) return true;
        return dx ? Math.floor(x / shape.bw) !== Math.floor(nx / shape.bw) : Math.floor(y / shape.bh) !== Math.floor(ny / shape.bh);
      };
      c.style.borderTop = thick(0, -1) ? '2px solid var(--text)' : '1px solid var(--line)';
      c.style.borderLeft = thick(-1, 0) ? '2px solid var(--text)' : '1px solid var(--line)';
      c.style.borderRight = x === n - 1 ? '2px solid var(--text)' : 'none';
      c.style.borderBottom = y === n - 1 ? '2px solid var(--text)' : 'none';
      // Dashed cage outline drawn inside the square.
      const inner = h('span', { class: 'ks-cage' });
      const same = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < n && ny < n && cageOf[ny * n + nx] === cageOf[i];
      };
      inner.style.borderTopStyle = same(0, -1) ? 'none' : 'dashed';
      inner.style.borderBottomStyle = same(0, 1) ? 'none' : 'dashed';
      inner.style.borderLeftStyle = same(-1, 0) ? 'none' : 'dashed';
      inner.style.borderRightStyle = same(1, 0) ? 'none' : 'dashed';
      inner.style.inset = `${same(0, -1) ? 0 : 3}px ${same(1, 0) ? 0 : 3}px ${same(0, 1) ? 0 : 3}px ${same(-1, 0) ? 0 : 3}px`;
      c.append(inner);
      const cage = cages[cageOf[i]];
      const first = cage.cells.reduce((a, b) => (Math.floor(b / n) < Math.floor(a / n) || (Math.floor(b / n) === Math.floor(a / n) && b % n < a % n) ? b : a));
      if (first === i) c.append(h('span', { class: 'ks-sum' }, String(cage.sum)));
      c.append(h('span', { class: 'cd-value' }));
      c.style.fontSize = cs * 0.5 + 'px';
      board.append(c);
      return c;
    });
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: n }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'));
    ctx.root.append(h('div', { class: 'stack' }, board, pad));

    function input(v: number) {
      if (sel < 0 || fixed[sel]) return;
      values[sel] = values[sel] === v ? 0 : v;
      ctx.sfx('tap');
      render();
      if (values.every(Boolean) && !killerConflicts(values, shape, cages).size) ctx.win();
    }

    function render() {
      const bad = killerConflicts(values, shape, cages);
      const selVal = sel >= 0 ? values[sel] : 0;
      cells.forEach((c, i) => {
        (c.lastChild as HTMLElement).textContent = values[i] ? String(values[i]) : '';
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('same', !!selVal && values[i] === selVal && i !== sel);
      });
      ctx.setInfo(ctx.t('left', { n: values.filter((v) => !v).length }));
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const wrong = values.findIndex((v, i) => v && !fixed[i] && v !== sol[i]);
      const i = wrong >= 0 ? wrong : sel >= 0 && !values[sel] ? sel : values.findIndex((v) => !v);
      if (i < 0) return;
      values[i] = sol[i];
      sel = i;
      ctx.sfx('pop');
      render();
      if (values.every(Boolean) && !killerConflicts(values, shape, cages).size) ctx.win();
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const v = Number(e.key);
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
      else if (v >= 1 && v <= n) input(v);
    });
    render();
  },
};

export default game;

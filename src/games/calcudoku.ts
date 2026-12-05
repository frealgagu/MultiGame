import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { latinConflicts, latinSquare } from './latin';
import { DIRS4, makeBoard } from './shared';

type Op = '+' | '−' | '×' | '÷' | '';
interface Cage { cells: number[]; op: Op; target: number }

/** Whether the values of a full cage reach its target with its operation. */
export function cageOk(vals: number[], op: Op, target: number): boolean {
  switch (op) {
    case '': return vals[0] === target;
    case '+': return vals.reduce((s, v) => s + v, 0) === target;
    case '×': return vals.reduce((s, v) => s * v, 1) === target;
    case '−': return Math.abs(vals[0] - vals[1]) === target;
    case '÷': return Math.max(...vals) / Math.min(...vals) === target;
  }
}

const game: GameDef = {
  id: 'calcudoku',
  icon: '➗',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Calcudoku', desc: 'Number grid with math cages', help: 'Fill the grid so that every row and every column contains each number once.\nThe outlined groups (cages) show a target and an operation: their numbers must give the target with that operation. For − and ÷ the order does not matter.\nSelect a square and tap a number.', left: 'Empty squares: {n}' },
    es: { name: 'Calcudoku', desc: 'Cuadrícula de números con jaulas de operaciones', help: 'Rellena la cuadrícula para que cada fila y cada columna contenga cada número una vez.\nLos grupos marcados (jaulas) muestran un resultado y una operación: sus números deben dar ese resultado con esa operación. En − y ÷ el orden no importa.\nSelecciona una casilla y toca un número.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Calcudoku', desc: 'Grille de nombres avec des cages de calcul', help: 'Remplissez la grille pour que chaque ligne et chaque colonne contienne chaque nombre une fois.\nLes groupes entourés (cages) indiquent un résultat et une opération : leurs nombres doivent donner ce résultat avec cette opération. Pour − et ÷, l’ordre n’a pas d’importance.\nSélectionnez une case et touchez un nombre.', left: 'Cases vides : {n}' },
    pt: { name: 'Calcudoku', desc: 'Grade de números com gaiolas de contas', help: 'Preencha a grade para que cada linha e cada coluna tenha cada número uma vez.\nOs grupos marcados (gaiolas) mostram um resultado e uma operação: seus números devem dar esse resultado com essa operação. Em − e ÷ a ordem não importa.\nSelecione uma casa e toque em um número.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const rng = ctx.rng;
    const n = d < 0.3 ? 4 : d < 0.6 ? 5 : d < 0.85 ? 6 : 7;
    const maxCage = d < 0.3 ? 3 : 4;
    const sol = latinSquare(rng, n);

    const nb = (c: number) => DIRS4.map(([dx, dy]) => {
      const x = (c % n) + dx, y = Math.floor(c / n) + dy;
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    }).filter((x) => x >= 0);
    const cageOf = new Array(n * n).fill(-1);
    const cages: Cage[] = [];
    for (const start of rng.shuffle([...Array(n * n).keys()])) {
      if (cageOf[start] >= 0) continue;
      // Single squares are free clues: keep them rare, rarer on hard levels.
      const size = rng.chance(d < 0.3 ? 0.12 : 0.05) ? 1 : rng.int(2, maxCage);
      const cells = [start];
      cageOf[start] = cages.length;
      while (cells.length < size) {
        const opts = cells.flatMap(nb).filter((c) => cageOf[c] < 0);
        if (!opts.length) break;
        const c = rng.pick(opts);
        cageOf[c] = cages.length;
        cells.push(c);
      }
      const vals = cells.map((c) => sol[c]);
      let op: Op;
      if (cells.length === 1) op = '';
      else if (cells.length === 2) {
        const [a, b] = vals;
        const opts: Op[] = ['+', '×', '−', '−'];
        if (Math.max(a, b) % Math.min(a, b) === 0) opts.push('÷', '÷', '÷');
        op = rng.pick(opts);
      } else op = rng.chance(0.5) ? '+' : '×';
      const target = op === '' ? vals[0] : op === '+' ? vals.reduce((s, v) => s + v, 0) : op === '×' ? vals.reduce((s, v) => s * v, 1)
        : op === '−' ? Math.abs(vals[0] - vals[1]) : Math.max(...vals) / Math.min(...vals);
      cages.push({ cells, op, target });
    }

    const values: number[] = new Array(n * n).fill(0);
    cages.forEach((c) => { if (!c.op) values[c.cells[0]] = c.target; });
    const fixed = values.map(Boolean);
    const saved = ctx.saved<number[]>();
    if (saved?.length === values.length) saved.forEach((v, i) => { if (!fixed[i]) values[i] = v; });
    ctx.autosave(() => values);
    let sel = values.findIndex((v) => !v);

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 0, reserveH: 120, max: 68 });
    board.classList.add('cd-board');
    const cells = values.map((_, i) => {
      const c = h('button', { class: 'cell cd-cell' + (fixed[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
      const x = i % n, y = Math.floor(i / n);
      const edge = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= n || ny >= n || cageOf[ny * n + nx] !== cageOf[i];
      };
      c.style.borderTop = edge(0, -1) ? '2px solid var(--text)' : '1px solid var(--line)';
      c.style.borderLeft = edge(-1, 0) ? '2px solid var(--text)' : '1px solid var(--line)';
      c.style.borderRight = x === n - 1 ? '2px solid var(--text)' : 'none';
      c.style.borderBottom = y === n - 1 ? '2px solid var(--text)' : 'none';
      const cage = cages[cageOf[i]];
      if (Math.min(...cage.cells) === i && cage.op) c.append(h('span', { class: 'cd-label' }, `${cage.target}${cage.op}`));
      c.append(h('span', { class: 'cd-value' }));
      c.style.setProperty('--cs', cs + 'px');
      board.append(c);
      return c;
    });
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: n }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'));
    ctx.root.append(h('div', { class: 'stack' }, board, pad));

    const cageState = (k: number) => {
      const vals = cages[k].cells.map((c) => values[c]);
      return vals.every(Boolean) ? (cageOk(vals, cages[k].op, cages[k].target) ? 'ok' : 'bad') : 'open';
    };

    function input(v: number) {
      if (sel < 0 || fixed[sel]) return;
      values[sel] = values[sel] === v ? 0 : v;
      ctx.sfx('tap');
      render();
      if (values.every(Boolean) && !latinConflicts(values, n).size && cages.every((_, k) => cageState(k) === 'ok')) ctx.win();
    }

    function render() {
      const bad = latinConflicts(values, n);
      const states = cages.map((_, k) => cageState(k));
      cells.forEach((c, i) => {
        (c.lastChild as HTMLElement).textContent = values[i] ? String(values[i]) : '';
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('cage-bad', states[cageOf[i]] === 'bad');
      });
      ctx.setInfo(ctx.t('left', { n: values.filter((v) => !v).length }));
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const v = Number(e.key);
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
      else if (v >= 1 && v <= n) input(v);
    });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const wrong = values.findIndex((v, i) => v && !fixed[i] && v !== sol[i]);
      const i = wrong >= 0 ? wrong : sel >= 0 && !values[sel] ? sel : values.findIndex((v) => !v);
      if (i < 0) return;
      values[i] = sol[i];
      sel = i;
      ctx.sfx('pop');
      render();
      if (values.every((v, k) => v === sol[k])) ctx.win();
    });
    render();
  },
};

export default game;

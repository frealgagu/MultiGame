import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

interface Run { cells: number[]; sum: number }

interface Puzzle { N: number; white: boolean[]; solution: number[]; runs: Run[]; across: Map<number, number>; down: Map<number, number> }

/** Random pattern of white cells (row 0 and column 0 hold the clues), filled with digits 1–9 that never repeat in a run. */
export function generate(rng: Rng, N: number, density: number): Puzzle {
  for (;;) {
    const white = Array.from({ length: N * N }, (_, i) => i % N > 0 && i >= N && rng.chance(density));
    const runLen = (i: number, dx: number) => {
      let len = 1;
      for (let j = i - dx; white[j] && (dx === 1 ? j % N > 0 : j >= N); j -= dx) len++;
      for (let j = i + dx; j < N * N && white[j] && (dx === 1 ? j % N > 0 : true); j += dx) len++;
      return len;
    };
    for (let i = 0; i < N * N; i++) if (white[i] && runLen(i, 1) === 1 && runLen(i, N) === 1) white[i] = false;
    const cells = white.flatMap((w, i) => (w ? [i] : []));
    if (cells.length < (N - 1) * (N - 1) * 0.45) continue;

    // Runs of two or more white cells, in both directions.
    const runs: Run[] = [];
    const across = new Map<number, number>(), down = new Map<number, number>();
    const runOf: number[][] = white.map(() => []);
    for (const [dx, clues] of [[1, across], [N, down]] as [number, Map<number, number>][]) {
      for (let i = 0; i < N * N; i++) {
        if (white[i] || !white[i + dx] || (dx === 1 && (i + 1) % N === 0)) continue;
        const run: number[] = [];
        for (let j = i + dx; j < N * N && white[j] && !(dx === 1 && j % N === 0); j += dx) run.push(j);
        if (run.length < 2) continue;
        clues.set(i, runs.length);
        run.forEach((c) => runOf[c].push(runs.length));
        runs.push({ cells: run, sum: 0 });
      }
    }

    const solution = new Array(N * N).fill(0);
    let steps = 0;
    const fill = (k: number): boolean => {
      if (k === cells.length) return true;
      if (++steps > 20000) return false;
      const c = cells[k];
      for (const v of rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        if (runOf[c].some((r) => runs[r].cells.some((o) => solution[o] === v))) continue;
        solution[c] = v;
        if (fill(k + 1)) return true;
        solution[c] = 0;
      }
      return false;
    };
    if (!fill(0)) continue;
    runs.forEach((r) => (r.sum = r.cells.reduce((s, c) => s + solution[c], 0)));
    return { N, white, solution, runs, across, down };
  }
}

const game: GameDef = {
  id: 'kakuro',
  icon: '#️⃣',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Kakuro', desc: 'Number crossword with sums', help: 'Fill the white squares with digits from 1 to 9.\nEach clue is the sum of the digits of the row to its right (top number) or of the column below it (bottom number). A digit cannot repeat within the same sum.\nSelect a square and tap a digit. Easy levels start with some digits placed.', left: 'Empty squares: {n}' },
    es: { name: 'Kakuro', desc: 'Crucigrama de números con sumas', help: 'Rellena las casillas blancas con dígitos del 1 al 9.\nCada pista es la suma de los dígitos de la fila a su derecha (número de arriba) o de la columna debajo (número de abajo). Un dígito no puede repetirse dentro de la misma suma.\nSelecciona una casilla y toca un dígito. Los niveles fáciles empiezan con algunos dígitos puestos.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Kakuro', desc: 'Mots croisés de nombres avec des sommes', help: 'Remplissez les cases blanches avec des chiffres de 1 à 9.\nChaque indice est la somme des chiffres de la ligne à sa droite (nombre du haut) ou de la colonne en dessous (nombre du bas). Un chiffre ne peut pas se répéter dans une même somme.\nSélectionnez une case et touchez un chiffre. Les niveaux faciles commencent avec quelques chiffres placés.', left: 'Cases vides : {n}' },
    pt: { name: 'Kakuro', desc: 'Palavras cruzadas de números com somas', help: 'Preencha as casas brancas com dígitos de 1 a 9.\nCada pista é a soma dos dígitos da linha à direita (número de cima) ou da coluna abaixo (número de baixo). Um dígito não pode se repetir na mesma soma.\nSelecione uma casa e toque em um dígito. Os níveis fáceis começam com alguns dígitos colocados.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const N = ctx.scale(5, 9);
    const p = generate(ctx.rng, N, 0.72 + 0.08 * d);
    const givenRatio = d < 0.2 ? 0.3 : d < 0.45 ? 0.15 : d < 0.7 ? 0.05 : 0;
    const given = p.white.map((w) => w && ctx.rng.chance(givenRatio));
    const values = p.solution.map((v, i) => (given[i] ? v : 0));
    const saved = ctx.saved<number[]>();
    if (saved?.length === values.length) saved.forEach((v, i) => { if (p.white[i] && !given[i]) values[i] = v; });
    ctx.autosave(() => values);
    let sel = values.findIndex((v, i) => p.white[i] && !v);

    const { board, cs } = makeBoard(ctx.root, N, N, { gap: 2, reserveH: 120, max: 60 });
    board.classList.add('kk-board');
    const cells = values.map((_, i) => {
      if (!p.white[i]) {
        const a = p.across.get(i), dn = p.down.get(i);
        const c = h('div', { class: 'cell kk-clue' + (a !== undefined || dn !== undefined ? ' has' : '') },
          a !== undefined ? h('span', { class: 'kk-a' }, p.runs[a].sum) : null,
          dn !== undefined ? h('span', { class: 'kk-d' }, p.runs[dn].sum) : null);
        c.style.fontSize = cs * 0.3 + 'px';
        board.append(c);
        return c;
      }
      const c = h('button', { class: 'cell kk-cell' + (given[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
      c.style.fontSize = cs * 0.55 + 'px';
      board.append(c);
      return c;
    });
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: 9 }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'));
    ctx.root.append(h('div', { class: 'stack' }, board, pad));

    function input(v: number) {
      if (sel < 0 || given[sel]) return;
      values[sel] = values[sel] === v ? 0 : v;
      ctx.sfx('tap');
      render();
      if (p.runs.every((r) => r.cells.every((c) => values[c]) && new Set(r.cells.map((c) => values[c])).size === r.cells.length &&
        r.cells.reduce((s, c) => s + values[c], 0) === r.sum)) ctx.win();
    }

    function render() {
      const bad = new Set<number>();
      const badClue = new Set<number>();
      p.runs.forEach((r, k) => {
        const vals = r.cells.map((c) => values[c]);
        r.cells.forEach((c, j) => { if (vals[j] && vals.indexOf(vals[j]) !== j) { bad.add(c); bad.add(r.cells[vals.indexOf(vals[j])]); } });
        const sum = vals.reduce((s, v) => s + v, 0);
        if (sum > r.sum || (vals.every(Boolean) && sum !== r.sum)) badClue.add(k);
      });
      cells.forEach((c, i) => {
        if (!p.white[i]) {
          const a = p.across.get(i), dn = p.down.get(i);
          c.querySelector('.kk-a')?.classList.toggle('bad', a !== undefined && badClue.has(a));
          c.querySelector('.kk-d')?.classList.toggle('bad', dn !== undefined && badClue.has(dn));
          return;
        }
        c.textContent = values[i] ? String(values[i]) : '';
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('bad', bad.has(i));
      });
      ctx.setInfo(ctx.t('left', { n: values.filter((v, i) => p.white[i] && !v).length }));
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const v = Number(e.key);
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
      else if (v >= 1 && v <= 9) input(v);
    });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const wrong = values.findIndex((v, i) => v && !given[i] && v !== p.solution[i]);
      const i = wrong >= 0 ? wrong : sel >= 0 && !values[sel] ? sel : values.findIndex((v, k) => p.white[k] && !v);
      if (i < 0) return;
      values[i] = p.solution[i];
      sel = i;
      ctx.sfx('pop');
      render();
      if (values.every((v, k) => !p.white[k] || v === p.solution[k])) ctx.win();
    });
    render();
  },
};

export default game;

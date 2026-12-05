import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { latinConflicts, latinSquare } from './latin';
import { cellSize } from './shared';

/** An inequality between two neighbouring cells: the value at `a` is smaller than the one at `b`. */
export interface Ineq { a: number; b: number }

/** Inequalities broken by the (filled) values. */
export const brokenIneqs = (values: number[], ineqs: Ineq[]) => ineqs.filter((q) => values[q.a] && values[q.b] && values[q.a] >= values[q.b]);

const game: GameDef = {
  id: 'futoshiki',
  icon: '⚖️',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Futoshiki', desc: 'Fill the grid following the greater and less than signs', help: 'Put the numbers 1 to N in every row and every column, without repeating.\nThe signs between squares must hold: the open side of < and > faces the larger number. Some numbers come already placed.', left: 'Empty squares: {n}' },
    es: { name: 'Futoshiki', desc: 'Llena la cuadrícula respetando los signos de mayor y menor', help: 'Pon los números del 1 al N en cada fila y cada columna, sin repetir.\nLos signos entre casillas deben cumplirse: el lado abierto de < y > apunta al número mayor. Algunos números ya vienen puestos.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Futoshiki', desc: 'Remplissez la grille en respectant les signes plus grand et plus petit', help: 'Placez les nombres de 1 à N dans chaque ligne et chaque colonne, sans répétition.\nLes signes entre les cases doivent être respectés : le côté ouvert de < et > est tourné vers le plus grand nombre. Certains nombres sont déjà placés.', left: 'Cases vides : {n}' },
    pt: { name: 'Futoshiki', desc: 'Preencha a grade respeitando os sinais de maior e menor', help: 'Coloque os números de 1 a N em cada linha e cada coluna, sem repetir.\nOs sinais entre as casas devem ser cumpridos: o lado aberto de < e > fica voltado para o número maior. Alguns números já vêm colocados.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const rng = ctx.rng;
    const n = d < 0.2 ? 4 : d < 0.5 ? 5 : d < 0.8 ? 6 : 7;
    const sol = latinSquare(rng, n);
    const ineqs: Ineq[] = [];
    const share = 0.55 - 0.2 * d;
    for (let i = 0; i < n * n; i++) {
      for (const j of [i + 1, i + n]) {
        if ((j === i + 1 && j % n === 0) || j >= n * n || !rng.chance(share)) continue;
        ineqs.push(sol[i] < sol[j] ? { a: i, b: j } : { a: j, b: i });
      }
    }
    const values = new Array(n * n).fill(0);
    const givens = Math.max(1, Math.round(n * n * (0.22 - 0.16 * d)));
    rng.shuffle([...values.keys()]).slice(0, givens).forEach((i) => (values[i] = sol[i]));
    const fixed = values.map(Boolean);
    const saved = ctx.saved<number[]>();
    if (saved?.length === values.length) saved.forEach((v, i) => { if (!fixed[i]) values[i] = v; });
    ctx.autosave(() => values);
    let sel = values.findIndex((v) => !v);

    const gap = 16;
    const cs = Math.min(cellSize(ctx.root, n, n, gap, 130, 64));
    const grid = h('div', { class: 'fu-board' });
    grid.style.gridTemplateColumns = Array.from({ length: 2 * n - 1 }, (_, k) => (k % 2 ? `${gap}px` : `${cs}px`)).join(' ');
    grid.style.gridTemplateRows = grid.style.gridTemplateColumns;
    const cells: HTMLElement[] = [];
    const signFor = (i: number, j: number) => {
      const q = ineqs.find((x) => (x.a === i && x.b === j) || (x.a === j && x.b === i));
      if (!q) return '';
      const horiz = j === i + 1;
      // Pointing from the smaller to the larger: "<" means the left/top one is smaller.
      return horiz ? (q.a === i ? '<' : '>') : q.a === i ? '∧' : '∨';
    };
    const signEls: { el: HTMLElement; q: Ineq | undefined }[] = [];
    for (let r = 0; r < 2 * n - 1; r++) for (let c = 0; c < 2 * n - 1; c++) {
      if (r % 2 === 0 && c % 2 === 0) {
        const i = (r / 2) * n + c / 2;
        const el = h('button', { class: 'cell fu-cell' + (fixed[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
        el.style.fontSize = cs * 0.55 + 'px';
        cells[i] = el;
        grid.append(el);
      } else if (r % 2 === 0 && c % 2 === 1) {
        const i = (r / 2) * n + (c - 1) / 2;
        const el = h('div', { class: 'fu-sign' }, signFor(i, i + 1));
        signEls.push({ el, q: ineqs.find((x) => (x.a === i && x.b === i + 1) || (x.a === i + 1 && x.b === i)) });
        grid.append(el);
      } else if (r % 2 === 1 && c % 2 === 0) {
        const i = ((r - 1) / 2) * n + c / 2;
        const el = h('div', { class: 'fu-sign' }, signFor(i, i + n));
        signEls.push({ el, q: ineqs.find((x) => (x.a === i && x.b === i + n) || (x.a === i + n && x.b === i)) });
        grid.append(el);
      } else grid.append(h('div'));
    }
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: n }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'));
    ctx.root.append(h('div', { class: 'stack' }, grid, pad));

    function input(v: number) {
      if (sel < 0 || fixed[sel]) return;
      values[sel] = values[sel] === v ? 0 : v;
      ctx.sfx('tap');
      render();
      if (values.every(Boolean) && !latinConflicts(values, n).size && !brokenIneqs(values, ineqs).length) ctx.win();
    }

    function render() {
      const bad = latinConflicts(values, n);
      const broken = new Set(brokenIneqs(values, ineqs));
      cells.forEach((c, i) => {
        c.textContent = values[i] ? String(values[i]) : '';
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('bad', bad.has(i));
      });
      signEls.forEach(({ el, q }) => el.classList.toggle('bad', !!q && broken.has(q)));
      ctx.setInfo(ctx.t('left', { n: values.filter((v) => !v).length }));
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Fix a wrong square if there is one, otherwise fill the selected (or first empty) one.
      const wrong = values.findIndex((v, i) => v && !fixed[i] && v !== sol[i]);
      const i = wrong >= 0 ? wrong : sel >= 0 && !values[sel] ? sel : values.findIndex((v) => !v);
      if (i < 0) return;
      values[i] = sol[i];
      sel = i;
      ctx.sfx('pop');
      render();
      if (values.every((v, k) => v === sol[k])) ctx.win();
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

import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { latinConflicts, latinSquare } from './latin';
import { makeBoard } from './shared';

/** How many buildings are seen from the start of a line (taller ones hide the shorter ones behind). */
export function visible(line: number[]): number {
  let max = 0, seen = 0;
  for (const v of line) if (v > max) { max = v; seen++; }
  return seen;
}

const game: GameDef = {
  id: 'skyscrapers',
  icon: '🏙️',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Skyscrapers', desc: 'Place buildings so the right number is seen from each side', help: 'Each square holds a building from 1 to the size of the grid, and every row and column has one building of each height.\nThe numbers around the grid tell how many buildings you see from that side: taller buildings hide the shorter ones behind them.\nHard levels hide some of the numbers.', left: 'Empty squares: {n}' },
    es: { name: 'Rascacielos', desc: 'Coloca edificios para que se vean los indicados desde cada lado', help: 'Cada casilla tiene un edificio de altura 1 hasta el tamaño de la cuadrícula, y cada fila y columna tiene un edificio de cada altura.\nLos números alrededor indican cuántos edificios se ven desde ese lado: los más altos tapan a los más bajos que están detrás.\nLos niveles difíciles ocultan algunos números.', left: 'Casillas vacías: {n}' },
    fr: { name: 'Gratte-ciel', desc: 'Placez les immeubles pour voir le bon nombre depuis chaque côté', help: 'Chaque case contient un immeuble de hauteur 1 jusqu’à la taille de la grille, et chaque ligne et colonne a un immeuble de chaque hauteur.\nLes nombres autour de la grille indiquent combien d’immeubles on voit de ce côté : les plus hauts cachent les plus bas situés derrière.\nLes niveaux difficiles cachent certains nombres.', left: 'Cases vides : {n}' },
    pt: { name: 'Arranha-céus', desc: 'Posicione prédios para ver a quantidade certa de cada lado', help: 'Cada casa tem um prédio de altura 1 até o tamanho da grade, e cada linha e coluna tem um prédio de cada altura.\nOs números ao redor indicam quantos prédios se veem daquele lado: os mais altos escondem os mais baixos atrás deles.\nOs níveis difíceis escondem alguns números.', left: 'Casas vazias: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.25 ? 4 : d < 0.6 ? 5 : 6;
    const sol = latinSquare(ctx.rng, n);
    const line = (side: number, k: number) => Array.from({ length: n }, (_, j) => {
      switch (side) {
        case 0: return k + j * n; // top, looking down column k
        case 1: return k * n + n - 1 - j; // right, looking left along row k
        case 2: return k + (n - 1 - j) * n; // bottom
        default: return k * n + j; // left
      }
    });
    const keep = 1 - 0.45 * Math.max(0, d - 0.3) / 0.7;
    const clues = [0, 1, 2, 3].map((side) => Array.from({ length: n }, (_, k) => (ctx.rng.chance(keep) ? visible(line(side, k).map((i) => sol[i])) : 0)));
    // A few buildings already placed on the easiest levels.
    const givens = d < 0.2 ? Math.round(n * 0.75) : d < 0.45 ? 1 : 0;
    const fixed = new Array(n * n).fill(false);
    ctx.rng.shuffle([...Array(n * n).keys()]).slice(0, givens).forEach((i) => (fixed[i] = true));
    const values = sol.map((v, i) => (fixed[i] ? v : 0));
    const saved = ctx.saved<number[]>();
    if (saved?.length === values.length) saved.forEach((v, i) => { if (!fixed[i]) values[i] = v; });
    ctx.autosave(() => values);
    let sel = values.findIndex((v) => !v);

    const W = n + 2;
    const { board, cs } = makeBoard(ctx.root, W, W, { gap: 3, reserveH: 120, max: 60 });
    const clueEls: HTMLElement[][] = [[], [], [], []];
    const cells: HTMLElement[] = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const inside = x > 0 && y > 0 && x <= n && y <= n;
      if (inside) {
        const i = (y - 1) * n + x - 1;
        const c = h('button', { class: 'cell sky-cell' + (fixed[i] ? ' given' : ''), onclick: () => { sel = i; render(); } });
        cells.push(c);
        board.append(c);
        continue;
      }
      let side = -1, k = -1;
      if (y === 0 && x > 0 && x <= n) { side = 0; k = x - 1; }
      else if (x === W - 1 && y > 0 && y <= n) { side = 1; k = y - 1; }
      else if (y === W - 1 && x > 0 && x <= n) { side = 2; k = x - 1; }
      else if (x === 0 && y > 0 && y <= n) { side = 3; k = y - 1; }
      const el = h('div', { class: 'sky-clue' }, side >= 0 && clues[side][k] ? clues[side][k] : '');
      el.style.fontSize = cs * 0.45 + 'px';
      if (side >= 0) clueEls[side][k] = el;
      board.append(el);
    }
    // Cells are added row by row, but the inside loop skips clue squares, so `cells` is already in grid order.
    cells.forEach((c) => (c.style.fontSize = cs * 0.55 + 'px'));
    const pad = h('div', { class: 'numpad' },
      Array.from({ length: n }, (_, i) => h('button', { onclick: () => input(i + 1) }, i + 1)),
      h('button', { onclick: () => input(0) }, '⌫'));
    ctx.root.append(h('div', { class: 'stack' }, board, pad));

    const clueState = (side: number, k: number) => {
      const want = clues[side][k];
      if (!want) return 'none';
      const vals = line(side, k).map((i) => values[i]);
      if (!vals.every(Boolean)) return 'open';
      return visible(vals) === want ? 'ok' : 'bad';
    };

    function input(v: number) {
      if (sel < 0 || fixed[sel]) return;
      values[sel] = values[sel] === v ? 0 : v;
      ctx.sfx('tap');
      render();
      if (values.every(Boolean) && !latinConflicts(values, n).size &&
        [0, 1, 2, 3].every((s) => clues[s].every((_, k) => clueState(s, k) !== 'bad'))) ctx.win();
    }

    function render() {
      const bad = latinConflicts(values, n);
      cells.forEach((c, i) => {
        c.textContent = values[i] ? String(values[i]) : '';
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('bad', bad.has(i));
        c.style.setProperty('--h', String(values[i] / n));
      });
      clueEls.forEach((list, s) => list.forEach((el, k) => {
        const st = clueState(s, k);
        el.classList.toggle('ok', st === 'ok');
        el.classList.toggle('bad', st === 'bad');
      }));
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

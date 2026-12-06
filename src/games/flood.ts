import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

export const FLOOD_COLORS = ['#e8505b', '#3d8bfd', '#2fbf71', '#f5c542', '#a06cd5', '#f08a3c'];

/** Squares joined to the top-left corner by its color. */
export function floodRegion(grid: number[], n: number): Set<number> {
  const c = grid[0];
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % n, y = Math.floor(i / n);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = b * n + a;
      if (a >= 0 && b >= 0 && a < n && b < n && !seen.has(j) && grid[j] === c) { seen.add(j); stack.push(j); }
    }
  }
  return seen;
}

/** Paints the corner region with `color`, so it takes in the neighbors of that color. */
export function flood(grid: number[], n: number, color: number): number[] {
  const out = grid.slice();
  for (const i of floodRegion(grid, n)) out[i] = color;
  return out;
}

export const isFlooded = (grid: number[]) => grid.every((c) => c === grid[0]);

/** A good (not always the best) way to fill the board: each move looks two moves ahead. */
export function floodPlan(grid: number[], n: number, colors: number, limit = 200): number[] {
  const plan: number[] = [];
  let g = grid;
  while (!isFlooded(g) && plan.length < limit) {
    let best = -1, bestScore = -1;
    for (let c = 0; c < colors; c++) {
      if (c === g[0]) continue;
      const a = flood(g, n, c);
      let score = floodRegion(a, n).size * 2;
      if (!isFlooded(a)) {
        let more = 0;
        for (let c2 = 0; c2 < colors; c2++) if (c2 !== c) more = Math.max(more, floodRegion(flood(a, n, c2), n).size);
        score += more;
      } else score += n * n * 10;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    plan.push(best);
    g = flood(g, n, best);
  }
  return plan;
}

export function makeFlood(rng: Rng, d: number): { n: number; colors: number; grid: number[]; moves: number } {
  const n = Math.round(6 + d * 8);
  const colors = d < 0.25 ? 4 : d < 0.7 ? 5 : 6;
  const grid = Array.from({ length: n * n }, () => rng.int(0, colors - 1));
  const plan = floodPlan(grid, n, colors);
  const slack = d < 0.3 ? 4 : d < 0.6 ? 2 : d < 0.85 ? 1 : 0;
  return { n, colors, grid, moves: plan.length + slack };
}

const game: GameDef = {
  id: 'flood',
  icon: '🌊',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Flood It', desc: 'Fill the whole board with one color in a few moves', help: 'The colored patch starts in the top-left corner. Tap a color and the patch turns that color, taking in every neighboring square of the same color.\nFill the whole board with a single color before you run out of moves.', status: 'Moves: {a}/{b}', lost: 'No moves left' },
    es: { name: 'Inunda el tablero', desc: 'Llena todo el tablero de un solo color en pocos movimientos', help: 'La mancha de color empieza en la esquina de arriba a la izquierda. Toca un color y la mancha cambia a ese color, absorbiendo los cuadros vecinos del mismo color.\nLlena todo el tablero de un solo color antes de quedarte sin movimientos.', status: 'Movimientos: {a}/{b}', lost: 'No quedan movimientos' },
    fr: { name: 'Inondation', desc: 'Remplissez tout le plateau d’une seule couleur en peu de coups', help: 'La tache de couleur part du coin en haut à gauche. Touchez une couleur : la tache prend cette couleur et absorbe les cases voisines de la même couleur.\nRemplissez tout le plateau d’une seule couleur avant d’être à court de coups.', status: 'Coups : {a}/{b}', lost: 'Plus de coups' },
    pt: { name: 'Inunde o tabuleiro', desc: 'Encha todo o tabuleiro com uma só cor em poucos movimentos', help: 'A mancha de cor começa no canto de cima à esquerda. Toque em uma cor e a mancha muda para essa cor, absorvendo os quadrados vizinhos da mesma cor.\nEncha todo o tabuleiro com uma só cor antes que acabem os movimentos.', status: 'Movimentos: {a}/{b}', lost: 'Acabaram os movimentos' },
  },
  start(ctx) {
    const { n, colors, grid: start, moves } = makeFlood(ctx.rng, ctx.difficulty.d);
    let grid = start;
    const played: number[] = [];
    for (const c of ctx.saved<number[]>() ?? []) { if (played.length >= moves) break; grid = flood(grid, n, c); played.push(c); }
    ctx.autosave(() => (played.length ? played : undefined));
    let over = false;

    const { board } = makeBoard(ctx.root, n, n, { gap: 0, max: 44, reserveH: 80 });
    board.classList.add('fl-board');
    const cells = grid.map(() => {
      const el = h('div', { class: 'fl-cell' });
      board.append(el);
      return el;
    });
    const pad = h('div', { class: 'fl-pad' }, Array.from({ length: colors }, (_, c) =>
      h('button', { class: 'fl-color', style: `background:${FLOOD_COLORS[c]}`, onclick: () => pick(c) })));
    ctx.root.append(board, pad);

    function render(wave = false) {
      const region = floodRegion(grid, n);
      grid.forEach((c, i) => {
        const el = cells[i];
        el.style.background = FLOOD_COLORS[c];
        if (wave && region.has(i)) el.style.transitionDelay = ((i % n) + Math.floor(i / n)) * 18 + 'ms';
        else el.style.transitionDelay = '0ms';
      });
      ctx.setInfo(ctx.t('status', { a: played.length, b: moves }));
    }

    function pick(c: number) {
      if (over || c === grid[0]) return;
      [...pad.children].forEach((b) => b.classList.remove('hint'));
      grid = flood(grid, n, c);
      played.push(c);
      ctx.sfx('pop');
      render(true);
      if (isFlooded(grid)) { over = true; ctx.timeout(500, () => ctx.win({ text: ctx.t('status', { a: played.length, b: moves }) })); }
      else if (played.length >= moves) { over = true; ctx.sfx('bad'); ctx.timeout(500, () => ctx.gameOver({ text: ctx.t('lost') })); }
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over) return;
      const c = floodPlan(grid, n, colors, 1)[0];
      const b = pad.children[c] as HTMLElement;
      b.classList.remove('hint');
      void b.offsetWidth;
      b.classList.add('hint');
      ctx.sfx('tap');
    });
    render();
  },
};

export default game;

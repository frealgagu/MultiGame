import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { COLORS, DIRS4, makeBoard } from './shared';

/** Counts placements of one star per row, column and region with no two stars touching (stops at `limit`). */
export function countSolutions(regions: number[], n: number, limit = 2): number {
  let count = 0;
  const colUsed = new Array(n).fill(false), regUsed = new Array(n).fill(false);
  const rec = (row: number, prev: number) => {
    if (count >= limit) return;
    if (row === n) { count++; return; }
    for (let c = 0; c < n; c++) {
      const r = regions[row * n + c];
      if (colUsed[c] || regUsed[r] || (prev >= 0 && Math.abs(prev - c) <= 1)) continue;
      colUsed[c] = regUsed[r] = true;
      rec(row + 1, c);
      colUsed[c] = regUsed[r] = false;
    }
  };
  rec(0, -1);
  return count;
}

/** Star columns by row, with no two in neighbouring rows touching. */
function placeStars(rng: Rng, n: number): number[] {
  for (;;) {
    const cols = rng.shuffle([...Array(n).keys()]);
    if (cols.every((c, r) => r === 0 || Math.abs(c - cols[r - 1]) > 1)) return cols;
  }
}

/** Grows one region around each star until the grid is covered. */
function growRegions(rng: Rng, n: number, stars: number[]): number[] {
  const regions = new Array(n * n).fill(-1);
  stars.forEach((c, r) => (regions[r * n + c] = r));
  let left = n * n - n;
  while (left) {
    const i = rng.int(0, n * n - 1);
    if (regions[i] < 0) continue;
    const [dx, dy] = rng.pick(DIRS4);
    const x = (i % n) + dx, y = Math.floor(i / n) + dy;
    if (x < 0 || y < 0 || x >= n || y >= n || regions[y * n + x] >= 0) continue;
    regions[y * n + x] = regions[i];
    left--;
  }
  return regions;
}

/** Whether the squares of region `r` (ignoring `skip`) are all connected. */
function connected(regions: number[], n: number, r: number, skip: number): boolean {
  const cells = regions.flatMap((v, i) => (v === r && i !== skip ? [i] : []));
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop()!;
    for (const [dx, dy] of DIRS4) {
      const x = (i % n) + dx, y = Math.floor(i / n) + dy;
      const j = y * n + x;
      if (x < 0 || y < 0 || x >= n || y >= n || j === skip || regions[j] !== r || seen.has(j)) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return seen.size === cells.length;
}

/**
 * Grows regions around a valid set of stars, then reshapes their borders square by square
 * while that does not add solutions, until only one is left.
 */
export function generate(rng: Rng, n: number): { regions: number[]; stars: number[] } {
  const stars = placeStars(rng, n);
  const regions = growRegions(rng, n, stars);
  const starCells = new Set(stars.map((c, r) => r * n + c));
  let count = countSolutions(regions, n, 40);
  for (let step = 0; step < 3000 && count > 1; step++) {
    const i = rng.int(0, n * n - 1);
    if (starCells.has(i)) continue;
    const [dx, dy] = rng.pick(DIRS4);
    const x = (i % n) + dx, y = Math.floor(i / n) + dy;
    if (x < 0 || y < 0 || x >= n || y >= n) continue;
    const to = regions[y * n + x], from = regions[i];
    if (to === from || !connected(regions, n, from, i)) continue;
    regions[i] = to;
    const c = countSolutions(regions, n, 40);
    if (c <= count) count = c;
    else regions[i] = from;
  }
  return { regions, stars };
}

/** Stars breaking a rule: two in a row, column or region, or touching. */
export function starConflicts(marks: number[], regions: number[], n: number): Set<number> {
  const bad = new Set<number>();
  const stars = marks.flatMap((m, i) => (m === 2 ? [i] : []));
  for (const a of stars) for (const b of stars) {
    if (a >= b) continue;
    const ax = a % n, ay = Math.floor(a / n), bx = b % n, by = Math.floor(b / n);
    if (ax === bx || ay === by || regions[a] === regions[b] || (Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1)) { bad.add(a); bad.add(b); }
  }
  return bad;
}

const game: GameDef = {
  id: 'stars',
  icon: '🌟',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Star Battle', desc: 'One star in every row, column and region', help: 'Place one star in every row, every column and every colored region. Stars cannot touch, not even diagonally.\nTap a square once to mark it with a dot (no star here) and again to place a star.', status: 'Stars: {a}/{b}' },
    es: { name: 'Estrellas', desc: 'Una estrella en cada fila, columna y región', help: 'Pon una estrella en cada fila, cada columna y cada región de color. Las estrellas no pueden tocarse, ni siquiera en diagonal.\nToca una casilla una vez para marcarla con un punto (aquí no va) y otra vez para poner una estrella.', status: 'Estrellas: {a}/{b}' },
    fr: { name: 'Étoiles', desc: 'Une étoile par ligne, colonne et région', help: 'Placez une étoile dans chaque ligne, chaque colonne et chaque région colorée. Les étoiles ne peuvent pas se toucher, même en diagonale.\nTouchez une case une fois pour la marquer d’un point (pas d’étoile ici) et encore une fois pour poser une étoile.', status: 'Étoiles : {a}/{b}' },
    pt: { name: 'Estrelas', desc: 'Uma estrela em cada linha, coluna e região', help: 'Coloque uma estrela em cada linha, cada coluna e cada região colorida. As estrelas não podem se tocar, nem na diagonal.\nToque em uma casa uma vez para marcá-la com um ponto (aqui não vai) e outra vez para colocar uma estrela.', status: 'Estrelas: {a}/{b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.15 ? 5 : d < 0.35 ? 6 : d < 0.6 ? 7 : d < 0.85 ? 8 : 9;
    const { regions, stars } = generate(ctx.rng, n);
    /** 0 empty, 1 dot, 2 star. */
    let marks = new Array(n * n).fill(0);
    const saved = ctx.saved<number[]>();
    if (saved?.length === marks.length) marks = saved;
    ctx.autosave(() => (marks.some(Boolean) ? marks : undefined));
    const tints = ctx.rng.shuffle(COLORS.slice(0, 10));

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 0, max: 60 });
    board.classList.add('st-board');
    const cells = marks.map((_, i) => {
      const x = i % n, y = Math.floor(i / n);
      const c = h('button', { class: 'cell st-cell', onclick: () => tap(i) });
      c.style.setProperty('--tint', tints[regions[i] % tints.length]);
      const edge = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= n || ny >= n || regions[ny * n + nx] !== regions[i];
      };
      c.style.borderTop = edge(0, -1) ? '3px solid var(--bg)' : '1px solid rgba(0,0,0,0.15)';
      c.style.borderLeft = edge(-1, 0) ? '3px solid var(--bg)' : '1px solid rgba(0,0,0,0.15)';
      c.style.fontSize = cs * 0.6 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    function render() {
      const bad = starConflicts(marks, regions, n);
      cells.forEach((c, i) => {
        c.textContent = marks[i] === 2 ? '⭐' : marks[i] === 1 ? '·' : '';
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('dot', marks[i] === 1);
      });
      ctx.setInfo(ctx.t('status', { a: marks.filter((m) => m === 2).length, b: n }));
    }

    function tap(i: number) {
      marks[i] = (marks[i] + 1) % 3;
      ctx.sfx(marks[i] === 2 ? 'pop' : 'tap');
      render();
      if (marks.filter((m) => m === 2).length === n && !starConflicts(marks, regions, n).size) ctx.win();
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Remove a wrong star, or else place a missing one.
      const wrong = marks.findIndex((m, i) => m === 2 && stars[Math.floor(i / n)] !== i % n);
      const i = wrong >= 0 ? wrong : stars.map((c, r) => r * n + c).find((k) => marks[k] !== 2);
      if (i === undefined) return;
      marks[i] = wrong >= 0 ? 1 : 2;
      ctx.sfx('pop');
      render();
      if (marks.filter((m) => m === 2).length === n && !starConflicts(marks, regions, n).size) ctx.win();
    });
    render();
  },
};

export default game;

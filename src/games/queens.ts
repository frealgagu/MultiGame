import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { DIRS4, makeBoard } from './shared';

export const REGION_COLORS = ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff', '#d7baff', '#ffc6ff', '#c9f0e8', '#e0d6c8', '#f4c2a1'];

/** Counts placements (max 2) with one queen per row, column and region and no touching queens. */
export function countSolutions(n: number, region: number[], out?: number[]): number {
  let count = 0;
  const cur: number[] = [];
  const cols = new Array(n).fill(false), regs = new Array(n).fill(false);
  const rec = (row: number, prevCol: number) => {
    if (count > 1) return;
    if (row === n) { if (!count && out) out.push(...cur); count++; return; }
    for (let c = 0; c < n; c++) {
      const r = region[row * n + c];
      if (cols[c] || regs[r] || Math.abs(c - prevCol) <= 1) continue;
      cols[c] = regs[r] = true;
      cur.push(c);
      rec(row + 1, c);
      cur.pop();
      cols[c] = regs[r] = false;
    }
  };
  rec(0, -9);
  return count;
}

export function generate(n: number, rng: Rng): number[] {
  let best: number[] = [];
  let bestCount = 99;
  for (let attempt = 0; attempt < 120 && bestCount > 1; attempt++) {
    // Queen positions: a permutation with no two queens touching diagonally.
    let perm: number[] = [];
    const place = (row: number): boolean => {
      if (row === n) return true;
      for (const c of rng.shuffle([...Array(n).keys()])) {
        if (perm.includes(c) || (row && Math.abs(perm[row - 1] - c) <= 1)) continue;
        perm.push(c);
        if (place(row + 1)) return true;
        perm.pop();
      }
      return false;
    };
    perm = [];
    place(0);
    // Grow one region from every queen.
    const region = new Array(n * n).fill(-1);
    perm.forEach((c, r) => (region[r * n + c] = r));
    let frontier = perm.map((c, r) => r * n + c);
    while (frontier.length) {
      const i = rng.int(0, frontier.length - 1);
      const cell = frontier[i];
      const opts = DIRS4.map(([dx, dy]) => {
        const x = (cell % n) + dx, y = Math.floor(cell / n) + dy;
        return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
      }).filter((c) => c >= 0 && region[c] < 0);
      if (!opts.length) { frontier.splice(i, 1); continue; }
      const next = rng.pick(opts);
      region[next] = region[cell];
      frontier.push(next);
    }
    const count = countSolutions(n, region);
    if (count < bestCount) { best = region; bestCount = count; }
  }
  return best;
}

const game: GameDef = {
  id: 'queens',
  icon: '👑',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Queens', desc: 'One crown per row, column and color', help: 'Place one 👑 in every row, every column and every colored region.\nTwo crowns can never touch each other, not even diagonally.\nTap once to mark ✕, twice to place a crown, three times to clear.', status: 'Crowns: {a}/{b}' },
    es: { name: 'Reinas', desc: 'Una corona por fila, columna y color', help: 'Coloca una 👑 en cada fila, cada columna y cada región de color.\nDos coronas nunca pueden tocarse, ni siquiera en diagonal.\nToca una vez para marcar ✕, dos veces para poner una corona y tres para borrar.', status: 'Coronas: {a}/{b}' },
    fr: { name: 'Reines', desc: 'Une couronne par ligne, colonne et couleur', help: 'Placez une 👑 dans chaque ligne, chaque colonne et chaque région colorée.\nDeux couronnes ne peuvent jamais se toucher, même en diagonale.\nTouchez une fois pour marquer ✕, deux fois pour poser une couronne, trois fois pour effacer.', status: 'Couronnes : {a}/{b}' },
    pt: { name: 'Rainhas', desc: 'Uma coroa por linha, coluna e cor', help: 'Coloque uma 👑 em cada linha, cada coluna e cada região colorida.\nDuas coroas nunca podem se tocar, nem na diagonal.\nToque uma vez para marcar ✕, duas para pôr uma coroa e três para apagar.', status: 'Coroas: {a}/{b}' },
  },
  start(ctx) {
    const n = ctx.scale(5, 9);
    const region = generate(n, ctx.rng);
    const state = new Array(n * n).fill(0); // 0 empty, 1 ✕, 2 queen
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) saved.forEach((v, i) => (state[i] = v));
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));
    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 0, max: 64 });
    const cells = state.map((_, i) => {
      const c = h('button', { class: 'cell qn-cell', onclick: () => { state[i] = (state[i] + 1) % 3; ctx.sfx('tap'); render(); } });
      c.style.background = REGION_COLORS[region[i]];
      c.style.fontSize = cs * 0.55 + 'px';
      const x = i % n, y = Math.floor(i / n);
      const edge = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= n || ny >= n || region[ny * n + nx] !== region[i];
      };
      c.style.borderTop = edge(0, -1) ? '2px solid #222' : '1px solid rgba(0,0,0,.12)';
      c.style.borderLeft = edge(-1, 0) ? '2px solid #222' : '1px solid rgba(0,0,0,.12)';
      c.style.borderRight = edge(1, 0) ? '2px solid #222' : 'none';
      c.style.borderBottom = edge(0, 1) ? '2px solid #222' : 'none';
      board.append(c);
      return c;
    });
    board.style.borderRadius = '8px';
    board.style.overflow = 'hidden';
    ctx.root.append(board);

    function render() {
      const queens = state.map((s, i) => (s === 2 ? i : -1)).filter((i) => i >= 0);
      const bad = new Set<number>();
      for (const a of queens) for (const b of queens) {
        if (a >= b) continue;
        const ax = a % n, ay = Math.floor(a / n), bx = b % n, by = Math.floor(b / n);
        if (ax === bx || ay === by || region[a] === region[b] || (Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1)) {
          bad.add(a); bad.add(b);
        }
      }
      cells.forEach((c, i) => {
        c.textContent = state[i] === 2 ? '👑' : state[i] === 1 ? '✕' : '';
        c.classList.toggle('bad', bad.has(i));
      });
      ctx.setInfo(ctx.t('status', { a: queens.length, b: n }));
      if (queens.length === n && !bad.size) ctx.win();
    }
    const answer: number[] = [];
    countSolutions(n, region, answer);
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Remove a misplaced crown, otherwise place a missing one.
      const isQueen = (i: number) => answer[Math.floor(i / n)] === i % n;
      const wrong = state.findIndex((s, i) => s === 2 && !isQueen(i));
      const i = wrong >= 0 ? wrong : state.findIndex((s, k) => s !== 2 && isQueen(k));
      if (i < 0) return;
      state[i] = wrong >= 0 ? 1 : 2;
      ctx.sfx('pop');
      render();
    });
    render();
  },
};

export default game;

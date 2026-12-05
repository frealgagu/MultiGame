import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

const GEMS = ['❤️', '💛', '💚', '💙', '💜', '🧡'];
/** Specials: 1 clears its row, 2 its column, 3 the squares around it. */
export interface Gem { k: number; sp: number }
export type M3Grid = (Gem | null)[];

export function findMatches(g: M3Grid, n: number): number[][] {
  const runs: number[][] = [];
  for (const horiz of [true, false]) {
    for (let a = 0; a < n; a++) {
      let run: number[] = [];
      for (let b = 0; b <= n; b++) {
        const i = horiz ? a * n + b : b * n + a;
        const cur = b < n ? g[i] : null;
        if (cur && run.length && g[run[0]]!.k === cur.k) run.push(i);
        else {
          if (run.length >= 3) runs.push(run);
          run = cur ? [i] : [];
        }
      }
    }
  }
  return runs;
}

export function hasMove(g: M3Grid, n: number): boolean {
  for (let i = 0; i < n * n; i++) {
    for (const j of [i + 1, i + n]) {
      if ((j === i + 1 && j % n === 0) || j >= n * n) continue;
      const t = g.slice();
      [t[i], t[j]] = [t[j], t[i]];
      if (findMatches(t, n).length) return true;
    }
  }
  return false;
}

export function fill(rng: Rng, n: number, kinds: number): M3Grid {
  for (;;) {
    const g: M3Grid = [];
    for (let i = 0; i < n * n; i++) {
      let k: number;
      // Avoid ready-made lines of three.
      do k = rng.int(0, kinds - 1);
      while ((i % n >= 2 && g[i - 1]!.k === k && g[i - 2]!.k === k) || (i >= 2 * n && g[i - n]!.k === k && g[i - 2 * n]!.k === k));
      g.push({ k, sp: 0 });
    }
    if (hasMove(g, n)) return g;
  }
}

const game: GameDef = {
  id: 'match3',
  icon: '💎',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Match 3', desc: 'Swap gems to make lines of three and reach the goal', help: 'Swap two neighbouring pieces (drag one, or tap one and then the other) to make a line of three or more equal pieces: they disappear and the rest fall.\nLines of four make a piece that clears its row or column ↔️↕️; lines of five or crossing lines make a bomb 💥. Reach the points goal before you run out of moves.', status: 'Points: {s}/{g} · Moves: {m}', short: 'You ran out of moves' },
    es: { name: 'Combina 3', desc: 'Intercambia piezas para hacer líneas de tres y llegar a la meta', help: 'Intercambia dos piezas vecinas (arrastra una, o toca una y luego la otra) para formar una línea de tres o más iguales: desaparecen y las demás caen.\nLas líneas de cuatro crean una pieza que borra su fila o columna ↔️↕️; las de cinco o las que se cruzan crean una bomba 💥. Llega a la meta de puntos antes de quedarte sin movimientos.', status: 'Puntos: {s}/{g} · Movimientos: {m}', short: 'Te quedaste sin movimientos' },
    fr: { name: 'Aligne 3', desc: 'Échangez des pièces pour aligner trois et atteindre l’objectif', help: 'Échangez deux pièces voisines (glissez-en une, ou touchez-en une puis l’autre) pour aligner trois pièces identiques ou plus : elles disparaissent et les autres tombent.\nUne ligne de quatre crée une pièce qui efface sa ligne ou sa colonne ↔️↕️ ; une ligne de cinq ou deux lignes croisées créent une bombe 💥. Atteignez l’objectif de points avant d’épuiser vos coups.', status: 'Points : {s}/{g} · Coups : {m}', short: 'Plus de coups' },
    pt: { name: 'Combine 3', desc: 'Troque peças para fazer linhas de três e chegar à meta', help: 'Troque duas peças vizinhas (arraste uma, ou toque em uma e depois na outra) para formar uma linha de três ou mais iguais: elas somem e as outras caem.\nLinhas de quatro criam uma peça que limpa sua linha ou coluna ↔️↕️; linhas de cinco ou que se cruzam criam uma bomba 💥. Chegue à meta de pontos antes de acabarem os movimentos.', status: 'Pontos: {s}/{g} · Movimentos: {m}', short: 'Acabaram os movimentos' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = 8;
    const kinds = d < 0.4 ? 5 : 6;
    let movesLeft = d < 0.3 ? 22 : d < 0.7 ? 20 : 18;
    const goal = Math.round((ctx.scale(8, 30) * 100) / 50) * 50;
    let g = fill(ctx.rng, n, kinds);
    let score = 0;
    const saved = ctx.saved<{ g: M3Grid; score: number; movesLeft: number }>();
    if (saved?.g.length === n * n) ({ g, score, movesLeft } = saved);
    ctx.autosave(() => ({ g, score, movesLeft }));
    let busy = false;
    let sel = -1;
    let fresh = new Set<number>();

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 2, max: 54 });
    board.classList.add('m3-board');
    const cells = Array.from({ length: n * n }, (_, i) => {
      const c = h('div', { class: 'cell m3-cell', 'data-i': i });
      c.style.fontSize = cs * 0.62 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const SP = ['', '↔️', '↕️', '💥'];
    function render() {
      cells.forEach((c, i) => {
        const gem = g[i];
        c.textContent = gem ? GEMS[gem.k] : '';
        c.dataset.sp = gem?.sp ? SP[gem.sp] : '';
        c.className = 'cell m3-cell' + (gem?.sp ? ' special' : '') + (i === sel ? ' sel' : '') + (fresh.has(i) ? ' fall' : '');
      });
      ctx.setInfo(ctx.t('status', { s: score, g: goal, m: movesLeft }));
    }

    /** Clears matches (and what specials blow up), makes new specials, lets the rest fall. Returns whether anything was cleared. */
    function resolve(chain: number, swapped: number[]): boolean {
      const runs = findMatches(g, n);
      if (!runs.length) return false;
      const clear = new Set<number>();
      const make = new Map<number, Gem>();
      const count = new Map<number, number>();
      runs.flat().forEach((i) => count.set(i, (count.get(i) ?? 0) + 1));
      for (const run of runs) {
        run.forEach((i) => clear.add(i));
        if (run.length < 4) continue;
        const at = run.find((i) => swapped.includes(i)) ?? run[Math.floor(run.length / 2)];
        const horiz = run[1] - run[0] === 1;
        make.set(at, { k: g[at]!.k, sp: run.length >= 5 ? 3 : horiz ? 2 : 1 });
      }
      // Two lines crossing make a bomb where they meet.
      count.forEach((c, i) => { if (c > 1) make.set(i, { k: g[i]!.k, sp: 3 }); });
      const queue = [...clear];
      for (let q = 0; q < queue.length; q++) {
        const gem = g[queue[q]];
        if (!gem?.sp) continue;
        const x = queue[q] % n, y = Math.floor(queue[q] / n);
        const hit: number[] = [];
        if (gem.sp === 1) for (let k = 0; k < n; k++) hit.push(y * n + k);
        if (gem.sp === 2) for (let k = 0; k < n; k++) hit.push(k * n + x);
        if (gem.sp === 3) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n) hit.push((y + dy) * n + x + dx);
        hit.forEach((i) => { if (!clear.has(i)) { clear.add(i); queue.push(i); } });
      }
      score += clear.size * 10 * chain;
      clear.forEach((i) => (g[i] = null));
      make.forEach((gem, i) => (g[i] = gem));
      ctx.sfx(make.size || chain > 1 ? 'good' : 'pop');
      // Gravity and refill.
      fresh = new Set();
      for (let x = 0; x < n; x++) {
        const col = [];
        for (let y = n - 1; y >= 0; y--) if (g[y * n + x]) col.push(g[y * n + x]);
        for (let y = n - 1, k = 0; y >= 0; y--, k++) {
          const before = g[y * n + x];
          g[y * n + x] = col[k] ?? { k: ctx.rng.int(0, kinds - 1), sp: 0 };
          if (g[y * n + x] !== before) fresh.add(y * n + x);
        }
      }
      return true;
    }

    function cascade(chain: number, swapped: number[]) {
      if (resolve(chain, swapped)) { render(); ctx.timeout(280, () => cascade(chain + 1, [])); return; }
      fresh = new Set();
      if (!hasMove(g, n)) g = fill(ctx.rng, n, kinds);
      busy = false;
      render();
      if (score >= goal) ctx.win({ text: ctx.t('status', { s: score, g: goal, m: movesLeft }) });
      else if (movesLeft <= 0) ctx.gameOver({ text: ctx.t('short') });
    }

    function trySwap(a: number, b: number) {
      if (busy) return;
      const ax = a % n, bx = b % n;
      if (Math.abs(ax - bx) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) !== 1) return;
      [g[a], g[b]] = [g[b], g[a]];
      if (!findMatches(g, n).length) {
        [g[a], g[b]] = [g[b], g[a]];
        ctx.sfx('bad');
        cells[a].classList.add('flash-bad');
        ctx.timeout(350, () => cells[a].classList.remove('flash-bad'));
        sel = -1;
        render();
        return;
      }
      busy = true;
      sel = -1;
      movesLeft--;
      ctx.sfx('move');
      cascade(1, [a, b]);
    }

    let start: { i: number; x: number; y: number } | null = null;
    board.style.touchAction = 'none';
    ctx.listen(board, 'pointerdown', (e: PointerEvent) => {
      const el = (e.target as HTMLElement).closest('.m3-cell') as HTMLElement | null;
      if (!el || busy) return;
      start = { i: Number(el.dataset.i), x: e.clientX, y: e.clientY };
    });
    ctx.listen(board, 'pointermove', (e: PointerEvent) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.4) return;
      const i = start.i;
      start = null;
      const x = i % n;
      const j = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? (x < n - 1 ? i + 1 : -1) : x > 0 ? i - 1 : -1) : dy > 0 ? i + n : i - n;
      if (j >= 0 && j < n * n) trySwap(i, j);
    });
    ctx.listen(board, 'pointerup', () => {
      if (!start) return;
      const i = start.i;
      start = null;
      const near = sel >= 0 && Math.abs((sel % n) - (i % n)) + Math.abs(Math.floor(sel / n) - Math.floor(i / n)) === 1;
      if (near) { trySwap(sel, i); return; }
      sel = sel === i ? -1 : i;
      ctx.sfx('tap');
      render();
    });

    // A hint: the first swap that makes a line.
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (busy) return;
      for (let i = 0; i < n * n; i++) for (const j of [i + 1, i + n]) {
        if ((j === i + 1 && j % n === 0) || j >= n * n) continue;
        [g[i], g[j]] = [g[j], g[i]];
        const ok = findMatches(g, n).length > 0;
        [g[i], g[j]] = [g[j], g[i]];
        if (ok) { sel = i; render(); cells[j].classList.add('hint'); return; }
      }
    });
    render();
  },
};

export default game;

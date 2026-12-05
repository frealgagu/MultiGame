import { svg } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

/** A stack of colored tiles, bottom first. */
export type Stack = number[];
export const CLEAR = 10;
export const RADIUS = 3;

/** Axial hex coordinates of a board of the given radius. */
export function hexCells(radius: number): [number, number][] {
  const out: [number, number][] = [];
  for (let q = -radius; q <= radius; q++) for (let r = -radius; r <= radius; r++) if (Math.abs(q + r) <= radius) out.push([q, r]);
  return out;
}
export function hexNeighbors(cells: [number, number][]): number[][] {
  const index = new Map(cells.map(([q, r], i) => [`${q},${r}`, i]));
  return cells.map(([q, r]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]
    .map(([dq, dr]) => index.get(`${q + dq},${r + dr}`)).filter((i): i is number => i !== undefined));
}

const top = (s: Stack) => s[s.length - 1];
export const topRun = (s: Stack) => { let k = 0; while (k < s.length && s[s.length - 1 - k] === top(s)) k++; return k; };

/**
 * After a stack lands on `start`, tiles of the same color slide together between neighbors, and
 * any stack topped by ten or more tiles of one color clears them. Returns the tiles cleared.
 */
export function resolve(board: (Stack | null)[], nb: number[][], start: number): number {
  let cleared = 0;
  const queue = [start];
  for (let guard = 0; queue.length && guard < 1000; guard++) {
    const c = queue.shift()!;
    const s = board[c];
    if (!s?.length) continue;
    const color = top(s);
    let changed = false;
    for (const n of nb[c]) {
      const o = board[n];
      if (!o?.length || top(o) !== color) continue;
      // The neighbor's top run slides onto this stack.
      const run = topRun(o);
      s.push(...o.splice(o.length - run, run));
      if (!o.length) board[n] = null;
      else queue.push(n);
      changed = true;
    }
    if (topRun(s) >= CLEAR) {
      const run = topRun(s);
      s.splice(s.length - run, run);
      cleared += run;
      if (!s.length) board[c] = null;
      changed = true;
      queue.push(...nb[c]);
    }
    if (changed && board[c]) queue.push(c);
    else if (changed) queue.push(...nb[c]);
  }
  return cleared;
}

export function newStack(rng: Rng, colors: number): Stack {
  const out: Stack = [];
  const runs = rng.int(1, 3);
  let last = -1;
  for (let k = 0; k < runs; k++) {
    let c = rng.int(0, colors - 1);
    if (c === last) c = (c + 1) % colors;
    last = c;
    for (let m = rng.int(1, 3); m > 0; m--) out.push(c);
  }
  return out;
}

const PALETTE = ['#ff6b6b', '#3fa9f5', '#3ddc84', '#ffc857', '#c56cf0', '#ff9f43', '#2ec4b6'];

const game: GameDef = {
  id: 'hexa-stacks',
  icon: '⬢',
  category: 'puzzle',
  mode: 'score',
  strings: {
    en: { name: 'Hexa Stacks', desc: 'Place stacks of hexagons so matching colors pile up and clear', help: 'Tap one of the three stacks below, then an empty space on the board. When stacks next to each other have the same color on top, those tiles slide together.\nTen or more tiles of one color on top of a stack clear away and score. The game ends when the board is full.', status: 'Score: {s}' },
    es: { name: 'Pilas hexagonales', desc: 'Coloca pilas de hexágonos para juntar colores y eliminarlos', help: 'Toca una de las tres pilas de abajo y luego un espacio vacío del tablero. Cuando dos pilas vecinas tienen el mismo color arriba, esas fichas se juntan.\nDiez o más fichas de un color encima de una pila se eliminan y suman puntos. La partida termina cuando el tablero se llena.', status: 'Puntos: {s}' },
    fr: { name: 'Piles hexagonales', desc: 'Posez des piles d’hexagones pour réunir les couleurs et les effacer', help: 'Touchez une des trois piles du bas, puis une case vide du plateau. Quand deux piles voisines ont la même couleur au sommet, ces tuiles se rejoignent.\nDix tuiles ou plus d’une même couleur au sommet d’une pile disparaissent et rapportent des points. La partie se termine quand le plateau est plein.', status: 'Score : {s}' },
    pt: { name: 'Pilhas hexagonais', desc: 'Coloque pilhas de hexágonos para juntar cores e eliminá-las', help: 'Toque numa das três pilhas de baixo e depois num espaço vazio do tabuleiro. Quando duas pilhas vizinhas têm a mesma cor em cima, essas peças se juntam.\nDez ou mais peças de uma cor no topo de uma pilha somem e dão pontos. O jogo acaba quando o tabuleiro fica cheio.', status: 'Pontos: {s}' },
  },
  start(ctx) {
    const cells = hexCells(RADIUS);
    const nb = hexNeighbors(cells);
    let board: (Stack | null)[] = cells.map(() => null);
    let score = 0;
    const colorsNow = () => Math.min(PALETTE.length, 3 + Math.floor(score / 120));
    let tray: (Stack | null)[] = [0, 1, 2].map(() => newStack(ctx.rng, colorsNow()));
    const saved = ctx.saved<{ board: (Stack | null)[]; tray: (Stack | null)[]; score: number }>();
    if (saved?.board.length === board.length) ({ board, tray, score } = saved);
    ctx.autosave(() => ({ board, tray, score }));
    let sel = -1, over = false;

    // Board in SVG units: pointy-top hexagons of size S.
    const S = 10, SQ = Math.sqrt(3);
    const pos = ([q, r]: [number, number]) => ({ x: S * SQ * (q + r / 2), y: S * 1.5 * r });
    const half = S * SQ * (RADIUS + 0.5);
    const boardH = S * 1.5 * RADIUS * 2 + S * 2;
    const trayY = boardH / 2 + S * 3.4;
    const root = svg('svg', { viewBox: `${-half - 2} ${-boardH / 2 - 16} ${half * 2 + 4} ${boardH + S * 8}`, class: 'svg-board hx-board' });
    root.style.cssText = 'width:min(100%,560px);max-height:100%';
    ctx.root.append(root);

    const hexPath = (cx: number, cy: number, s: number) =>
      Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 3) * k + Math.PI / 6; return `${cx + Math.cos(a) * s},${cy + Math.sin(a) * s * 0.78}`; }).join(' ');
    const drawStack = (parent: SVGElement, s: Stack, cx: number, cy: number, size: number) => {
      const shown = s.slice(-10);
      shown.forEach((c, k) => {
        parent.append(svg('polygon', { points: hexPath(cx, cy - k * size * 0.16, size * 0.92), fill: PALETTE[c], stroke: 'rgba(0,0,0,.35)', 'stroke-width': 0.35 }));
      });
      const t = svg('text', { x: cx, y: cy - (shown.length - 1) * size * 0.16 + size * 0.3, 'font-size': size * 0.8, 'text-anchor': 'middle', fill: '#fff', 'font-weight': 700 });
      t.textContent = String(topRun(s));
      parent.append(t);
    };

    function render() {
      root.replaceChildren();
      cells.forEach((cell, i) => {
        const { x, y } = pos(cell);
        const g = svg('g', { class: 'hx-cell' });
        g.append(svg('polygon', { points: hexPath(x, y, S * 0.95), fill: 'var(--panel)', stroke: sel >= 0 && !board[i] ? 'var(--accent)' : 'rgba(127,127,127,.35)', 'stroke-width': 0.5 }));
        const s = board[i];
        if (s) drawStack(g, s, x, y, S);
        g.addEventListener('click', () => place(i));
        root.append(g);
      });
      tray.forEach((s, k) => {
        const x = (k - 1) * S * 4.2;
        const g = svg('g', { class: 'hx-tray' });
        g.append(svg('rect', { x: x - S * 1.95, y: trayY - S * 2.4, width: S * 3.9, height: S * 4.2, rx: 2, fill: k === sel ? 'color-mix(in srgb, var(--accent) 30%, transparent)' : 'transparent', stroke: k === sel ? 'var(--accent)' : 'rgba(127,127,127,.3)', 'stroke-width': 0.5 }));
        if (s) drawStack(g, s, x, trayY + S * 0.6, S * 0.9);
        g.addEventListener('click', () => { if (s && !over) { sel = sel === k ? -1 : k; ctx.sfx('tap'); render(); } });
        root.append(g);
      });
      ctx.setInfo(ctx.t('status', { s: score }));
    }

    function place(i: number) {
      if (over || sel < 0 || board[i]) return;
      board[i] = tray[sel]!.slice();
      tray[sel] = null;
      sel = -1;
      ctx.sfx('pop');
      const cleared = resolve(board, nb, i);
      if (cleared) { score += cleared; ctx.sfx('good'); ctx.vibrate(30); }
      if (tray.every((s) => !s)) tray = [0, 1, 2].map(() => newStack(ctx.rng, colorsNow()));
      render();
      if (board.every(Boolean)) { over = true; ctx.timeout(500, () => ctx.gameOver({ score })); }
    }
    render();
  },
};

export default game;

import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { COLORS, cssVar } from './shared';

/** Sides of the board: 0 top, 1 right, 2 bottom, 3 left. */
export interface Gate { side: number; start: number; len: number; color: number }
export interface Block { cells: [number, number][]; x: number; y: number; color: number }

const SHAPES: [number, number][][] = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [0, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
];

const turn = (cells: [number, number][]): [number, number][] => {
  const r = cells.map(([x, y]) => [-y, x] as [number, number]);
  const mx = Math.min(...r.map((c) => c[0])), my = Math.min(...r.map((c) => c[1]));
  return r.map(([x, y]) => [x - mx, y - my]);
};

export const cellsAt = (b: Block, x = b.x, y = b.y) => b.cells.map(([cx, cy]) => [x + cx, y + cy] as [number, number]);

/** Whether the block, at (x, y), can leave through the gate: it touches that side and fits in the opening. */
export function fitsGate(b: Block, x: number, y: number, gate: Gate, n: number): boolean {
  if (gate.color !== b.color) return false;
  const cells = cellsAt(b, x, y);
  const edge = cells.some(([cx, cy]) => (gate.side === 0 ? cy === 0 : gate.side === 1 ? cx === n - 1 : gate.side === 2 ? cy === n - 1 : cx === 0));
  if (!edge) return false;
  const along = cells.map(([cx, cy]) => (gate.side % 2 === 0 ? cx : cy));
  return Math.min(...along) >= gate.start && Math.max(...along) < gate.start + gate.len;
}

/** Positions the block can slide to without overlapping `occupied`, with their distance in steps. */
export function reachable(b: Block, sx: number, sy: number, occupied: Set<string>, n: number): Map<string, number> {
  const free = (x: number, y: number) => cellsAt(b, x, y).every(([cx, cy]) => cx >= 0 && cy >= 0 && cx < n && cy < n && !occupied.has(`${cx},${cy}`));
  const dist = new Map<string, number>();
  if (!free(sx, sy)) return dist;
  dist.set(`${sx},${sy}`, 0);
  const queue: [number, number][] = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (dist.has(k) || !free(x + dx, y + dy)) continue;
      dist.set(k, dist.get(`${x},${y}`)! + 1);
      queue.push([x + dx, y + dy]);
    }
  }
  return dist;
}

/**
 * Builds a board by bringing blocks in through their gates, one by one, and sliding each to a far spot it can reach.
 * Taking them out in the reverse order always works, so every board can be solved.
 */
export function generate(rng: Rng, n: number, colors: number, fill: number, maxSize: number): { gates: Gate[]; blocks: Block[] } {
  const gates: Gate[] = [];
  const used = new Set<string>();
  for (let c = 0; c < colors; c++) {
    for (let tries = 0; tries < 50; tries++) {
      const side = rng.int(0, 3);
      const len = rng.int(2, Math.min(4, n - 1));
      const start = rng.int(0, n - len);
      const keys = Array.from({ length: len }, (_, k) => `${side},${start + k}`);
      // Keep gates apart, and away from the corners shared with the next side.
      if (keys.some((k) => used.has(k)) || used.has(`${side},${start - 1}`) || used.has(`${side},${start + len}`)) continue;
      keys.forEach((k) => used.add(k));
      gates.push({ side, start, len, color: c });
      break;
    }
  }
  const blocks: Block[] = [];
  const occupied = new Set<string>();
  const shapes = SHAPES.filter((s) => s.length <= maxSize);
  for (let tries = 0; tries < 400 && occupied.size < fill * n * n; tries++) {
    const gate = rng.pick(gates);
    let cells = rng.pick(shapes);
    for (let r = rng.int(0, 3); r > 0; r--) cells = turn(cells);
    const b: Block = { cells, x: 0, y: 0, color: gate.color };
    const w = Math.max(...cells.map((c) => c[0])) + 1, h = Math.max(...cells.map((c) => c[1])) + 1;
    // Spots where the block touches its gate: start the search from there.
    const starts: [number, number][] = [];
    for (let y = 0; y + h <= n; y++) for (let x = 0; x + w <= n; x++) if (fitsGate(b, x, y, gate, n)) starts.push([x, y]);
    const [sx, sy] = starts.length ? rng.pick(starts) : [-1, -1];
    if (sx < 0) continue;
    const dist = reachable(b, sx, sy, occupied, n);
    if (!dist.size) continue;
    const far = Math.max(...dist.values());
    const options = [...dist].filter(([, d]) => d >= far * 0.6).map(([k]) => k.split(',').map(Number));
    const [x, y] = rng.pick(options);
    b.x = x; b.y = y;
    cellsAt(b).forEach(([cx, cy]) => occupied.add(`${cx},${cy}`));
    blocks.push(b);
  }
  // A gate with no block of its color would only be in the way.
  return { gates: gates.filter((gt) => blocks.some((bl) => bl.color === gt.color)), blocks: blocks.reverse() };
}

const game: GameDef = {
  id: 'color-gates',
  icon: '🚪',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Color Gates', desc: 'Slide the blocks out through the gate of their color', help: 'Drag a block to slide it around the board; it cannot go through other blocks.\nWhen a block touches a gate of its color on the edge, and fits in it, it leaves the board. Clear every block to win.', status: 'Blocks: {a} · Moves: {m}' },
    es: { name: 'Puertas de colores', desc: 'Desliza los bloques hasta la puerta de su color', help: 'Arrastra un bloque para deslizarlo por el tablero; no puede atravesar otros bloques.\nCuando un bloque toca una puerta de su color en el borde, y cabe en ella, sale del tablero. Saca todos los bloques para ganar.', status: 'Bloques: {a} · Movimientos: {m}' },
    fr: { name: 'Portes de couleurs', desc: 'Faites glisser les blocs vers la porte de leur couleur', help: 'Faites glisser un bloc pour le déplacer sur le plateau ; il ne peut pas traverser les autres blocs.\nQuand un bloc touche une porte de sa couleur sur le bord, et qu’il y rentre, il quitte le plateau. Sortez tous les blocs pour gagner.', status: 'Blocs : {a} · Coups : {m}' },
    pt: { name: 'Portas de cores', desc: 'Deslize os blocos até a porta da sua cor', help: 'Arraste um bloco para deslizá-lo pelo tabuleiro; ele não atravessa outros blocos.\nQuando um bloco toca uma porta da sua cor na borda, e cabe nela, ele sai do tabuleiro. Tire todos os blocos para ganhar.', status: 'Blocos: {a} · Movimentos: {m}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = ctx.scale(4, 8);
    const colors = Math.min(ctx.scale(2, 7), 2 * n - 2);
    const fill = 0.45 + 0.3 * d;
    const maxSize = d < 0.25 ? 2 : d < 0.5 ? 3 : 4;
    const puzzle = generate(ctx.rng, n, colors, fill, maxSize);
    const gates = puzzle.gates;
    let blocks = puzzle.blocks;
    let moves = 0;
    const saved = ctx.saved<{ blocks: Block[]; moves: number }>();
    if (saved && saved.blocks.every((b) => b.color < colors)) ({ blocks, moves } = saved);
    ctx.autosave(() => (moves ? { blocks, moves } : undefined));

    const { canvas, g, W } = fitCanvas(ctx.root, 1);
    const M = 22;
    const cs = (W - 2 * M) / n;
    const palette = COLORS.slice(0, 9);
    let drag: { b: Block; ox: number; oy: number; moved: boolean } | null = null;
    let leaving: { b: Block; t: number; gate: Gate }[] = [];

    const occupiedBy = (skip: Block) => {
      const s = new Set<string>();
      blocks.forEach((b) => { if (b !== skip) cellsAt(b).forEach(([x, y]) => s.add(`${x},${y}`)); });
      return s;
    };
    const free = (b: Block, x: number, y: number, occ: Set<string>) => cellsAt(b, x, y).every(([cx, cy]) => cx >= 0 && cy >= 0 && cx < n && cy < n && !occ.has(`${cx},${cy}`));

    const status = () => ctx.setInfo(ctx.t('status', { a: blocks.length, m: moves }));

    const draw = () => {
      g.clearRect(0, 0, W, W);
      g.fillStyle = cssVar('--panel');
      g.beginPath(); g.roundRect(M - 6, M - 6, n * cs + 12, n * cs + 12, 10); g.fill();
      g.strokeStyle = cssVar('--line');
      g.lineWidth = 1;
      for (let i = 1; i < n; i++) {
        g.beginPath(); g.moveTo(M + i * cs, M); g.lineTo(M + i * cs, M + n * cs); g.stroke();
        g.beginPath(); g.moveTo(M, M + i * cs); g.lineTo(M + n * cs, M + i * cs); g.stroke();
      }
      for (const gt of gates) {
        g.fillStyle = palette[gt.color];
        const a = M + gt.start * cs + 4, len = gt.len * cs - 8;
        if (gt.side === 0) g.fillRect(a, M - 16, len, 9);
        if (gt.side === 2) g.fillRect(a, M + n * cs + 7, len, 9);
        if (gt.side === 3) g.fillRect(M - 16, a, 9, len);
        if (gt.side === 1) g.fillRect(M + n * cs + 7, a, 9, len);
      }
      const drawBlock = (b: Block, dx: number, dy: number, alpha: number) => {
        g.globalAlpha = alpha;
        for (const [x, y] of cellsAt(b)) {
          g.fillStyle = palette[b.color];
          g.beginPath(); g.roundRect(M + x * cs + 3 + dx, M + y * cs + 3 + dy, cs - 6, cs - 6, cs * 0.18); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.2)';
          g.fillRect(M + x * cs + 7 + dx, M + y * cs + 6 + dy, cs - 14, cs * 0.14);
        }
        // Join the squares of the same block so its shape reads as one piece.
        g.fillStyle = palette[b.color];
        const set = new Set(cellsAt(b).map(([x, y]) => `${x},${y}`));
        for (const [x, y] of cellsAt(b)) {
          if (set.has(`${x + 1},${y}`)) g.fillRect(M + x * cs + cs - 8 + dx, M + y * cs + 3 + dy, 16, cs - 6);
          if (set.has(`${x},${y + 1}`)) g.fillRect(M + x * cs + 3 + dx, M + y * cs + cs - 8 + dy, cs - 6, 16);
          if (set.has(`${x + 1},${y}`) && set.has(`${x},${y + 1}`) && set.has(`${x + 1},${y + 1}`)) g.fillRect(M + x * cs + cs - 8 + dx, M + y * cs + cs - 8 + dy, 16, 16);
        }
        g.globalAlpha = 1;
      };
      for (const b of blocks) {
        drawBlock(b, 0, 0, 1);
        if (drag?.b === b) {
          g.strokeStyle = '#fff';
          g.lineWidth = 3;
          for (const [x, y] of cellsAt(b)) { g.beginPath(); g.roundRect(M + x * cs + 3, M + y * cs + 3, cs - 6, cs - 6, cs * 0.18); g.stroke(); }
        }
      }
      for (const l of leaving) {
        const off = l.t * cs * 2;
        const [dx, dy] = [[0, -off], [off, 0], [0, off], [-off, 0]][l.gate.side];
        drawBlock(l.b, dx, dy, 1 - l.t);
      }
    };

    const animate = () => {
      if (!leaving.length) return;
      leaving.forEach((l) => (l.t += 0.12));
      leaving = leaving.filter((l) => l.t < 1);
      draw();
      ctx.timeout(16, animate);
    };

    const tryExit = (b: Block) => {
      const gate = gates.find((gt) => fitsGate(b, b.x, b.y, gt, n));
      if (!gate) return false;
      blocks = blocks.filter((x) => x !== b);
      moves++;
      leaving.push({ b, t: 0, gate });
      drag = null;
      ctx.sfx('good');
      status();
      animate();
      if (!blocks.length) ctx.timeout(450, () => ctx.win());
      return true;
    };

    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      const p = canvasPoint(canvas, W, W, e);
      const cx = Math.floor((p.x - M) / cs), cy = Math.floor((p.y - M) / cs);
      const b = blocks.find((bl) => cellsAt(bl).some(([x, y]) => x === cx && y === cy));
      if (!b) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { b, ox: p.x - (M + b.x * cs), oy: p.y - (M + b.y * cs), moved: false };
      ctx.sfx('tap');
      draw();
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => {
      if (!drag) return;
      const p = canvasPoint(canvas, W, W, e);
      const b = drag.b;
      const tx = Math.round((p.x - drag.ox - M) / cs), ty = Math.round((p.y - drag.oy - M) / cs);
      const occ = occupiedBy(b);
      let moved = false;
      // Step one square at a time towards the finger, so blocks never jump over each other.
      for (let guard = 0; guard < 2 * n && (b.x !== tx || b.y !== ty); guard++) {
        const sx = Math.sign(tx - b.x), sy = Math.sign(ty - b.y);
        const first: [number, number][] = Math.abs(tx - b.x) >= Math.abs(ty - b.y) ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
        const step = first.find(([dx, dy]) => (dx || dy) && free(b, b.x + dx, b.y + dy, occ));
        if (!step) break;
        b.x += step[0]; b.y += step[1];
        moved = true;
        drag.moved = true;
        if (tryExit(b)) break;
      }
      if (moved) {
        ctx.sfx('move');
        if (blocks.includes(b)) draw();
      }
    });
    const end = () => {
      if (!drag) return;
      if (drag.moved) moves++;
      drag = null;
      status();
      draw();
    };
    ctx.listen(canvas, 'pointerup', end);
    ctx.listen(canvas, 'pointercancel', end);

    status();
    draw();
  },
};

export default game;

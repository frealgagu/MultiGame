import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { cellSize, COLORS } from './shared';

const N = 6;
const EXIT_ROW = 2;

interface Car { x: number; y: number; len: number; horiz: boolean }

const occupancy = (cars: Car[], skip = -1) => {
  const occ = new Array(N * N).fill(-1);
  cars.forEach((c, i) => {
    if (i === skip) return;
    for (let k = 0; k < c.len; k++) occ[(c.y + (c.horiz ? 0 : k)) * N + c.x + (c.horiz ? k : 0)] = i;
  });
  return occ;
};

/** Breadth-first search: minimum number of moves to free car 0, or -1. */
function minMoves(start: Car[], cap = 30000): number {
  const key = (cars: Car[]) => cars.map((c) => (c.horiz ? c.x : c.y)).join(',');
  const seen = new Set([key(start)]);
  let frontier = [start];
  for (let depth = 0; frontier.length && seen.size < cap; depth++) {
    const next: Car[][] = [];
    for (const cars of frontier) {
      if (cars[0].x + cars[0].len === N) return depth;
      const occ = occupancy(cars);
      cars.forEach((c, i) => {
        for (const dir of [-1, 1]) {
          for (let step = 1; ; step++) {
            const pos = (c.horiz ? c.x : c.y) + dir * step;
            const head = dir < 0 ? pos : pos + c.len - 1;
            if (head < 0 || head >= N) break;
            const cell = c.horiz ? c.y * N + head : head * N + c.x;
            if (occ[cell] >= 0) break;
            const moved = cars.slice();
            moved[i] = { ...c, x: c.horiz ? pos : c.x, y: c.horiz ? c.y : pos };
            const k = key(moved);
            if (!seen.has(k)) { seen.add(k); next.push(moved); }
          }
        }
      });
    }
    frontier = next;
  }
  return -1;
}

function generate(rng: Rng, wanted: number): Car[] {
  let best: Car[] = [];
  let bestMoves = -1;
  const t0 = performance.now();
  for (let attempt = 0; attempt < 400 && bestMoves < wanted && performance.now() - t0 < 700; attempt++) {
    const cars: Car[] = [{ x: rng.int(0, 2), y: EXIT_ROW, len: 2, horiz: true }];
    const count = rng.int(7, 12);
    for (let tries = 0; tries < 60 && cars.length < count; tries++) {
      const horiz = rng.chance(0.5);
      const len = rng.chance(0.3) ? 3 : 2;
      const x = rng.int(0, horiz ? N - len : N - 1), y = rng.int(0, horiz ? N - 1 : N - len);
      if (horiz && y === EXIT_ROW) continue; // keeps the puzzle from being trivially blocked forever
      const car = { x, y, len, horiz };
      const occ = occupancy(cars);
      let free = true;
      for (let k = 0; k < len; k++) if (occ[(y + (horiz ? 0 : k)) * N + x + (horiz ? k : 0)] >= 0) free = false;
      if (free) cars.push(car);
    }
    const m = minMoves(cars);
    if (m > bestMoves) { best = cars; bestMoves = m; }
  }
  // Fallback: the red car alone is always solvable.
  return best.length ? best : [{ x: 0, y: EXIT_ROW, len: 2, horiz: true }];
}

const game: GameDef = {
  id: 'unblock',
  icon: '🚗',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Unblock', desc: 'Slide the cars to get the red one out', help: 'Slide the vehicles along their direction (cars move only forward and backward).\nClear a path so the red car can leave through the exit on the right.', moves: 'Moves: {n}' },
    es: { name: 'Desbloquea', desc: 'Mueve los coches para sacar el rojo', help: 'Desliza los vehículos en su dirección (solo avanzan y retroceden).\nAbre camino para que el coche rojo salga por la salida de la derecha.', moves: 'Movimientos: {n}' },
    fr: { name: 'Débloque', desc: 'Déplacez les voitures pour sortir la rouge', help: 'Faites glisser les véhicules dans leur sens (ils avancent et reculent seulement).\nLibérez le passage pour que la voiture rouge sorte par la droite.', moves: 'Coups : {n}' },
    pt: { name: 'Desbloqueie', desc: 'Mova os carros para tirar o vermelho', help: 'Deslize os veículos na sua direção (eles só andam para frente e para trás).\nAbra caminho para o carro vermelho sair pela saída da direita.', moves: 'Movimentos: {n}' },
  },
  start(ctx) {
    const wanted = ctx.scale(4, 20);
    const cars = generate(ctx.rng, wanted);
    let moves = 0;
    const saved = ctx.saved<{ at: [number, number][]; moves: number }>();
    if (saved?.at.length === cars.length) { saved.at.forEach(([x, y], i) => { cars[i].x = x; cars[i].y = y; }); moves = saved.moves; }
    ctx.autosave(() => (moves ? { at: cars.map((c) => [c.x, c.y]), moves } : undefined));
    const cs = cellSize(ctx.root, N + 0.5, N, 0, 0, 70);
    const board = h('div', { class: 'ub-board' });
    board.style.cssText = `width:${cs * N}px;height:${cs * N}px`;
    board.append(h('div', { class: 'ub-exit', style: `top:${EXIT_ROW * cs}px;height:${cs}px;width:${cs * 0.3}px;left:${cs * N}px` }));
    ctx.root.append(board);
    const palette = COLORS.filter((c) => c !== '#ff5c6c');

    const els = cars.map((c, i) => {
      const el = h('div', { class: 'ub-car' + (i === 0 ? ' hero' : '') });
      el.style.cssText = `width:${(c.horiz ? c.len : 1) * cs - 6}px;height:${(c.horiz ? 1 : c.len) * cs - 6}px;background:${i === 0 ? '#ff5c6c' : palette[i % palette.length]}`;
      el.addEventListener('pointerdown', (ev) => drag(i, ev));
      board.append(el);
      return el;
    });

    const place = (i: number, offset = 0) => {
      const c = cars[i];
      els[i].style.transform = `translate(${c.x * cs + 3 + (c.horiz ? offset : 0)}px,${c.y * cs + 3 + (c.horiz ? 0 : offset)}px)`;
    };
    cars.forEach((_, i) => place(i));

    function drag(i: number, ev: PointerEvent) {
      const c = cars[i];
      const el = els[i];
      el.setPointerCapture(ev.pointerId);
      el.classList.add('dragging');
      const occ = occupancy(cars, i);
      const pos0 = c.horiz ? c.x : c.y;
      let min = pos0, max = pos0;
      const free = (p: number) => {
        for (let k = 0; k < c.len; k++) {
          const cell = c.horiz ? c.y * N + p + k : (p + k) * N + c.x;
          if (p < 0 || p + c.len > N || occ[cell] >= 0) return false;
        }
        return true;
      };
      while (free(min - 1)) min--;
      while (free(max + 1)) max++;
      const start = c.horiz ? ev.clientX : ev.clientY;
      let offset = 0;
      const move = (e: PointerEvent) => {
        offset = Math.max((min - pos0) * cs, Math.min((max - pos0) * cs, (c.horiz ? e.clientX : e.clientY) - start));
        place(i, offset);
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        const p = pos0 + Math.round(offset / cs);
        if (p !== pos0) {
          moves++;
          ctx.sfx('move');
          if (c.horiz) c.x = p; else c.y = p;
        }
        place(i);
        ctx.setInfo(ctx.t('moves', { n: moves }));
        if (cars[0].x + cars[0].len === N) {
          els[0].style.transform = `translate(${N * cs + cs}px,${cars[0].y * cs + 3}px)`;
          ctx.win({ text: ctx.t('moves', { n: moves }) });
        }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    }
    ctx.setInfo(ctx.t('moves', { n: moves }));
  },
};

export default game;

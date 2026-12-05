import { h } from '../core/dom';
import type { Dir, GameDef } from '../core/types';
import { cellSize } from './shared';

const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** Where a slide from `pos` ends: against a rock or the edge, or on the goal if it passes over it. */
export function slide(rock: boolean[], W: number, H: number, pos: number, [dx, dy]: [number, number], goal: number): number {
  let x = pos % W, y = Math.floor(pos / W);
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || rock[ny * W + nx]) return y * W + x;
    x = nx; y = ny;
    if (y * W + x === goal) return goal;
  }
}

/** Fewest slides from `start` to `goal`, or -1 when it cannot be reached. */
export function fewestSlides(rock: boolean[], W: number, H: number, start: number, goal: number): number {
  const dist = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const c = queue.shift()!;
    if (c === goal) return dist.get(c)!;
    for (const d of Object.values(DELTA)) {
      const to = slide(rock, W, H, c, d, goal);
      if (!dist.has(to)) { dist.set(to, dist.get(c)! + 1); queue.push(to); }
    }
  }
  return -1;
}

const game: GameDef = {
  id: 'ice-slide',
  icon: '🧊',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Ice Slide', desc: 'Slide across the ice to reach the flag', help: 'Swipe (or use the arrow keys) to slide the penguin. On ice it does not stop until it hits a rock or the edge.\nReach the flag: passing over it is enough. Try to do it in the fewest moves.', status: 'Moves: {m} · Best: {b}' },
    es: { name: 'Hielo resbaladizo', desc: 'Deslízate por el hielo hasta la bandera', help: 'Desliza el dedo (o usa las flechas) para mover al pingüino. Sobre el hielo no se detiene hasta chocar con una roca o con el borde.\nLlega a la bandera: basta con pasar por encima. Intenta hacerlo en el menor número de movimientos.', status: 'Movimientos: {m} · Mejor: {b}' },
    fr: { name: 'Glissade', desc: 'Glissez sur la glace jusqu’au drapeau', help: 'Glissez le doigt (ou utilisez les flèches) pour faire avancer le pingouin. Sur la glace, il ne s’arrête qu’en heurtant un rocher ou le bord.\nAtteignez le drapeau : passer dessus suffit. Essayez de le faire en un minimum de coups.', status: 'Coups : {m} · Meilleur : {b}' },
    pt: { name: 'Deslize no gelo', desc: 'Deslize pelo gelo até a bandeira', help: 'Deslize o dedo (ou use as setas) para mover o pinguim. No gelo ele não para até bater em uma pedra ou na borda.\nChegue à bandeira: basta passar por cima. Tente fazer isso com o menor número de jogadas.', status: 'Jogadas: {m} · Melhor: {b}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    const W = ctx.scale(6, 11);
    const H = W + 2;
    const wanted = ctx.scale(3, 11);
    let best = { rock: [] as boolean[], start: 0, goal: 0, par: -1 };
    for (let attempt = 0; attempt < 40 && best.par < wanted; attempt++) {
      const rock = Array.from({ length: W * H }, () => rng.chance(0.14));
      const free = rock.flatMap((r, i) => (r ? [] : [i]));
      const start = rng.pick(free);
      // Try a handful of goals and keep the one that needs the most slides (but not more than asked for).
      for (const goal of rng.shuffle(free.slice()).slice(0, 30)) {
        if (goal === start) continue;
        const par = fewestSlides(rock, W, H, start, goal);
        const score = (p: number) => (p < 0 ? -1 : p <= wanted ? p : wanted - (p - wanted) * 0.5);
        if (score(par) > score(best.par)) best = { rock, start, goal, par };
      }
    }
    const { rock, goal, par } = best;
    let pos = best.start;
    let moves = 0;
    const history: number[] = [];
    const saved = ctx.saved<{ pos: number; moves: number }>();
    if (saved && saved.pos >= 0 && saved.pos < W * H && !rock[saved.pos]) ({ pos, moves } = saved);
    ctx.autosave(() => (moves ? { pos, moves } : undefined));

    const gap = 2;
    const cs = cellSize(ctx.root, W, H, gap, 0, 56);
    const board = h('div', { class: 'ice-board' });
    board.style.cssText = `width:${W * cs + (W - 1) * gap}px;height:${H * cs + (H - 1) * gap}px;--cs:${cs}px`;
    const place = (el: HTMLElement, i: number) => {
      el.style.transform = `translate(${(i % W) * (cs + gap)}px,${Math.floor(i / W) * (cs + gap)}px)`;
    };
    rock.forEach((r, i) => {
      const c = h('div', { class: 'ice-cell' + (r ? ' rock' : '') }, r ? '🪨' : i === goal ? '🚩' : '');
      c.style.cssText = `width:${cs}px;height:${cs}px;font-size:${cs * 0.6}px`;
      place(c, i);
      board.append(c);
    });
    const player = h('div', { class: 'ice-player' }, '🐧');
    player.style.cssText = `width:${cs}px;height:${cs}px;font-size:${cs * 0.7}px`;
    board.append(player);
    ctx.root.append(board);

    const render = () => {
      place(player, pos);
      ctx.setInfo(ctx.t('status', { m: moves, b: par }));
    };

    let done = false;
    ctx.onDirection(ctx.root, (dir) => {
      if (done) return;
      const to = slide(rock, W, H, pos, DELTA[dir], goal);
      if (to === pos) return;
      const dist = Math.abs((to % W) - (pos % W)) + Math.abs(Math.floor(to / W) - Math.floor(pos / W));
      player.style.transitionDuration = Math.min(0.45, 0.06 * dist) + 's';
      history.push(pos);
      pos = to;
      moves++;
      ctx.sfx('move');
      render();
      if (pos === goal) {
        done = true;
        ctx.timeout(350, () => ctx.win({ text: ctx.t('status', { m: moves, b: par }) }));
      }
    });
    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      if (done || !history.length) return;
      pos = history.pop()!;
      moves++;
      render();
    });
    render();
  },
};

export default game;

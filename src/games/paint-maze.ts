import { h } from '../core/dom';
import type { Dir, GameDef, Rng } from '../core/types';
import { cellSize } from './shared';

const DELTA: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

/** The squares a ball crosses rolling from `pos` until a wall or the edge stops it (the last one is where it stops). */
export function roll(floor: boolean[], W: number, H: number, pos: number, dir: Dir): number[] {
  const [dx, dy] = DELTA[dir];
  let x = pos % W, y = Math.floor(pos / W);
  const path: number[] = [];
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || !floor[ny * W + nx]) return path;
    x = nx; y = ny;
    path.push(y * W + x);
  }
}

/**
 * Carves a maze by rolling the ball around: every roll opens the squares it crosses and keeps the
 * square after its end as wall, so replaying the same rolls paints every floor square.
 */
export function makePaintMaze(rng: Rng, W: number, H: number, rolls: number): { floor: boolean[]; start: number; moves: Dir[] } {
  const floor = new Array(W * H).fill(false);
  const keepWall = new Array(W * H).fill(false);
  const start = rng.int(0, H - 1) * W + rng.int(0, W - 1);
  floor[start] = true;
  let pos = start;
  let last: Dir | null = null;
  const moves: Dir[] = [];
  for (let tries = 0; moves.length < rolls && tries < rolls * 30; tries++) {
    const dir = rng.pick(DIRS.filter((d) => d !== last));
    const [dx, dy] = DELTA[dir];
    // How far the ball could go without opening a square that must stay wall.
    const run: number[] = [];
    let x = pos % W, y = Math.floor(pos / W);
    for (;;) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || keepWall[ny * W + nx]) break;
      x = nx; y = ny;
      run.push(y * W + x);
    }
    // A roll through squares already open already ends where it ends.
    const natural = roll(floor, W, H, pos, dir).length;
    const options = run.map((_, k) => k + 1).filter((len) => {
      if (len < natural) return false;
      const after = run[len];
      // The square after the end must be wall (or the edge), and not already open.
      return after === undefined || !floor[after];
    });
    if (!options.length) continue;
    // Prefer long rolls, as in the real thing.
    const len = rng.chance(0.6) ? options[options.length - 1] : rng.pick(options);
    if (len === 0) continue;
    run.slice(0, len).forEach((c) => (floor[c] = true));
    if (run[len] !== undefined) keepWall[run[len]] = true;
    pos = run[len - 1];
    last = dir;
    moves.push(dir);
  }
  return { floor, start, moves };
}

const game: GameDef = {
  id: 'paint-maze',
  icon: '🖌️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Paint Maze', desc: 'Roll the ball to paint every square of the maze', help: 'Swipe to roll the ball: it only stops when it hits a wall, and it paints every square it rolls over.\nPaint the whole maze to finish the level. If you get stuck, ↶ takes back a roll.', status: 'Painted: {a}/{b} · Rolls: {m}' },
    es: { name: 'Pinta el laberinto', desc: 'Haz rodar la bola para pintar todo el laberinto', help: 'Desliza el dedo para hacer rodar la bola: solo se detiene al chocar con una pared y pinta cada casilla por la que pasa.\nPinta todo el laberinto para superar el nivel. Si te quedas atascado, ↶ deshace un movimiento.', status: 'Pintadas: {a}/{b} · Movimientos: {m}' },
    fr: { name: 'Labyrinthe à peindre', desc: 'Faites rouler la bille pour peindre tout le labyrinthe', help: 'Glissez le doigt pour faire rouler la bille : elle ne s’arrête qu’en touchant un mur et peint chaque case qu’elle traverse.\nPeignez tout le labyrinthe pour réussir le niveau. Si vous êtes bloqué, ↶ annule un déplacement.', status: 'Peintes : {a}/{b} · Déplacements : {m}' },
    pt: { name: 'Pinte o labirinto', desc: 'Role a bola para pintar todo o labirinto', help: 'Deslize o dedo para rolar a bola: ela só para quando bate numa parede e pinta cada casa por onde passa.\nPinte todo o labirinto para passar de nível. Se ficar preso, ↶ desfaz um movimento.', status: 'Pintadas: {a}/{b} · Movimentos: {m}' },
  },
  start(ctx) {
    const W = ctx.scale(6, 11);
    const H = W + 3;
    const { floor, start } = makePaintMaze(ctx.rng, W, H, ctx.scale(6, 34));
    const hue = ctx.rng.int(0, 359);
    let pos = start;
    let painted = floor.map((_, i) => i === start);
    let moves = 0;
    const history: { pos: number; painted: boolean[] }[] = [];
    const saved = ctx.saved<{ pos: number; painted: boolean[]; moves: number }>();
    if (saved && floor[saved.pos] && saved.painted.length === floor.length) ({ pos, painted, moves } = saved);
    ctx.autosave(() => (moves ? { pos, painted, moves } : undefined));
    const total = floor.filter(Boolean).length;

    const gap = 0;
    const cs = cellSize(ctx.root, W, H, gap, 0, 52);
    const board = h('div', { class: 'pm-board' });
    board.style.cssText = `width:${W * cs}px;height:${H * cs}px;--paint:hsl(${hue} 85% 62%)`;
    const at = (i: number) => `translate(${(i % W) * cs}px,${Math.floor(i / W) * cs}px)`;
    const cells = floor.map((f, i) => {
      const c = h('div', { class: 'pm-cell' + (f ? ' floor' : ' wall') });
      c.style.cssText = `width:${cs}px;height:${cs}px;transform:${at(i)}`;
      board.append(c);
      return c;
    });
    const ball = h('div', { class: 'pm-ball' });
    ball.style.cssText = `width:${cs}px;height:${cs}px`;
    board.append(ball);
    ctx.root.append(board);

    const render = () => {
      ball.style.transform = at(pos);
      cells.forEach((c, i) => c.classList.toggle('on', painted[i]));
      ctx.setInfo(ctx.t('status', { a: painted.filter(Boolean).length, b: total, m: moves }));
    };

    let done = false;
    ctx.onDirection(ctx.root, (dir) => {
      if (done) return;
      const path = roll(floor, W, H, pos, dir);
      if (!path.length) return;
      history.push({ pos, painted: painted.slice() });
      ball.style.transitionDuration = Math.min(0.4, 0.05 * path.length) + 's';
      // Paint behind the ball as it rolls.
      path.forEach((c, k) => ctx.timeout((k + 1) * Math.min(50, 400 / path.length), () => { cells[c].classList.add('on'); }));
      path.forEach((c) => (painted[c] = true));
      pos = path[path.length - 1];
      moves++;
      ctx.sfx('move');
      ball.style.transform = at(pos);
      ctx.setInfo(ctx.t('status', { a: painted.filter(Boolean).length, b: total, m: moves }));
      if (painted.every((p, i) => p || !floor[i])) {
        done = true;
        ctx.timeout(500, () => ctx.win({ text: ctx.t('status', { a: total, b: total, m: moves }) }));
      }
    });
    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const prev = history.pop();
      if (done || !prev) return;
      ({ pos, painted } = prev);
      ball.style.transitionDuration = '0.15s';
      render();
    });
    render();
  },
};

export default game;

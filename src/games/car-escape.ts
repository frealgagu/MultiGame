import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { cellSize, COLORS } from './shared';

/** Facing: 0 up, 1 right, 2 down, 3 left. */
export interface Car { x: number; y: number; len: number; dir: number }

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

export function carCells(c: Car): [number, number][] {
  const horiz = c.dir === 1 || c.dir === 3;
  return Array.from({ length: c.len }, (_, k) => [c.x + (horiz ? k : 0), c.y + (horiz ? 0 : k)]);
}

/** Squares from the front of the car to the edge of the board, in the order the car would cross them. */
export function exitPath(c: Car, n: number): [number, number][] {
  const cells = carCells(c);
  let [x, y] = c.dir === 1 || c.dir === 2 ? cells[cells.length - 1] : cells[0];
  const out: [number, number][] = [];
  for (;;) {
    x += DX[c.dir]; y += DY[c.dir];
    if (x < 0 || y < 0 || x >= n || y >= n) return out;
    out.push([x, y]);
  }
}

/**
 * Places cars one by one so that each new car can drive out over the cars already there: leaving in the reverse
 * order always works, so every board can be cleared.
 */
export function generate(rng: Rng, n: number, want: number): Car[] {
  const occ = new Array(n * n).fill(false);
  const cars: Car[] = [];
  for (let tries = 0; tries < 3000 && cars.length < want; tries++) {
    const dir = rng.int(0, 3);
    const len = rng.chance(0.2) ? 3 : 2;
    const horiz = dir === 1 || dir === 3;
    const car = { x: rng.int(0, horiz ? n - len : n - 1), y: rng.int(0, horiz ? n - 1 : n - len), len, dir };
    if (carCells(car).some(([x, y]) => occ[y * n + x])) continue;
    if (exitPath(car, n).some(([x, y]) => occ[y * n + x])) continue;
    carCells(car).forEach(([x, y]) => (occ[y * n + x] = true));
    cars.push(car);
  }
  return cars;
}

const game: GameDef = {
  id: 'car-escape',
  icon: '🚙',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Car Escape', desc: 'Get every car out without crashing', help: 'Tap a car to drive it forward, in the direction of its arrow. If nothing is in its way, it leaves the parking lot.\nIf another car is in the way, they crash and the car goes back. Think about the order: after three crashes (two on extreme levels) you lose.', status: 'Cars: {a} · Crashes: {c}/{n}', crashed: 'Too many crashes' },
    es: { name: 'Salida de carros', desc: 'Saca todos los carros sin chocar', help: 'Toca un carro para que avance en la dirección de su flecha. Si no hay nada en su camino, sale del parqueadero.\nSi otro carro estorba, chocan y el carro vuelve a su sitio. Piensa en el orden: con tres choques (dos en los niveles extremos) pierdes.', status: 'Carros: {a} · Choques: {c}/{n}', crashed: 'Demasiados choques' },
    fr: { name: 'Sortie de voitures', desc: 'Faites sortir toutes les voitures sans accident', help: 'Touchez une voiture pour la faire avancer dans le sens de sa flèche. Si rien ne la gêne, elle quitte le parking.\nSi une autre voiture est sur le chemin, elles se heurtent et la voiture revient. Réfléchissez à l’ordre : au troisième accrochage (deuxième aux niveaux extrêmes), vous perdez.', status: 'Voitures : {a} · Accrochages : {c}/{n}', crashed: 'Trop d’accrochages' },
    pt: { name: 'Saída de carros', desc: 'Tire todos os carros sem bater', help: 'Toque em um carro para ele andar na direção da seta. Se nada estiver no caminho, ele sai do estacionamento.\nSe outro carro estiver no caminho, eles batem e o carro volta. Pense na ordem: com três batidas (duas nos níveis extremos) você perde.', status: 'Carros: {a} · Batidas: {c}/{n}', crashed: 'Batidas demais' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = ctx.scale(5, 9);
    const lives = d >= 0.85 ? 2 : 3;
    const cars = generate(ctx.rng, n, Math.round(n * n * (0.2 + 0.12 * d)));
    const gone = new Array(cars.length).fill(false);
    let crashes = 0;
    let over = false;
    const saved = ctx.saved<{ gone: number[]; crashes: number }>();
    if (saved) { saved.gone.forEach((k) => { if (k < cars.length) gone[k] = true; }); crashes = saved.crashes; }
    ctx.autosave(() => (crashes || gone.some(Boolean) ? { gone: gone.flatMap((g, k) => (g ? [k] : [])), crashes } : undefined));

    const cs = cellSize(ctx.root, n, n, 0, 10, 64);
    const board = h('div', { class: 'ce-board' });
    board.style.cssText = `width:${n * cs}px;height:${n * cs}px;background-size:${cs}px ${cs}px`;
    const palette = ctx.rng.shuffle(COLORS.slice(0, 9));
    const els = cars.map((c, k) => {
      const horiz = c.dir === 1 || c.dir === 3;
      const el = h('button', { class: 'ce-car', onclick: () => drive(k) }, h('span', { class: 'ce-arrow' }, '▲'));
      el.style.cssText = `left:${c.x * cs + 3}px;top:${c.y * cs + 3}px;width:${(horiz ? c.len : 1) * cs - 6}px;height:${(horiz ? 1 : c.len) * cs - 6}px;background:${palette[k % palette.length]}`;
      (el.firstChild as HTMLElement).style.cssText = `transform:rotate(${c.dir * 90}deg);font-size:${cs * 0.42}px`;
      if (gone[k]) el.remove();
      else board.append(el);
      return el;
    });
    ctx.root.append(board);

    const occupied = (skip: number) => {
      const occ = new Array(n * n).fill(-1);
      cars.forEach((c, k) => { if (!gone[k] && k !== skip) carCells(c).forEach(([x, y]) => (occ[y * n + x] = k)); });
      return occ;
    };
    const status = () => ctx.setInfo(ctx.t('status', { a: gone.filter((g) => !g).length, c: crashes, n: lives }));
    const busy = new Set<number>();

    function drive(k: number) {
      if (over || gone[k] || busy.has(k)) return;
      const c = cars[k];
      const occ = occupied(k);
      const path = exitPath(c, n);
      const block = path.findIndex(([x, y]) => occ[y * n + x] >= 0);
      const el = els[k];
      if (block < 0) {
        gone[k] = true;
        const dist = (path.length + c.len + 1) * cs;
        el.style.transition = `transform ${0.12 + path.length * 0.04}s ease-in, opacity 0.2s ${0.1 + path.length * 0.04}s`;
        el.style.transform = `translate(${DX[c.dir] * dist}px,${DY[c.dir] * dist}px)`;
        el.style.opacity = '0';
        ctx.sfx('move');
        ctx.timeout(500, () => el.remove());
        status();
        if (gone.every(Boolean)) { over = true; ctx.timeout(350, () => ctx.win({ text: ctx.t('status', { a: 0, c: crashes, n: lives }) })); }
        return;
      }
      // Bump into the car in the way and come back.
      busy.add(k);
      const dist = block * cs + cs * 0.3;
      el.style.transition = `transform ${0.08 + block * 0.04}s ease-in`;
      el.style.transform = `translate(${DX[c.dir] * dist}px,${DY[c.dir] * dist}px)`;
      const hit = els[occ[path[block][1] * n + path[block][0]]];
      ctx.timeout(80 + block * 40, () => {
        ctx.sfx('bad');
        ctx.vibrate(60);
        hit.classList.add('ce-hit');
        el.style.transition = 'transform 0.25s ease-out';
        el.style.transform = '';
        crashes++;
        status();
        ctx.timeout(300, () => { hit.classList.remove('ce-hit'); busy.delete(k); });
        if (crashes >= lives) { over = true; ctx.timeout(400, () => ctx.gameOver({ text: ctx.t('crashed') })); }
      });
    }
    status();
  },
};

export default game;

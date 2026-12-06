import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

export interface Plate { x: number; y: number; w: number; h: number }
export interface Screw { plate: number; x: number; y: number; color: number }
export interface ScrewLevel {
  cols: number;
  rows: number;
  /** From the bottom one to the top one. */
  plates: Plate[];
  screws: Screw[];
  /** Colors of the boxes, in the order they arrive: each box takes three screws. */
  queue: number[];
  /** Spare slots for screws with no box of their color. */
  spare: number;
}
export interface ScrewState {
  out: boolean[];
  /** The two boxes on show, as positions in the queue (-1: none left), and the screws in each. */
  boxes: number[];
  fills: number[];
  next: number;
  /** Colors of the screws waiting in the spare slots. */
  waiting: number[];
  lost: boolean;
}

export const COLORS = ['#e8505b', '#3d8bfd', '#2fbf71', '#f5c542', '#a06cd5', '#f08a3c'];

const covers = (p: Plate, x: number, y: number) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;

export const startState = (lv: ScrewLevel): ScrewState => ({ out: lv.screws.map(() => false), boxes: [0, lv.queue.length > 1 ? 1 : -1], fills: [0, 0], next: 2, waiting: [], lost: false });

/** Whether a plate still has a screw in it. */
export const plateOn = (lv: ScrewLevel, s: ScrewState, p: number) => lv.screws.some((sc, i) => sc.plate === p && !s.out[i]);

/** A screw can come out when no plate above its own one covers it. */
export function isFree(lv: ScrewLevel, s: ScrewState, i: number): boolean {
  if (s.out[i]) return false;
  const sc = lv.screws[i];
  for (let p = sc.plate + 1; p < lv.plates.length; p++) if (covers(lv.plates[p], sc.x, sc.y) && plateOn(lv, s, p)) return false;
  return true;
}

/** Takes out a screw: into a box of its color if there is room, otherwise into a spare slot. */
export function takeOut(lv: ScrewLevel, s0: ScrewState, i: number): ScrewState {
  const s: ScrewState = { out: s0.out.slice(), boxes: s0.boxes.slice(), fills: s0.fills.slice(), next: s0.next, waiting: s0.waiting.slice(), lost: s0.lost };
  s.out[i] = true;
  const c = lv.screws[i].color;
  const k = s.boxes.findIndex((b, j) => b >= 0 && lv.queue[b] === c && s.fills[j] < 3);
  if (k >= 0) s.fills[k]++;
  else {
    s.waiting.push(c);
    if (s.waiting.length > lv.spare) s.lost = true;
  }
  // Full boxes leave; the next ones take the waiting screws of their color.
  for (let changed = true; changed;) {
    changed = false;
    for (let j = 0; j < 2; j++) {
      if (s.boxes[j] >= 0 && s.fills[j] === 3) {
        s.boxes[j] = s.next < lv.queue.length ? s.next++ : -1;
        s.fills[j] = 0;
        changed = true;
      }
      const b = s.boxes[j];
      while (b >= 0 && s.fills[j] < 3 && s.waiting.includes(lv.queue[b])) {
        s.waiting.splice(s.waiting.indexOf(lv.queue[b]), 1);
        s.fills[j]++;
        changed = true;
      }
    }
  }
  return s;
}

export const isWon = (s: ScrewState) => !s.lost && s.out.every(Boolean);

/** Screws to take out, in order, to clear the level (null if not found within the budget). */
export function solveScrews(lv: ScrewLevel, start: ScrewState, budget = 30000): number[] | null {
  const seen = new Set<string>();
  let steps = 0;
  const key = (s: ScrewState) => s.out.map((o) => (o ? 1 : 0)).join('') + '|' + [...s.waiting].sort().join('') + '|' + s.boxes.join() + '|' + s.fills.join();
  const rec = (s: ScrewState): number[] | null => {
    if (isWon(s)) return [];
    if (++steps > budget) return null;
    const k = key(s);
    if (seen.has(k)) return null;
    seen.add(k);
    const free = lv.screws.map((_, i) => i).filter((i) => isFree(lv, s, i));
    // Screws that go straight into a box first.
    const fits = (i: number) => s.boxes.some((b, j) => b >= 0 && lv.queue[b] === lv.screws[i].color && s.fills[j] < 3);
    free.sort((a, b) => Number(fits(b)) - Number(fits(a)));
    for (const i of free) {
      const next = takeOut(lv, s, i);
      if (next.lost) continue;
      const rest = rec(next);
      if (rest) return [i, ...rest];
    }
    return null;
  };
  return rec(start);
}

/** A level that can be cleared: plates piled on a 5×7 board, the harder the more plates, colors and the fewer spare slots. */
export function makeScrews(rng: Rng, d: number): ScrewLevel {
  const cols = 5, rows = 7;
  const plateCount = Math.round(3 + d * 9);
  const colorCount = Math.min(COLORS.length, 2 + Math.round(d * 4));
  const spare = d < 0.3 ? 7 : d < 0.6 ? 6 : d < 0.85 ? 5 : 4;
  let fallback: ScrewLevel | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const plates: Plate[] = [];
    const spots: { plate: number; x: number; y: number }[] = [];
    for (let tries = 0; plates.length < plateCount && tries < 400; tries++) {
      const kind = rng.int(0, 3);
      const [w, hh] = kind === 0 ? [rng.int(2, 4), 1] : kind === 1 ? [1, rng.int(2, 4)] : kind === 2 ? [2, 2] : rng.pick([[2, 3], [3, 2]]);
      const p: Plate = { x: rng.int(0, cols - w), y: rng.int(0, rows - hh), w, h: hh };
      const corners = w > 1 && hh > 1 && rng.chance(0.3 + d * 0.4)
        ? [[p.x, p.y], [p.x + w - 1, p.y], [p.x, p.y + hh - 1], [p.x + w - 1, p.y + hh - 1]]
        : rng.chance(0.5) ? [[p.x, p.y], [p.x + w - 1, p.y + hh - 1]] : [[p.x + w - 1, p.y], [p.x, p.y + hh - 1]];
      if (corners.some(([x, y]) => spots.some((s) => s.x === x && s.y === y))) continue;
      corners.forEach(([x, y]) => spots.push({ plate: plates.length, x, y }));
      plates.push(p);
    }
    // Three screws of each color: drop screws from four-screw plates until the count fits.
    while (spots.length % 3) {
      const four = spots.findIndex((s) => spots.filter((o) => o.plate === s.plate).length > 2);
      if (four < 0) break;
      spots.splice(four, 1);
    }
    if (spots.length % 3) continue;
    const boxes = spots.length / 3;
    const queue = rng.shuffle(Array.from({ length: boxes }, (_, i) => i % colorCount));
    const colors = rng.shuffle(queue.flatMap((c) => [c, c, c]));
    const lv: ScrewLevel = { cols, rows, plates, screws: spots.map((s, i) => ({ ...s, color: colors[i] })), queue, spare };
    if (solveScrews(lv, startState(lv))) return lv;
    fallback ??= { ...lv, spare: spots.length };
  }
  return fallback!;
}

const PLATE_COLORS = ['#c98b55', '#d9a066', '#b8763e', '#e0b07a', '#a8693a'];

const game: GameDef = {
  id: 'screws',
  icon: '🔩',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Unscrew', desc: 'Unscrew the plates and drop the screws into boxes of their color', help: 'Tap a screw to take it out. Only screws that no plate covers can come out. A plate with no screws left falls.\nEach screw goes into the box of its color; a box with three screws leaves and the next one comes. Screws with no box of their color wait in the spare slots: if they fill up, you lose. Drop every plate to finish the level.', status: 'Plates: {n} · Spare: {a}/{b}', full: 'No spare slots left' },
    es: { name: 'Desatornilla', desc: 'Desenrosca las placas y mete los tornillos en las cajas de su color', help: 'Toca un tornillo para sacarlo. Solo salen los tornillos que ninguna placa tapa. Una placa sin tornillos se cae.\nCada tornillo va a la caja de su color; una caja con tres tornillos se va y llega la siguiente. Los tornillos sin caja de su color esperan en los huecos de reserva: si se llenan, pierdes. Haz caer todas las placas para superar el nivel.', status: 'Placas: {n} · Reserva: {a}/{b}', full: 'No quedan huecos de reserva' },
    fr: { name: 'Dévisse', desc: 'Dévissez les plaques et rangez les vis dans les boîtes de leur couleur', help: 'Touchez une vis pour la retirer. Seules les vis qu’aucune plaque ne recouvre peuvent sortir. Une plaque sans vis tombe.\nChaque vis va dans la boîte de sa couleur ; une boîte avec trois vis s’en va et la suivante arrive. Les vis sans boîte de leur couleur attendent dans les cases de réserve : si elles sont pleines, vous perdez. Faites tomber toutes les plaques pour réussir le niveau.', status: 'Plaques : {n} · Réserve : {a}/{b}', full: 'Plus de place en réserve' },
    pt: { name: 'Desparafuse', desc: 'Desparafuse as placas e coloque os parafusos nas caixas da sua cor', help: 'Toque em um parafuso para tirá-lo. Só saem os parafusos que nenhuma placa cobre. Uma placa sem parafusos cai.\nCada parafuso vai para a caixa da sua cor; uma caixa com três parafusos sai e chega a próxima. Parafusos sem caixa da sua cor esperam nos espaços de reserva: se eles enchem, você perde. Derrube todas as placas para passar de nível.', status: 'Placas: {n} · Reserva: {a}/{b}', full: 'Não há mais espaço na reserva' },
  },
  start(ctx) {
    const lv = makeScrews(ctx.rng, ctx.difficulty.d);
    let s = startState(lv);
    const saved = ctx.saved<number[]>();
    const taken: number[] = [];
    for (const i of saved ?? []) { if (!isFree(lv, s, i)) break; s = takeOut(lv, s, i); taken.push(i); }
    ctx.autosave(() => (taken.length ? taken : undefined));
    let over = false;

    const top = h('div', { class: 'sc-top' });
    const { board, cs } = makeBoard(ctx.root, lv.cols, lv.rows, { gap: 0, max: 62, reserveH: 150 });
    board.classList.add('sc-board');
    ctx.root.append(top, board);
    const at = (v: number) => v * cs + 'px';

    const plates = lv.plates.map((p, k) => {
      const el = h('div', { class: 'sc-plate' });
      Object.assign(el.style, { left: at(p.x + 0.08), top: at(p.y + 0.08), width: at(p.w - 0.16), height: at(p.h - 0.16), background: PLATE_COLORS[k % PLATE_COLORS.length], zIndex: String(k * 2 + 1) });
      board.append(el);
      return el;
    });
    const screws = lv.screws.map((sc, i) => {
      const el = h('button', { class: 'sc-screw', onclick: () => tap(i) });
      Object.assign(el.style, { left: at(sc.x + 0.22), top: at(sc.y + 0.22), width: at(0.56), height: at(0.56), background: COLORS[sc.color], zIndex: String(sc.plate * 2 + 2) });
      board.append(el);
      return el;
    });

    function render() {
      top.replaceChildren(
        h('div', { class: 'sc-boxes' }, s.boxes.map((b, j) => h('div', { class: 'sc-box' + (b < 0 ? ' empty' : ''), style: b >= 0 ? `border-color:${COLORS[lv.queue[b]]}` : '' },
          [0, 1, 2].map((k) => h('span', { class: 'sc-slot', style: b >= 0 && k < s.fills[j] ? `background:${COLORS[lv.queue[b]]}` : '' }))))),
        h('div', { class: 'sc-spare' }, Array.from({ length: lv.spare }, (_, k) => h('span', { class: 'sc-slot', style: k < s.waiting.length ? `background:${COLORS[s.waiting[k]]}` : '' }))),
      );
      lv.plates.forEach((_, k) => plates[k].classList.toggle('fall', !plateOn(lv, s, k)));
      lv.screws.forEach((_, i) => {
        screws[i].classList.toggle('out', s.out[i]);
        screws[i].classList.toggle('free', isFree(lv, s, i));
      });
      ctx.setInfo(ctx.t('status', { n: lv.plates.filter((_, k) => plateOn(lv, s, k)).length, a: s.waiting.length, b: lv.spare }));
    }

    function tap(i: number) {
      if (over) return;
      if (!isFree(lv, s, i)) { ctx.sfx('bad'); screws[i].classList.remove('shake'); void screws[i].offsetWidth; screws[i].classList.add('shake'); return; }
      const before = lv.plates.filter((_, k) => plateOn(lv, s, k)).length;
      s = takeOut(lv, s, i);
      taken.push(i);
      screws[i].classList.remove('hint');
      ctx.sfx(lv.plates.filter((_, k) => plateOn(lv, s, k)).length < before ? 'good' : 'pop');
      render();
      if (s.lost) { over = true; ctx.vibrate(120); ctx.timeout(500, () => ctx.gameOver({ text: ctx.t('full') })); }
      else if (isWon(s)) { over = true; ctx.timeout(600, () => ctx.win()); }
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over) return;
      const plan = solveScrews(lv, s, 20000);
      if (!plan?.length) return;
      const el = screws[plan[0]];
      el.classList.remove('hint');
      void el.offsetWidth;
      el.classList.add('hint');
      ctx.sfx('tap');
    });
    render();
  },
};

export default game;

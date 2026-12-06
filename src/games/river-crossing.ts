import { h, toast } from '../core/dom';
import { difficultyFor } from '../core/difficulty';
import { createRng } from '../core/rng';
import { occurrence } from '../core/sequence';
import type { GameDef, Rng } from '../core/types';

/** Kinds of characters, as indexes into counts. */
export const WOLF = 0, SHEEP = 1, SHEPHERD = 2, DOG = 3, BOATMAN = 4, RAM = 5;
export const KINDS = 6;
export const EMOJI = ['🐺', '🐑', '🧑‍🌾', '🐕', '🚣', '🐏'];

export interface Boat { cap: number; at: number }
export interface RiverLevel {
  /** Places from the start bank (0) to the goal bank (last), with islands in between. */
  places: number;
  /** How many of each kind start at each place. */
  counts: number[][];
  boats: Boat[];
  wolvesRow: boolean;
  /** Fewest trips to win. */
  best: number;
}
/** Counts per place (a docked boat's passengers count where it is docked) and where each boat is. */
export interface RiverState { c: number[][]; at: number[] }

const sheepOf = (g: number[]) => g[SHEEP] + g[RAM];
/** Where there are sheep, wolves may not outnumber the shepherds and dogs. */
export const safe = (g: number[]) => !sheepOf(g) || g[WOLF] <= g[SHEPHERD] + g[DOG];
export const seats = (g: number[]) => g.reduce((a, b) => a + b, 0) + g[RAM];
export const canRow = (g: number[], wolvesRow: boolean) => g[SHEPHERD] + g[BOATMAN] + (wolvesRow ? g[WOLF] : 0) > 0;
export const isGoal = (lv: { places: number }, s: RiverState) => s.c.every((g, p) => p === lv.places - 1 || g.every((n) => !n));

export interface Trip { boat: number; group: number[]; to: number }

/** Every group that fits in a boat of this size, taken from what is at the dock. */
function groups(avail: number[], cap: number): number[][] {
  const out: number[][] = [];
  const g = new Array(KINDS).fill(0);
  const rec = (k: number) => {
    if (k === KINDS) { if (seats(g) >= 1) out.push(g.slice()); return; }
    for (let n = 0; n <= avail[k]; n++) {
      g[k] = n;
      if (seats(g) > cap) break;
      rec(k + 1);
    }
    g[k] = 0;
  };
  rec(0);
  return out;
}

/** Trips that break no rule: at the dock left behind, in the boat, and where it lands. */
export function trips(lv: Pick<RiverLevel, 'places' | 'boats' | 'wolvesRow'>, s: RiverState): { trip: Trip; next: RiverState }[] {
  const out: { trip: Trip; next: RiverState }[] = [];
  s.at.forEach((p, b) => {
    for (const to of [p - 1, p + 1]) {
      if (to < 0 || to >= lv.places) continue;
      for (const g of groups(s.c[p], lv.boats[b].cap)) {
        if (!canRow(g, lv.wolvesRow)) continue;
        const left = s.c[p].map((n, k) => n - g[k]);
        const there = s.c[to].map((n, k) => n + g[k]);
        if (!safe(left) || !safe(g) || !safe(there)) continue;
        const c = s.c.slice();
        c[p] = left;
        c[to] = there;
        const at = s.at.slice();
        at[b] = to;
        out.push({ trip: { boat: b, group: g, to }, next: { c, at } });
      }
    }
  });
  return out;
}

/** A number for the state: the last place follows from the others. */
const key = (s: RiverState) => {
  let k = 0;
  for (let p = 0; p < s.c.length - 1; p++) for (const n of s.c[p]) k = k * 7 + n;
  for (const a of s.at) k = k * 4 + a;
  return k;
};

/** The shortest list of trips to the goal, or null. */
export function solveRiver(lv: Pick<RiverLevel, 'places' | 'boats' | 'wolvesRow'>, start: RiverState, limit = 60000, spent?: { n: number }): Trip[] | null {
  if (isGoal(lv, start)) return [];
  const prev = new Map<number, { from: number; trip: Trip } | null>([[key(start), null]]);
  let layer = [start];
  while (layer.length) {
    const next: RiverState[] = [];
    for (const s of layer) {
      const ks = key(s);
      for (const { trip, next: n } of trips(lv, s)) {
        const kn = key(n);
        if (prev.has(kn)) continue;
        prev.set(kn, { from: ks, trip });
        if (isGoal(lv, n)) {
          const path: Trip[] = [];
          for (let e = prev.get(kn); e; e = prev.get(e.from)) path.unshift(e.trip);
          return path;
        }
        if (spent) spent.n++;
        if (prev.size > limit) return null;
        next.push(n);
      }
    }
    layer = next;
  }
  return null;
}

/**
 * A level for difficulty d: plain wolves, sheep and shepherds first, then a boatman and a sheepdog,
 * islands (some with animals already on them), rams that take two seats, rowing wolves and a
 * second boat. Kept if its shortest solution is about as long as the difficulty asks.
 */
/** Two generated levels that come out the same are at least this many levels apart. */
export const RIVER_GAP = 31;

/** A number worked out from the layout of a level: the same layout always gives the same one. */
export function riverPrint(lv: Pick<RiverLevel, 'counts' | 'boats' | 'wolvesRow'>): number {
  const text = JSON.stringify([lv.counts, lv.boats, lv.wolvesRow]);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

/**
 * A random level for difficulty `d`. With `slot` (the level number), it only takes
 * layouts whose riverPrint matches the slot modulo RIVER_GAP, so the same layout can
 * only come back RIVER_GAP levels later (or a multiple of it).
 */
export function makeRiver(rng: Rng, d: number, slot?: number): RiverLevel {
  const want = Math.round(3 + d * 16);
  let best: RiverLevel | null = null, bestOff = Infinity;
  // A fixed amount of searching, so the same level always comes out.
  const spent = { n: 0 };
  for (let attempt = 0, draws = 0; attempt < 400 && draws < 400 * RIVER_GAP * 3 && (!best || spent.n < 120000); draws++) {
    const islands = d < 0.3 ? 0 : d < 0.6 ? rng.int(0, 1) : rng.int(0, 2);
    const places = 2 + islands;
    const g = new Array(KINDS).fill(0);
    g[WOLF] = rng.int(1, 1 + Math.round(d * 3));
    g[SHEEP] = rng.int(1, 1 + Math.round(d * 3));
    if (d >= 0.3 && rng.chance(0.45)) g[BOATMAN] = 1;
    if (d >= 0.3 && rng.chance(0.4)) g[DOG] = 1;
    g[SHEPHERD] = rng.int(g[BOATMAN] ? 0 : 1, 1 + Math.round(d * 2));
    if (d >= 0.5 && rng.chance(0.45)) { g[RAM] = 1; if (g[SHEEP] > 1) g[SHEEP]--; }
    const wolvesRow = d >= 0.5 && rng.chance(0.35);
    const total = g.reduce((a, b) => a + b, 0);
    const boats: Boat[] = [{ cap: total >= 7 || g[RAM] ? rng.int(2, 3) : 2, at: 0 }];
    if (d >= 0.7 && rng.chance(0.5)) boats.push({ cap: rng.int(1, 2), at: rng.int(1, places - 1) });
    const counts = Array.from({ length: places }, () => new Array(KINDS).fill(0));
    counts[0] = g;
    // Islands with animals already living there.
    if (islands && d >= 0.45 && rng.chance(0.6)) {
      for (let k = rng.int(1, 2); k > 0; k--) {
        const kind = rng.pick([WOLF, SHEEP, WOLF, DOG, SHEEP]);
        const isle = rng.int(1, islands);
        if (kind === DOG && counts[0][DOG]) { counts[0][DOG]--; counts[isle][DOG]++; continue; }
        counts[isle][kind]++;
      }
    }
    if (!counts.every(safe) || !canRow(counts[0], wolvesRow)) continue;
    // Layouts are cheap to draw: skip those of another slot before solving.
    if (slot !== undefined && riverPrint({ counts, boats, wolvesRow }) % RIVER_GAP !== slot % RIVER_GAP) continue;
    attempt++;
    // Small levels belong to the catalog of easy levels (see smallLevels): only as a last resort.
    const small = boats.length === 1 && boats[0].cap === 2 && !g[RAM] && !wolvesRow && counts.slice(1).every((c) => c.every((n) => !n));
    const lv = { places, counts, boats, wolvesRow, best: 0 };
    const plan = solveRiver(lv, { c: counts, at: boats.map((b) => b.at) }, 20000, spent);
    if (!plan) continue;
    const off = (plan.length < want ? (want - plan.length) * 1.5 : plan.length - want) + (small ? 100 : 0);
    if (off < bestOff) { best = { ...lv, best: plan.length }; bestOff = off; }
    if (off <= 2) break;
  }
  // No layout of this slot was found: take any.
  return best ?? makeRiver(rng, d);
}

let catalog: { ramp: RiverLevel[]; easy: RiverLevel[] } | null = null;

/**
 * Every small level (one boat for two, no ram, at most one empty island),
 * solved. `ramp`: the shortest ones in order, for the first levels. `easy`: a
 * fixed shuffle of the next ones, for the easy levels that come back later.
 */
function smallLevels() {
  if (catalog) return catalog;
  const all: RiverLevel[] = [];
  for (let places = 2; places <= 3; places++) {
    for (let w = 1; w <= 3; w++) for (let sh = 1; sh <= 3; sh++) for (let p = 0; p <= 3; p++) for (let dog = 0; dog <= 1; dog++) for (let man = 0; man <= 1; man++) {
      const g = new Array(KINDS).fill(0);
      g[WOLF] = w; g[SHEEP] = sh; g[SHEPHERD] = p; g[DOG] = dog; g[BOATMAN] = man;
      if (!safe(g) || !canRow(g, false)) continue;
      const counts = [g, ...Array.from({ length: places - 1 }, () => new Array(KINDS).fill(0))];
      const lv: RiverLevel = { places, counts, boats: [{ cap: 2, at: 0 }], wolvesRow: false, best: 0 };
      const plan = solveRiver(lv, { c: counts, at: [0] });
      if (plan) all.push({ ...lv, best: plan.length });
    }
  }
  const size = (lv: RiverLevel) => lv.counts[0].reduce((a, b) => a + b, 0);
  all.sort((a, b) => a.best - b.best || a.places - b.places || size(a) - size(b) || a.counts[0].join().localeCompare(b.counts[0].join()));
  const ramp = all.filter((lv) => lv.places === 2 && !lv.counts[0][DOG] && !lv.counts[0][BOATMAN]).slice(0, RAMP);
  const easy = createRng('river-crossing-easy').shuffle(all.filter((lv) => !ramp.includes(lv) && lv.best >= 7 && lv.best <= 14));
  return (catalog = { ramp, easy });
}

const RAMP = 15;
const inRamp = (level: number) => difficultyFor(level).d < 0.3;
const isEasy = (level: number) => !inRamp(level) && difficultyFor(level).d < 0.4;

/**
 * The puzzle of a level. The easiest levels walk a fixed catalog, so they never
 * repeat until it is used up; the rest come from the random generator.
 */
export function riverLevel(level: number): RiverLevel {
  if (inRamp(level)) {
    const { ramp } = smallLevels();
    const i = occurrence(level, inRamp);
    if (i < ramp.length) return structuredClone(ramp[i]);
  }
  if (inRamp(level) || isEasy(level)) {
    const { easy } = smallLevels();
    return structuredClone(easy[occurrence(level, isEasy) % easy.length]);
  }
  return makeRiver(createRng(`river-crossing#${level}`), difficultyFor(level).d, level);
}

const game: GameDef = {
  id: 'river-crossing',
  icon: '🛶',
  category: 'puzzle',
  mode: 'levels',
  generator: 2,
  strings: {
    en: {
      name: 'River Crossing', desc: 'Take the flock across the river without the wolves getting the sheep',
      help: 'Get everyone to the bank with the 🏁. Tap a character to get in or out of the boat, and tap an arrow to cross. Someone who can row has to be on board.\nWherever there are sheep, on land or in the boat, there can never be more wolves than guards (🧑‍🌾 shepherds and 🐕 dogs), or the wolves attack and you lose.\n🧑‍🌾 rows and guards. 🐕 guards but cannot row. 🚣 rows but does not guard. 🐏 is a sheep that takes two seats. On some levels the wolves row too, and islands or a second boat help along the way.',
      status: 'Trips: {n} · Best: {b}', won: 'Across in {n} trips (best: {b})', eaten: 'The wolves attacked the sheep!', rule: 'Where there are sheep, wolves cannot outnumber the guards', rowers: 'Who can row', ram: 'The ram takes two seats', stuck: 'No safe trip from here: undo',
    },
    es: {
      name: 'Cruza el río', desc: 'Lleva el rebaño al otro lado sin que los lobos ataquen a las ovejas',
      help: 'Lleva a todos a la orilla con la 🏁. Toca un personaje para subirlo o bajarlo de la barca y toca una flecha para cruzar. Siempre tiene que ir alguien que sepa remar.\nDonde haya ovejas, en tierra o en la barca, nunca puede haber más lobos que guardianes (🧑‍🌾 pastores y 🐕 perros), o los lobos atacan y pierdes.\n🧑‍🌾 rema y cuida. 🐕 cuida pero no rema. 🚣 rema pero no cuida. 🐏 es una oveja que ocupa dos puestos. En algunos niveles los lobos también reman, y las islas o una segunda barca ayudan por el camino.',
      status: 'Viajes: {n} · Mínimo: {b}', won: 'Cruzaron en {n} viajes (mínimo: {b})', eaten: '¡Los lobos atacaron a las ovejas!', rule: 'Donde hay ovejas, los lobos no pueden ser más que los guardianes', rowers: 'Quién puede remar', ram: 'El carnero ocupa dos puestos', stuck: 'No hay ningún viaje seguro desde aquí: deshaz',
    },
    fr: {
      name: 'Traverse la rivière', desc: 'Faites traverser le troupeau sans que les loups attrapent les moutons',
      help: 'Amenez tout le monde sur la rive avec le 🏁. Touchez un personnage pour le faire monter ou descendre de la barque, et touchez une flèche pour traverser. Quelqu’un qui sait ramer doit être à bord.\nLà où il y a des moutons, à terre ou dans la barque, il ne peut jamais y avoir plus de loups que de gardiens (🧑‍🌾 bergers et 🐕 chiens), sinon les loups attaquent et vous perdez.\n🧑‍🌾 rame et garde. 🐕 garde mais ne rame pas. 🚣 rame mais ne garde pas. 🐏 est un mouton qui prend deux places. Dans certains niveaux les loups rament aussi, et des îles ou une seconde barque aident en chemin.',
      status: 'Traversées : {n} · Minimum : {b}', won: 'Traversée en {n} trajets (minimum : {b})', eaten: 'Les loups ont attaqué les moutons !', rule: 'Là où il y a des moutons, les loups ne peuvent pas être plus nombreux que les gardiens', rowers: 'Qui sait ramer', ram: 'Le bélier prend deux places', stuck: 'Aucun trajet sûr d’ici : annulez',
    },
    pt: {
      name: 'Atravesse o rio', desc: 'Leve o rebanho para o outro lado sem os lobos atacarem as ovelhas',
      help: 'Leve todos para a margem com a 🏁. Toque num personagem para subir ou descer do barco e toque numa seta para atravessar. Sempre tem que ir alguém que saiba remar.\nOnde houver ovelhas, em terra ou no barco, nunca pode haver mais lobos que guardiões (🧑‍🌾 pastores e 🐕 cães), senão os lobos atacam e você perde.\n🧑‍🌾 rema e protege. 🐕 protege mas não rema. 🚣 rema mas não protege. 🐏 é uma ovelha que ocupa dois lugares. Em alguns níveis os lobos também remam, e ilhas ou um segundo barco ajudam no caminho.',
      status: 'Viagens: {n} · Mínimo: {b}', won: 'Atravessaram em {n} viagens (mínimo: {b})', eaten: 'Os lobos atacaram as ovelhas!', rule: 'Onde há ovelhas, os lobos não podem ser mais que os guardiões', rowers: 'Quem sabe remar', ram: 'O carneiro ocupa dois lugares', stuck: 'Nenhuma viagem segura daqui: desfaça',
    },
  },
  start(ctx) {
    const lv = riverLevel(ctx.level);
    const P = lv.places;
    // Every character, and where it is: place p as p, boat b as -(b + 1).
    const chars: { kind: number }[] = [];
    let where: number[] = [];
    lv.counts.forEach((g, p) => g.forEach((n, kind) => { for (let k = 0; k < n; k++) { chars.push({ kind }); where.push(p); } }));
    let boatsAt = lv.boats.map((b) => b.at);
    let made = 0;
    const saved = ctx.saved<{ where: number[]; boatsAt: number[]; made: number }>();
    if (saved?.where.length === where.length && saved.boatsAt.length === boatsAt.length) ({ where, boatsAt, made } = saved);
    ctx.autosave(() => (made ? { where, boatsAt, made } : undefined));
    const history: { where: number[]; boatsAt: number[]; made: number }[] = [];
    let over = false, busy = false;

    const placeOf = (i: number) => (where[i] >= 0 ? where[i] : boatsAt[-where[i] - 1]);
    const groupAt = (test: (i: number) => boolean) => {
      const g = new Array(KINDS).fill(0);
      chars.forEach((c, i) => { if (test(i)) g[c.kind]++; });
      return g;
    };
    const inBoat = (b: number) => groupAt((i) => where[i] === -(b + 1));
    const state = (): RiverState => ({ c: Array.from({ length: P }, (_, p) => groupAt((i) => placeOf(i) === p)), at: boatsAt.slice() });

    // Layout: the start bank on top, islands, the goal bank at the bottom.
    const present = groupAt(() => true);
    const kindsHere = (ks: number[]) => ks.filter((k) => present[k]).map((k) => EMOJI[k]).join(' ');
    const rules = h('div', { class: 'rc-rules' },
      h('span', { class: 'rc-rule', title: ctx.t('rule') }, `${kindsHere([SHEEP, RAM])}: ${EMOJI[WOLF]} ≤ ${kindsHere([SHEPHERD, DOG]).replace(' ', ' + ')}`),
      h('span', { class: 'rc-rule', title: ctx.t('rowers') }, `🛶 ${[SHEPHERD, BOATMAN, ...(lv.wolvesRow ? [WOLF] : [])].filter((k) => present[k]).map((k) => EMOJI[k]).join(' ')}`),
    );
    if (present[RAM]) rules.append(h('span', { class: 'rc-rule', title: ctx.t('ram') }, `${EMOJI[RAM]} = 2 🪑`));
    const river = h('div', { class: 'rc-river' });
    if (chars.length > 8) river.classList.add('small');
    const lands: HTMLElement[] = [], docks: HTMLElement[] = [], panels: HTMLElement[] = [];
    for (let p = 0; p < P; p++) {
      const land = h('div', { class: 'rc-land' });
      const dock = h('div', { class: 'rc-dock' });
      const panel = h('div', { class: `rc-place${p > 0 && p < P - 1 ? ' isle' : ''}${p === P - 1 ? ' goal' : ''}` }, land, dock);
      lands.push(land); docks.push(dock); panels.push(panel);
      river.append(panel);
    }
    ctx.root.append(h('div', { class: 'rc-wrap' }, rules, river));

    const charEls = chars.map((c, i) => h('button', { class: 'rc-char', onclick: () => tap(i) }, EMOJI[c.kind]));
    const boatEls = lv.boats.map((b, bi) => {
      const seatsEl = h('div', { class: 'rc-seats' });
      const up = h('button', { class: 'rc-go', onclick: () => cross(bi, boatsAt[bi] - 1) }, '▲');
      const down = h('button', { class: 'rc-go', onclick: () => cross(bi, boatsAt[bi] + 1) }, '▼');
      const el = h('div', { class: 'rc-boat' }, seatsEl, h('div', { class: 'rc-arrows' }, up, down));
      return { el, seatsEl, up, down, cap: b.cap };
    });

    function render() {
      // Move elements to their new spots and slide them there from where they were.
      const moving = [...charEls, ...boatEls.map((b) => b.el)];
      const before = moving.map((el) => (el.isConnected ? el.getBoundingClientRect() : null));
      boatEls.forEach((b, bi) => {
        docks[boatsAt[bi]].append(b.el);
        b.seatsEl.replaceChildren();
      });
      lands.forEach((l) => l.replaceChildren());
      charEls.forEach((el, i) => (where[i] >= 0 ? lands[where[i]] : boatEls[-where[i] - 1].seatsEl).append(el));
      boatEls.forEach((b, bi) => {
        const used = seats(inBoat(bi));
        for (let k = used; k < b.cap; k++) b.seatsEl.append(h('span', { class: 'rc-seat' }));
        const g = inBoat(bi);
        const ok = !over && seats(g) > 0 && canRow(g, lv.wolvesRow);
        b.up.style.visibility = boatsAt[bi] > 0 ? '' : 'hidden';
        b.down.style.visibility = boatsAt[bi] < P - 1 ? '' : 'hidden';
        b.up.disabled = b.down.disabled = !ok;
      });
      moving.forEach((el, k) => {
        const a = before[k];
        if (!a) return;
        const b = el.getBoundingClientRect();
        const dx = a.left - b.left, dy = a.top - b.top;
        if (!dx && !dy) return;
        el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: Math.min(450, 160 + Math.hypot(dx, dy)), easing: 'ease-in-out' });
      });
      ctx.setInfo(ctx.t('status', { n: made, b: lv.best }));
    }

    function tap(i: number) {
      if (over || busy) return;
      if (where[i] < 0) { where[i] = boatsAt[-where[i] - 1]; ctx.sfx('tap'); render(); return; }
      const p = where[i];
      const need = chars[i].kind === RAM ? 2 : 1;
      const b = boatsAt.findIndex((at, bi) => at === p && seats(inBoat(bi)) + need <= lv.boats[bi].cap);
      if (b < 0) { ctx.sfx('bad'); return; }
      where[i] = -(b + 1);
      ctx.sfx('tap');
      render();
    }

    function lose(at: HTMLElement, who: number[]) {
      over = true;
      at.classList.add('rc-danger');
      who.forEach((i) => charEls[i].classList.add(chars[i].kind === WOLF ? 'rc-attack' : chars[i].kind === SHEEP || chars[i].kind === RAM ? 'rc-scared' : 'rc-x'));
      at.append(h('span', { class: 'rc-boom' }, '💥'));
      ctx.sfx('lose');
      ctx.vibrate(150);
      ctx.timeout(1500, () => ctx.gameOver({ text: ctx.t('eaten') }));
      render();
    }

    function cross(b: number, to: number) {
      if (over || busy || to < 0 || to >= P) return;
      const g = inBoat(b);
      if (!seats(g) || !canRow(g, lv.wolvesRow)) return;
      history.push({ where: where.slice(), boatsAt: boatsAt.slice(), made });
      const from = boatsAt[b];
      boatsAt[b] = to;
      made++;
      ctx.sfx('pop');
      render();
      busy = true;
      ctx.timeout(460, () => {
        busy = false;
        const s = state();
        const at = (p: number) => chars.map((_, i) => i).filter((i) => placeOf(i) === p);
        if (!safe(s.c[from])) return lose(panels[from], at(from));
        if (!safe(g)) return lose(boatEls[b].el, chars.map((_, i) => i).filter((i) => where[i] === -(b + 1)));
        if (!safe(s.c[to])) return lose(panels[to], at(to));
        if (isGoal(lv, s)) {
          over = true;
          render();
          ctx.sfx('win');
          ctx.timeout(500, () => ctx.win({ text: ctx.t('won', { n: made, b: lv.best }) }));
        } else if (!trips(lv, s).length) toast(ctx.t('stuck'));
      });
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      if (over || busy || !history.length) return;
      ({ where, boatsAt, made } = history.pop()!);
      ctx.sfx('tap');
      render();
    });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over || busy) return;
      const plan = solveRiver(lv, state());
      if (!plan?.length) { toast(ctx.t('stuck')); return; }
      const { boat, group, to } = plan[0];
      const p = boatsAt[boat];
      // Everyone off the boats at that bank, then the right group on board.
      where = where.map((w) => (w < 0 && boatsAt[-w - 1] === p ? p : w));
      const need = group.slice();
      chars.forEach((c, i) => { if (where[i] === p && need[c.kind] > 0) { need[c.kind]--; where[i] = -(boat + 1); } });
      ctx.sfx('pop');
      render();
      const btn = to < p ? boatEls[boat].up : boatEls[boat].down;
      btn.classList.add('hint');
      ctx.timeout(2500, () => btn.classList.remove('hint'));
    });
    render();
  },
};


export default game;

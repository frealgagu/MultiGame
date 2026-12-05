import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { COLORS } from './shared';

/** Bolts hold nuts bottom to top; `seen` marks nuts that have been uncovered at least once. */
export interface NutState { bolts: number[][]; seen: boolean[][] }

/** The run of same-colored nuts on top of a bolt. */
export const topRun = (bolt: number[]) => {
  let n = 0;
  while (n < bolt.length && bolt[bolt.length - 1 - n] === bolt[bolt.length - 1]) n++;
  return n;
};

/** How many nuts would move from bolt `a` to bolt `b` (0 if the move is not allowed). */
export function movable(s: NutState, a: number, b: number, cap: number): number {
  const from = s.bolts[a], to = s.bolts[b];
  if (a === b || !from.length || to.length >= cap) return 0;
  if (to.length && to[to.length - 1] !== from[from.length - 1]) return 0;
  return Math.min(topRun(from), cap - to.length);
}

export function move(s: NutState, a: number, b: number, cap: number): number {
  const n = movable(s, a, b, cap);
  for (let k = 0; k < n; k++) {
    s.bolts[b].push(s.bolts[a].pop()!);
    s.seen[b].push(true);
    s.seen[a].pop();
  }
  if (s.bolts[a].length) s.seen[a][s.bolts[a].length - 1] = true;
  return n;
}

export const sortedNuts = (s: NutState, cap: number) => s.bolts.every((b) => !b.length || (b.length === cap && b.every((c) => c === b[0])));

/** Depth-first search over moves, with a budget, to check a deal can be sorted. */
export function solvable(start: NutState, cap: number, budget = 15000): boolean {
  const seen = new Set<string>();
  const rec = (bolts: number[][]): boolean => {
    if (sortedNuts({ bolts, seen: [] }, cap)) return true;
    if (seen.size > budget) return false;
    const key = bolts.map((b) => b.join(',')).sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    for (let a = 0; a < bolts.length; a++) for (let b = 0; b < bolts.length; b++) {
      const s = { bolts: bolts.map((x) => x.slice()), seen: bolts.map((x) => x.map(() => true)) };
      // Moving a whole single-colored bolt onto an empty one never helps.
      if (!s.bolts[b].length && topRun(s.bolts[a]) === s.bolts[a].length) continue;
      if (!move(s, a, b, cap)) continue;
      if (rec(s.bolts)) return true;
    }
    return false;
  };
  return rec(start.bolts.map((b) => b.slice()));
}

export function deal(rng: Rng, colors: number, cap: number, empty: number): NutState {
  for (let attempt = 0; ; attempt++) {
    const nuts = rng.shuffle(Array.from({ length: colors * cap }, (_, k) => k % colors));
    const bolts = Array.from({ length: colors + empty }, (_, b) => (b < colors ? nuts.slice(b * cap, b * cap + cap) : []));
    const s = { bolts, seen: bolts.map((b) => b.map((_, k) => k === b.length - 1)) };
    if (sortedNuts(s, cap)) continue;
    if (attempt > 30 || solvable(s, cap)) return s;
  }
}

const game: GameDef = {
  id: 'nuts',
  icon: '🔩',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Nuts and Bolts', desc: 'Screw the nuts so each bolt has one color', help: 'Tap a bolt to pick up its top nuts (all the ones of the same color on top), then tap another bolt to screw them on. They only go onto an empty bolt or onto a nut of the same color, and each bolt has room for a few.\nOn harder levels the nuts underneath are hidden ❓ until they come to the top. Sort every color to win.', status: 'Moves: {m}' },
    es: { name: 'Tornillos', desc: 'Enrosca las tuercas para que cada tornillo tenga un color', help: 'Toca un tornillo para tomar sus tuercas de arriba (todas las del mismo color que estén encima) y luego toca otro tornillo para enroscarlas. Solo van en un tornillo vacío o sobre una tuerca del mismo color, y en cada tornillo caben pocas.\nEn los niveles difíciles las tuercas de abajo están ocultas ❓ hasta que quedan arriba. Ordena todos los colores para ganar.', status: 'Movimientos: {m}' },
    fr: { name: 'Écrous et boulons', desc: 'Vissez les écrous pour une couleur par boulon', help: 'Touchez un boulon pour prendre ses écrous du dessus (tous ceux de la même couleur au sommet), puis touchez un autre boulon pour les visser. Ils ne vont que sur un boulon vide ou sur un écrou de la même couleur, et chaque boulon en contient peu.\nAux niveaux difficiles, les écrous du dessous sont cachés ❓ jusqu’à ce qu’ils arrivent en haut. Triez toutes les couleurs pour gagner.', status: 'Coups : {m}' },
    pt: { name: 'Porcas e parafusos', desc: 'Rosqueie as porcas para cada parafuso ter uma cor', help: 'Toque em um parafuso para pegar as porcas de cima (todas as da mesma cor no topo) e depois toque em outro parafuso para rosqueá-las. Elas só vão em um parafuso vazio ou sobre uma porca da mesma cor, e cada parafuso comporta poucas.\nNos níveis difíceis as porcas de baixo ficam escondidas ❓ até chegarem ao topo. Separe todas as cores para ganhar.', status: 'Movimentos: {m}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const colors = ctx.scale(3, 9);
    const cap = d < 0.5 ? 4 : 5;
    const empty = d < 0.75 ? 2 : 1;
    const hidden = d >= 0.35;
    let s = deal(ctx.rng, colors, cap, empty);
    let moves = 0;
    const saved = ctx.saved<{ s: NutState; moves: number }>();
    if (saved?.s.bolts.length === colors + empty) ({ s, moves } = saved);
    ctx.autosave(() => (moves ? { s, moves } : undefined));
    const history: string[] = [];
    let sel = -1;
    const palette = COLORS.slice(0, 9);

    const field = h('div', { class: 'nt-field' });
    ctx.root.append(field);

    function render() {
      field.replaceChildren(...s.bolts.map((bolt, b) => {
        const lift = b === sel ? topRun(bolt) : 0;
        const done = bolt.length === cap && bolt.every((c) => c === bolt[0]);
        return h('button', { class: 'nt-bolt' + (b === sel ? ' sel' : '') + (done ? ' done' : ''), onclick: () => tap(b) },
          h('div', { class: 'nt-rod' }),
          h('div', { class: 'nt-stack' }, ...bolt.map((c, k) => {
            const show = !hidden || s.seen[b][k];
            const el = h('div', { class: 'nt-nut' + (show ? '' : ' hidden') + (k >= bolt.length - lift ? ' up' : '') }, show ? '' : '❓');
            if (show) el.style.setProperty('--n', palette[c]);
            return el;
          })),
          h('div', { class: 'nt-base' }));
      }));
      field.style.setProperty('--cap', String(cap));
      ctx.setInfo(ctx.t('status', { m: moves }));
    }

    function tap(b: number) {
      if (sel < 0) {
        if (!s.bolts[b].length) return;
        sel = b; ctx.sfx('tap'); render(); return;
      }
      if (sel === b) { sel = -1; render(); return; }
      const snapshot = JSON.stringify(s);
      if (!movable(s, sel, b, cap)) {
        if (s.bolts[b].length) { sel = b; ctx.sfx('tap'); } else { ctx.sfx('bad'); ctx.vibrate(); }
        render();
        return;
      }
      move(s, sel, b, cap);
      history.push(snapshot);
      moves++;
      sel = -1;
      const done = s.bolts[b].length === cap && s.bolts[b].every((c) => c === s.bolts[b][0]);
      ctx.sfx(done ? 'good' : 'move');
      render();
      if (sortedNuts(s, cap)) ctx.win({ text: ctx.t('status', { m: moves }) });
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const prev = history.pop();
      if (!prev) return;
      // Undo puts the nuts back but what was uncovered stays known.
      const seen = s.seen;
      s = JSON.parse(prev);
      s.seen = s.seen.map((col, b) => col.map((v, k) => v || (seen[b]?.[k] ?? false)));
      moves++;
      sel = -1;
      render();
    });
    render();
  },
};

export default game;

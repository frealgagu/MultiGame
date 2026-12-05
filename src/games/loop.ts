import { svg, h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { DIRS4 } from './shared';

/**
 * Edges of a w×h grid: horizontal ones first (row y of (h+1), column x of w), then vertical ones
 * (row y of h, column x of w+1).
 */
export const hEdge = (w: number, x: number, y: number) => y * w + x;
export const vEdge = (w: number, h: number, x: number, y: number) => (h + 1) * w + y * (w + 1) + x;
export const cellEdges = (w: number, h: number, i: number) => {
  const x = i % w, y = Math.floor(i / w);
  return [hEdge(w, x, y), hEdge(w, x, y + 1), vEdge(w, h, x, y), vEdge(w, h, x + 1, y)];
};
/** The two corner points (as vertex indices) of an edge. Vertices are numbered y*(w+1)+x. */
export function edgeEnds(w: number, h: number, e: number): [number, number] {
  const H = (h + 1) * w;
  if (e < H) { const y = Math.floor(e / w), x = e % w; return [y * (w + 1) + x, y * (w + 1) + x + 1]; }
  const k = e - H, y = Math.floor(k / (w + 1)), x = k % (w + 1);
  return [y * (w + 1) + x, (y + 1) * (w + 1) + x];
}

/** A random region with no holes and no pinch points: its outline is one simple loop. */
export function region(rng: Rng, w: number, h: number, share: number): boolean[] {
  const inside = new Array(w * h).fill(false);
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside[y * w + x];
  const ok = () => {
    // No 2×2 square in a checkerboard pattern (the outline would touch itself).
    for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x, y + 1), d = at(x + 1, y + 1);
      if (a === d && b === c && a !== b) return false;
    }
    // Every outside square must reach the border (no holes).
    const seen = new Set<number>();
    const stack: number[] = [];
    for (let i = 0; i < w * h; i++) {
      const x = i % w, y = Math.floor(i / w);
      if (!inside[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) { seen.add(i); stack.push(i); }
    }
    while (stack.length) {
      const i = stack.pop()!;
      for (const [dx, dy] of DIRS4) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const j = y * w + x;
        if (!inside[j] && !seen.has(j)) { seen.add(j); stack.push(j); }
      }
    }
    return inside.every((v, i) => v || seen.has(i));
  };
  inside[rng.int(0, w * h - 1)] = true;
  let size = 1;
  for (let tries = 0; tries < w * h * 40 && size < w * h * share; tries++) {
    const i = rng.int(0, w * h - 1);
    if (inside[i]) continue;
    const x = i % w, y = Math.floor(i / w);
    if (!DIRS4.some(([dx, dy]) => at(x + dx, y + dy))) continue;
    inside[i] = true;
    if (ok()) size++;
    else inside[i] = false;
  }
  return inside;
}

/** Number of loop edges around each square, for a region. */
export function cluesFor(inside: boolean[], w: number, h: number): number[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside[y * w + x];
  return inside.map((v, i) => {
    const x = i % w, y = Math.floor(i / w);
    return DIRS4.filter(([dx, dy]) => at(x + dx, y + dy) !== v).length;
  });
}

/** Whether the lines form exactly one closed loop. */
export function isSingleLoop(lines: boolean[], w: number, h: number): boolean {
  const deg = new Array((w + 1) * (h + 1)).fill(0);
  const adj = new Map<number, number[]>();
  let total = 0;
  lines.forEach((on, e) => {
    if (!on) return;
    total++;
    const [a, b] = edgeEnds(w, h, e);
    deg[a]++; deg[b]++;
    adj.set(a, [...(adj.get(a) ?? []), e]);
    adj.set(b, [...(adj.get(b) ?? []), e]);
  });
  if (!total || deg.some((d) => d !== 0 && d !== 2)) return false;
  const first = lines.indexOf(true);
  const seen = new Set([first]);
  const stack = [first];
  while (stack.length) {
    const e = stack.pop()!;
    for (const v of edgeEnds(w, h, e)) for (const f of adj.get(v)!) if (!seen.has(f)) { seen.add(f); stack.push(f); }
  }
  return seen.size === total;
}

const game: GameDef = {
  id: 'loop',
  icon: '➰',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Loop', desc: 'Draw one closed loop around the numbers', help: 'Tap the gaps between the dots to draw lines and make a single closed loop, with no crossings or branches.\nEach number says how many of its four sides the loop uses. Tap a line again to mark it with an ✕ (no line here) and once more to clear it.', status: 'Lines: {n}' },
    es: { name: 'Lazo', desc: 'Dibuja un solo lazo cerrado alrededor de los números', help: 'Toca los espacios entre los puntos para trazar líneas y formar un único lazo cerrado, sin cruces ni ramas.\nCada número dice cuántos de sus cuatro lados usa el lazo. Toca otra vez una línea para marcarla con ✕ (aquí no va) y una vez más para borrarla.', status: 'Líneas: {n}' },
    fr: { name: 'Boucle', desc: 'Tracez une seule boucle fermée autour des nombres', help: 'Touchez les espaces entre les points pour tracer des traits et former une seule boucle fermée, sans croisement ni branche.\nChaque nombre indique combien de ses quatre côtés la boucle utilise. Touchez encore un trait pour le marquer d’un ✕ (pas de trait ici) et encore une fois pour l’effacer.', status: 'Traits : {n}' },
    pt: { name: 'Laço', desc: 'Desenhe um só laço fechado em volta dos números', help: 'Toque nos espaços entre os pontos para traçar linhas e formar um único laço fechado, sem cruzamentos nem ramos.\nCada número diz quantos dos seus quatro lados o laço usa. Toque de novo em uma linha para marcá-la com ✕ (aqui não vai) e mais uma vez para apagá-la.', status: 'Linhas: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const w = d < 0.2 ? 4 : d < 0.45 ? 5 : d < 0.7 ? 6 : 7;
    const hh = w + (d < 0.45 ? 0 : 1);
    const inside = region(ctx.rng, w, hh, 0.45 + 0.1 * ctx.rng.next());
    const clues = cluesFor(inside, w, hh);
    const solution = new Array((hh + 1) * w + hh * (w + 1)).fill(false);
    // An edge is on the loop when exactly one side of it is inside the region.
    const edgeOn = (e: number) => {
      const H = (hh + 1) * w;
      if (e < H) {
        const y = Math.floor(e / w), x = e % w;
        const up = y > 0 && inside[(y - 1) * w + x], down = y < hh && inside[y * w + x];
        return up !== down;
      }
      const k = e - H, y = Math.floor(k / (w + 1)), x = k % (w + 1);
      const l = x > 0 && inside[y * w + x - 1], r = x < w && inside[y * w + x];
      return l !== r;
    };
    solution.forEach((_, e) => (solution[e] = edgeOn(e)));
    const showShare = d < 0.25 ? 0.95 : d < 0.6 ? 0.8 : 0.68;
    const shown = clues.map(() => ctx.rng.chance(showShare));
    /** 0 nothing, 1 line, 2 cross. */
    let state = new Array(solution.length).fill(0);
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) state = saved;
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));

    const S = 48, M = 14;
    const vw = w * S + 2 * M, vh = hh * S + 2 * M;
    const root = svg('svg', { class: 'lp-board', viewBox: `0 0 ${vw} ${vh}` });
    const maxW = Math.min((ctx.root.clientWidth || 360) - 8, 520);
    const maxH = (ctx.root.clientHeight || 560) - 20;
    const scale = Math.min(maxW / vw, maxH / vh);
    root.style.width = vw * scale + 'px';
    root.style.height = vh * scale + 'px';
    const P = (x: number, y: number) => [M + x * S, M + y * S];
    const clueEls = clues.map((c, i) => {
      const [x, y] = P((i % w) + 0.5, Math.floor(i / w) + 0.5);
      const t = svg('text', { x, y: y + 1, class: 'lp-clue', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      t.textContent = shown[i] ? String(c) : '';
      root.append(t);
      return t;
    });
    const edgeEls = solution.map((_, e) => {
      const [a, b] = edgeEnds(w, hh, e);
      const [x1, y1] = P(a % (w + 1), Math.floor(a / (w + 1)));
      const [x2, y2] = P(b % (w + 1), Math.floor(b / (w + 1)));
      const cross = svg('text', { x: (x1 + x2) / 2, y: (y1 + y2) / 2 + 1, class: 'lp-x', 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      cross.textContent = '✕';
      const g = svg('g', { class: 'lp-edge' },
        svg('line', { x1, y1, x2, y2, class: 'lp-line' }),
        cross,
        svg('line', { x1, y1, x2, y2, class: 'lp-hit' }));
      g.addEventListener('click', () => tap(e));
      root.append(g);
      return g;
    });
    for (let y = 0; y <= hh; y++) for (let x = 0; x <= w; x++) {
      const [cx, cy] = P(x, y);
      root.append(svg('circle', { cx, cy, r: 3.5, class: 'lp-dot' }));
    }
    ctx.root.append(h('div', { class: 'stack' }, root));

    const lines = () => state.map((s) => s === 1);
    function render() {
      edgeEls.forEach((g, e) => g.setAttribute('class', 'lp-edge s' + state[e]));
      clueEls.forEach((t, i) => {
        if (!shown[i]) return;
        const n = cellEdges(w, hh, i).filter((e) => state[e] === 1).length;
        t.setAttribute('class', 'lp-clue' + (n === clues[i] ? ' ok' : n > clues[i] ? ' bad' : ''));
      });
      ctx.setInfo(ctx.t('status', { n: state.filter((s) => s === 1).length }));
    }

    function solved() {
      const l = lines();
      return clues.every((c, i) => !shown[i] || cellEdges(w, hh, i).filter((e) => l[e]).length === c) && isSingleLoop(l, w, hh);
    }

    function tap(e: number) {
      state[e] = (state[e] + 1) % 3;
      ctx.sfx(state[e] === 1 ? 'tap' : 'move');
      render();
      if (solved()) ctx.win();
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Fix one wrong line or cross, or else draw one missing line.
      const wrong = state.findIndex((s, e) => (s === 1 && !solution[e]) || (s === 2 && solution[e]));
      const e = wrong >= 0 ? wrong : solution.findIndex((on, k) => on && state[k] !== 1);
      if (e < 0) return;
      state[e] = solution[e] ? 1 : 2;
      ctx.sfx('pop');
      render();
      if (solved()) ctx.win();
    });
    render();
  },
};

export default game;

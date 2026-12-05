import { svg } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export type Pt = { x: number; y: number };
export type Edge = [number, number];

const orient = (a: Pt, b: Pt, c: Pt) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** Whether two edges cross (edges sharing a point do not count). */
export function crosses(p: Pt[], [a, b]: Edge, [c, d]: Edge): boolean {
  if (a === c || a === d || b === c || b === d) return false;
  const o1 = orient(p[a], p[b], p[c]), o2 = orient(p[a], p[b], p[d]);
  const o3 = orient(p[c], p[d], p[a]), o4 = orient(p[c], p[d], p[b]);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** Edges that cross some other edge. */
export function crossing(p: Pt[], edges: Edge[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    if (crosses(p, edges[i], edges[j])) { out.add(i); out.add(j); }
  }
  return out;
}

/** A graph drawn without crossings (so it can be untangled), then scrambled around a circle. */
export function makeTangle(rng: Rng, n: number, density: number): { edges: Edge[]; solved: Pt[]; start: Pt[] } {
  for (;;) {
    const solved: Pt[] = [];
    while (solved.length < n) {
      const q = { x: 0.08 + rng.next() * 0.84, y: 0.08 + rng.next() * 0.84 };
      if (solved.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > 0.12)) solved.push(q);
    }
    // Shortest possible edges first, skipping any that would cross: a planar graph.
    const pairs: Edge[] = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([a, b]);
    pairs.sort((e, f) => Math.hypot(solved[e[0]].x - solved[e[1]].x, solved[e[0]].y - solved[e[1]].y) - Math.hypot(solved[f[0]].x - solved[f[1]].x, solved[f[0]].y - solved[f[1]].y));
    const edges: Edge[] = [];
    const want = Math.round(n * density);
    for (const e of pairs) {
      if (edges.length >= want) break;
      if (!edges.some((f) => crosses(solved, e, f))) edges.push(e);
    }
    // Every point needs at least two lines, or it is too easy to place.
    const deg = new Array(n).fill(0);
    edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });
    if (deg.some((v) => v < 2)) continue;
    const order = rng.shuffle([...Array(n).keys()]);
    const start = solved.map(() => ({ x: 0, y: 0 }));
    order.forEach((v, k) => {
      const a = (k / n) * Math.PI * 2;
      start[v] = { x: 0.5 + Math.cos(a) * 0.4, y: 0.5 + Math.sin(a) * 0.4 };
    });
    if (crossing(start, edges).size < Math.min(edges.length, n)) continue;
    return { edges, solved, start };
  }
}

const game: GameDef = {
  id: 'untangle',
  icon: '🕸️',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Untangle', desc: 'Drag the dots until no lines cross', help: 'Drag the dots around. Lines that cross another line are red.\nMove the dots until no two lines cross anywhere. There is always a way.', status: 'Crossing lines: {n}' },
    es: { name: 'Desenreda', desc: 'Arrastra los puntos hasta que ninguna línea se cruce', help: 'Arrastra los puntos. Las líneas que se cruzan con otra se ven en rojo.\nMueve los puntos hasta que ningún par de líneas se cruce. Siempre hay una forma.', status: 'Líneas cruzadas: {n}' },
    fr: { name: 'Démêle', desc: 'Déplacez les points jusqu’à ce qu’aucune ligne ne se croise', help: 'Faites glisser les points. Les lignes qui en croisent une autre sont rouges.\nDéplacez les points jusqu’à ce qu’aucune paire de lignes ne se croise. C’est toujours possible.', status: 'Lignes croisées : {n}' },
    pt: { name: 'Desembarace', desc: 'Arraste os pontos até nenhuma linha se cruzar', help: 'Arraste os pontos. As linhas que cruzam outra ficam vermelhas.\nMova os pontos até que nenhum par de linhas se cruze. Sempre há um jeito.', status: 'Linhas cruzadas: {n}' },
  },
  start(ctx) {
    const n = ctx.scale(6, 22);
    const { edges, start, solved } = makeTangle(ctx.rng, n, 1.5 + ctx.difficulty.d * 0.6);
    let pts = start.map((p) => ({ ...p }));
    const saved = ctx.saved<Pt[]>();
    if (saved?.length === pts.length) pts = saved;
    let moved = false;
    ctx.autosave(() => (moved ? pts : undefined));
    let done = false;

    const S = 100;
    const root = svg('svg', { viewBox: `0 0 ${S} ${S}`, class: 'svg-board ut-board' });
    root.style.cssText = 'width:min(100%,560px);max-height:100%;aspect-ratio:1;touch-action:none';
    const lines = edges.map(() => svg('line', { 'stroke-width': 0.9, 'stroke-linecap': 'round' }));
    const dots = pts.map(() => svg('circle', { r: n > 14 ? 2.6 : 3.2, class: 'ut-dot' }));
    lines.forEach((l) => root.append(l));
    dots.forEach((d) => root.append(d));
    ctx.root.append(root);

    const render = () => {
      const bad = crossing(pts, edges);
      edges.forEach(([a, b], k) => {
        const l = lines[k];
        l.setAttribute('x1', String(pts[a].x * S)); l.setAttribute('y1', String(pts[a].y * S));
        l.setAttribute('x2', String(pts[b].x * S)); l.setAttribute('y2', String(pts[b].y * S));
        l.setAttribute('stroke', bad.has(k) ? '#ff5c6c' : done ? '#3ddc84' : 'var(--text)');
      });
      dots.forEach((d, i) => { d.setAttribute('cx', String(pts[i].x * S)); d.setAttribute('cy', String(pts[i].y * S)); });
      ctx.setInfo(ctx.t('status', { n: bad.size }));
      return bad.size;
    };

    const toLocal = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      return { x: Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width)), y: Math.max(0.02, Math.min(0.98, (e.clientY - r.top) / r.height)) };
    };
    let drag = -1;
    ctx.listen(root, 'pointerdown', (e: PointerEvent) => {
      if (done) return;
      const p = toLocal(e);
      let best = -1, bd = 0.07;
      pts.forEach((q, i) => { const dd = Math.hypot(q.x - p.x, q.y - p.y); if (dd < bd) { bd = dd; best = i; } });
      if (best < 0) return;
      drag = best;
      root.setPointerCapture(e.pointerId);
      dots[drag].classList.add('on');
    });
    ctx.listen(root, 'pointermove', (e: PointerEvent) => {
      if (drag < 0) return;
      pts[drag] = toLocal(e);
      moved = true;
      render();
    });
    const up = () => {
      if (drag < 0) return;
      dots[drag].classList.remove('on');
      drag = -1;
      ctx.sfx('tap');
      if (render() === 0 && !done) {
        done = true;
        render();
        ctx.timeout(400, () => ctx.win());
      }
    };
    ctx.listen(root, 'pointerup', up);
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (done) return;
      // Put the dot with the most crossing lines where it sits in a layout without crossings.
      const bad = crossing(pts, edges);
      const score = (i: number) => edges.filter(([a, b], k) => bad.has(k) && (a === i || b === i)).length;
      const away = pts.map((_, i) => i).filter((i) => Math.hypot(pts[i].x - solved[i].x, pts[i].y - solved[i].y) > 0.01);
      if (!away.length) return;
      const i = away.sort((a, b) => score(b) - score(a))[0];
      pts[i] = { ...solved[i] };
      moved = true;
      ctx.sfx('pop');
      if (render() === 0) { done = true; render(); ctx.timeout(400, () => ctx.win()); }
    });
    ctx.listen(root, 'pointercancel', up);
    render();
  },
};

export default game;

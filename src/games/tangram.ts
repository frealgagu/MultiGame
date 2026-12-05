import { svg, svgPoint } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

interface V { x: number; y: number }
interface St { x: number; y: number; r: number; f: boolean }

// The seven classic pieces cut from a 4x4 square.
const BASE: V[][] = [
  [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }],
  [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 4 }],
  [{ x: 4, y: 2 }, { x: 4, y: 4 }, { x: 2, y: 4 }],
  [{ x: 3, y: 1 }, { x: 4, y: 0 }, { x: 4, y: 2 }],
  [{ x: 1, y: 3 }, { x: 2, y: 2 }, { x: 3, y: 3 }],
  [{ x: 2, y: 2 }, { x: 3, y: 1 }, { x: 4, y: 2 }, { x: 3, y: 3 }],
  [{ x: 0, y: 4 }, { x: 1, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 4 }],
];
const PIECE_COLORS = ['#ff5c6c', '#48b5ff', '#3ddc97', '#ffc857', '#b06cff', '#ff9f43', '#2ec4b6'];
const LOCAL: V[][] = BASE.map((poly) => {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
});

const EPS = 1e-6;
const world = (i: number, s: St): V[] => {
  const a = (s.r * Math.PI) / 4, c = Math.cos(a), sn = Math.sin(a);
  return LOCAL[i].map((v) => {
    const x = s.f ? -v.x : v.x;
    return { x: x * c - v.y * sn + s.x, y: x * sn + v.y * c + s.y };
  });
};
const cross = (a: V, b: V, p: V) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const orient = (poly: V[]) => Math.sign(poly.reduce((s, p, i) => s + cross({ x: 0, y: 0 }, p, poly[(i + 1) % poly.length]), 0));

/** Separating-axis test for convex polygons; touching edges do not count as overlap. */
function overlap(a: V[], b: V[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q.y - p.y, ny = p.x - q.x;
      const proj = (pts: V[]) => pts.map((v) => v.x * nx + v.y * ny);
      const pa = proj(a), pb = proj(b);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-3 || Math.max(...pb) <= Math.min(...pa) + 1e-3) return false;
    }
  }
  return true;
}

/** Total length of collinear, overlapping edges between two polygons. */
function sharedEdge(a: V[], b: V[]): number {
  let total = 0;
  for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const dx = (q.x - p.x) / len, dy = (q.y - p.y) / len;
    for (let j = 0; j < b.length; j++) {
      const r = b[j], s = b[(j + 1) % b.length];
      if (Math.abs(cross(p, q, r)) > 1e-3 * len || Math.abs(cross(p, q, s)) > 1e-3 * len) continue;
      const t1 = (r.x - p.x) * dx + (r.y - p.y) * dy, t2 = (s.x - p.x) * dx + (s.y - p.y) * dy;
      total += Math.max(0, Math.min(len, Math.max(t1, t2)) - Math.max(0, Math.min(t1, t2)));
    }
  }
  return total;
}

function generate(rng: Rng, onlyRight: boolean, maxW: number, maxH: number): St[] {
  for (let attempt = 0; attempt < 80; attempt++) {
    const order = rng.shuffle([0, 1, 2, 3, 4, 5, 6]);
    const states: St[] = [];
    const polys: V[][] = [];
    const first = order[0];
    states[first] = { x: 0, y: 0, r: onlyRight ? rng.int(0, 3) * 2 : rng.int(0, 7), f: false };
    polys.push(world(first, states[first]));
    let ok = true;
    for (const i of order.slice(1)) {
      const verts = polys.flat();
      const cands: { st: St; score: number }[] = [];
      for (let r = 0; r < 8; r += onlyRight ? 2 : 1) {
        for (const f of i === 6 ? [false, true] : [false]) {
          const local = world(i, { x: 0, y: 0, r, f });
          for (const a of local) for (const b of verts) {
            const st = { x: b.x - a.x, y: b.y - a.y, r, f };
            const poly = world(i, st);
            const all = [...verts, ...poly];
            const w = Math.max(...all.map((v) => v.x)) - Math.min(...all.map((v) => v.x));
            const hh = Math.max(...all.map((v) => v.y)) - Math.min(...all.map((v) => v.y));
            if (w > maxW || hh > maxH) continue;
            if (polys.some((p) => overlap(p, poly))) continue;
            const shared = polys.reduce((s, p) => s + sharedEdge(poly, p), 0);
            if (shared < 0.9) continue;
            cands.push({ st, score: shared + rng.next() * 2 });
          }
        }
      }
      if (!cands.length) { ok = false; break; }
      cands.sort((a, b) => b.score - a.score);
      const pick = cands[rng.int(0, Math.min(cands.length - 1, 5))];
      states[i] = pick.st;
      polys.push(world(i, pick.st));
    }
    if (ok) return states;
  }
  // Fallback: the original square.
  return LOCAL.map((_, i) => {
    const cx = BASE[i].reduce((s, p) => s + p.x, 0) / BASE[i].length;
    const cy = BASE[i].reduce((s, p) => s + p.y, 0) / BASE[i].length;
    return { x: cx, y: cy, r: 0, f: false };
  });
}

const insideConvex = (poly: V[], p: V, o: number) => poly.every((a, i) => cross(a, poly[(i + 1) % poly.length], p) * o > 0.01);

const game: GameDef = {
  id: 'tangram',
  icon: '📐',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Tangram', desc: 'Fill the silhouette with the seven pieces', help: 'Drag the seven pieces into the gray silhouette so they cover it exactly, without overlapping.\nTap a piece to rotate it 45°. Use Flip to mirror the last piece you touched. Pieces snap into place when they are close.', flip: '↔ Flip' },
    es: { name: 'Tangram', desc: 'Llena la silueta con las siete piezas', help: 'Arrastra las siete piezas a la silueta gris para cubrirla exactamente, sin que se solapen.\nToca una pieza para girarla 45°. Usa Voltear para reflejar la última pieza que tocaste. Las piezas encajan solas cuando están cerca.', flip: '↔ Voltear' },
    fr: { name: 'Tangram', desc: 'Remplissez la silhouette avec les sept pièces', help: "Faites glisser les sept pièces dans la silhouette grise pour la couvrir exactement, sans chevauchement.\nTouchez une pièce pour la tourner de 45°. Utilisez Retourner pour inverser la dernière pièce touchée. Les pièces s'aimantent quand elles sont proches.", flip: '↔ Retourner' },
    pt: { name: 'Tangram', desc: 'Preencha a silhueta com as sete peças', help: 'Arraste as sete peças para a silhueta cinza até cobri-la exatamente, sem sobrepor.\nToque em uma peça para girá-la 45°. Use Virar para espelhar a última peça tocada. As peças se encaixam sozinhas quando estão perto.', flip: '↔ Virar' },
  },
  start(ctx) {
    const VW = 12, TOP = 8.2, VH = 20.5;
    const { d } = ctx.difficulty;
    const onlyRight = d < 0.3;
    const fixed = d < 0.12;
    const sol = generate(ctx.rng, onlyRight, 9, 7);
    const solPolys = sol.map((s, i) => world(i, s));
    const all = solPolys.flat();
    const minX = Math.min(...all.map((v) => v.x)), maxX = Math.max(...all.map((v) => v.x));
    const minY = Math.min(...all.map((v) => v.y)), maxY = Math.max(...all.map((v) => v.y));
    const ox = (VW - (maxX - minX)) / 2 - minX, oy = (TOP - (maxY - minY)) / 2 - minY;
    const target = solPolys.map((p) => p.map((v) => ({ x: v.x + ox, y: v.y + oy })));
    const targetVerts = target.flat();

    const slots: V[] = [{ x: 3, y: 10.8 }, { x: 9, y: 10.8 }, { x: 2.4, y: 14.8 }, { x: 2.6, y: 18.3 }, { x: 9.2, y: 18.3 }, { x: 6, y: 15 }, { x: 9.4, y: 14.8 }];
    const states: St[] = sol.map((s, i) => ({
      x: slots[i].x, y: slots[i].y,
      r: fixed ? s.r : ctx.rng.int(0, 7),
      f: fixed ? s.f : false,
    }));
    const saved = ctx.saved<St[]>();
    if (saved?.length === states.length) saved.forEach((s, i) => Object.assign(states[i], s));
    ctx.autosave(() => states);

    const root = svg('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'svg-board' });
    root.style.cssText = `width:min(100%,520px);max-height:100%;aspect-ratio:${VW}/${VH}`;
    const shadow = svg('g');
    target.forEach((p) => shadow.append(svg('polygon', { points: p.map((v) => `${v.x},${v.y}`).join(' '), fill: 'var(--panel2)', stroke: 'var(--panel2)', 'stroke-width': 0.06, 'stroke-linejoin': 'round' })));
    root.append(svg('rect', { x: 0.2, y: TOP + 0.1, width: VW - 0.4, height: VH - TOP - 0.3, rx: 0.4, fill: 'var(--panel)', opacity: 0.5 }), shadow);
    const pieceG = svg('g');
    root.append(pieceG);
    const els = states.map((_, i) => {
      const el = svg('polygon', { fill: PIECE_COLORS[i], stroke: 'rgba(0,0,0,.35)', 'stroke-width': 0.04, 'stroke-linejoin': 'round' });
      el.style.cursor = 'grab';
      el.addEventListener('pointerdown', (ev) => startDrag(i, ev));
      pieceG.append(el);
      return el;
    });
    ctx.root.append(root);
    let last = 6;

    const draw = (i: number) => els[i].setAttribute('points', world(i, states[i]).map((v) => `${v.x},${v.y}`).join(' '));
    states.forEach((_, i) => draw(i));

    // Precompute sample points of the silhouette area for the win check.
    const samples: { p: V; inT: boolean }[] = [];
    const orients = target.map(orient);
    for (let x = minX + ox - 0.5; x <= maxX + ox + 0.5; x += 0.125) for (let y = minY + oy - 0.5; y <= maxY + oy + 0.5; y += 0.125) {
      const p = { x, y };
      samples.push({ p, inT: target.some((poly, k) => insideConvex(poly, p, orients[k])) });
    }
    const totalT = samples.filter((s) => s.inT).length;

    function check() {
      const polys = states.map((s, i) => world(i, s));
      const os = polys.map(orient);
      let wrong = 0;
      for (const s of samples) {
        const inP = polys.some((poly, k) => insideConvex(poly, s.p, os[k]));
        if (inP !== s.inT) wrong++;
      }
      // Pieces must also be inside the silhouette area (not left in the tray).
      const allPlaced = polys.every((p) => p.every((v) => v.y < TOP + 0.3));
      if (allPlaced && wrong / totalT < 0.025) ctx.win();
    }

    function snap(i: number) {
      const verts = world(i, states[i]);
      let best: V | null = null, bd = 0.5;
      for (const v of verts) for (const t of targetVerts) {
        const d = Math.hypot(v.x - t.x, v.y - t.y);
        if (d < bd + EPS) { bd = d; best = { x: t.x - v.x, y: t.y - v.y }; }
      }
      if (best) { states[i].x += best.x; states[i].y += best.y; }
    }

    function startDrag(i: number, ev: PointerEvent) {
      last = i;
      const el = els[i];
      pieceG.append(el); // bring to front
      el.setPointerCapture(ev.pointerId);
      const start = svgPoint(root, ev);
      const s0 = { ...states[i] };
      let moved = false;
      const t0 = performance.now();
      const move = (e: PointerEvent) => {
        const p = svgPoint(root, e);
        if (Math.hypot(p.x - start.x, p.y - start.y) > 0.15) moved = true;
        states[i].x = Math.max(0, Math.min(VW, s0.x + p.x - start.x));
        states[i].y = Math.max(0, Math.min(VH, s0.y + p.y - start.y));
        draw(i);
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        if (!moved && performance.now() - t0 < 500) {
          states[i].r = (states[i].r + 1) % 8;
          ctx.sfx('tap');
        } else ctx.sfx('move');
        snap(i);
        draw(i);
        check();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    }

    ctx.addTool(ctx.t('flip'), () => {
      states[last].f = !states[last].f;
      snap(last);
      draw(last);
      check();
    });
  },
};

export default game;

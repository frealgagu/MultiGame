import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
const CX = W / 2, CY = 330;
export type Pt = { x: number; y: number };

export const area = (poly: Pt[]) => {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p.x * q.y - q.x * p.y; }
  return Math.abs(a) / 2;
};

/** The part of a polygon on the left of the line a→b (works for concave shapes too: only its area is used). */
export function clip(poly: Pt[], a: Pt, b: Pt): Pt[] {
  const side = (p: Pt) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp >= 0) !== (sq >= 0)) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

/** Percentage of the shape on each side of the cut. */
export function split(poly: Pt[], a: Pt, b: Pt): [number, number] {
  const total = area(poly);
  const left = clip(poly, a, b).length >= 3 ? area(clip(poly, a, b)) : 0;
  const pct = (left / total) * 100;
  return [pct, 100 - pct];
}

export interface Cut { shape: Pt[]; target: number; color: string }
const COLORS = ['#f5c542', '#3d8bfd', '#e8505b', '#2fbf71', '#a06cd5', '#f08a3c'];

export function makeCuts(rng: Rng, d: number): Cut[] {
  return Array.from({ length: 3 }, () => {
    const n = rng.int(5, 6 + Math.round(d * 8));
    const wobble = 0.12 + d * 0.4;
    const turn = rng.next() * Math.PI * 2;
    const shape = Array.from({ length: n }, (_, k) => {
      const a = turn + (k / n) * Math.PI * 2 + (rng.next() - 0.5) * (Math.PI / n);
      const r = 140 * (1 - wobble + rng.next() * wobble);
      return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r * 0.95 };
    });
    const target = d < 0.3 ? rng.pick([50, 50, 25, 40]) : rng.int(2, 10) * 5;
    return { shape, target, color: rng.pick(COLORS) };
  });
}

/** How close a cut must be, in percentage points. */
export const tolerance = (d: number) => Math.round((6 - d * 4.5) * 10) / 10;

const game: GameDef = {
  id: 'exact-cut',
  icon: '✂️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Exact Cut', desc: 'Cut the shape with one line to get exactly the share asked for', help: 'Drag your finger across the shape to cut it with a straight line.\nOne of the two pieces must be the size asked for, for example 30% of the shape. Cut three shapes close enough to finish the level: on harder levels you have less room for error.', ask: 'Cut off {p}% (± {t}%)', status: 'Cut {a}/{b}', missed: 'You cut {p}%, you needed {q}%' },
    es: { name: 'Corte exacto', desc: 'Corta la figura con una línea para conseguir justo la parte pedida', help: 'Arrastra el dedo a través de la figura para cortarla con una línea recta.\nUno de los dos trozos tiene que ser del tamaño pedido, por ejemplo el 30 % de la figura. Corta tres figuras lo bastante cerca para superar el nivel: en los niveles difíciles el margen de error es menor.', ask: 'Corta el {p} % (± {t} %)', status: 'Corte {a}/{b}', missed: 'Cortaste el {p} %, se pedía el {q} %' },
    fr: { name: 'Coupe exacte', desc: 'Coupez la forme d’un trait pour obtenir exactement la part demandée', help: 'Faites glisser le doigt à travers la forme pour la couper d’une ligne droite.\nL’un des deux morceaux doit avoir la taille demandée, par exemple 30 % de la forme. Coupez trois formes assez précisément pour réussir le niveau : aux niveaux difficiles, la marge d’erreur est plus petite.', ask: 'Coupez {p} % (± {t} %)', status: 'Coupe {a}/{b}', missed: 'Vous avez coupé {p} %, il fallait {q} %' },
    pt: { name: 'Corte exato', desc: 'Corte a figura com uma linha para obter exatamente a parte pedida', help: 'Arraste o dedo através da figura para cortá-la com uma linha reta.\nUm dos dois pedaços tem que ter o tamanho pedido, por exemplo 30% da figura. Corte três figuras com precisão suficiente para passar de nível: nos níveis difíceis a margem de erro é menor.', ask: 'Corte {p}% (± {t}%)', status: 'Corte {a}/{b}', missed: 'Você cortou {p}%, eram {q}%' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const cuts = makeCuts(ctx.rng, d);
    const tol = tolerance(d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    let round = 0, over = false;
    let drag: { a: Pt; b: Pt } | null = null;
    let result: { a: Pt; b: Pt; pct: [number, number]; ok: boolean; t: number } | null = null;

    const toLocal = (e: PointerEvent): Pt => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { if (!result && !over) { const p = toLocal(e); drag = { a: p, b: p }; } });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (drag) drag.b = toLocal(e); });
    ctx.listen(window, 'pointerup', () => {
      if (!drag) return;
      const { a, b } = drag;
      drag = null;
      if (Math.hypot(b.x - a.x, b.y - a.y) < 30) return;
      const pct = split(cuts[round].shape, a, b);
      if (Math.min(...pct) < 0.5) return;
      const target = cuts[round].target;
      const ok = pct.some((p) => Math.abs(p - target) <= tol);
      result = { a, b, pct, ok, t: 0 };
      ctx.sfx(ok ? 'good' : 'bad');
      if (!ok) ctx.vibrate(100);
    });

    ctx.loop((dt) => {
      const cut = cuts[Math.min(round, cuts.length - 1)];
      if (result) {
        result.t += dt;
        if (result.t > 1.4 && !over) {
          if (!result.ok) {
            over = true;
            const near = result.pct.reduce((m, p) => (Math.abs(p - cut.target) < Math.abs(m - cut.target) ? p : m));
            ctx.gameOver({ text: ctx.t('missed', { p: near.toFixed(1), q: cut.target }) });
          } else if (round + 1 >= cuts.length) { over = true; ctx.win(); }
          else { round++; result = null; }
        }
      }
      g.fillStyle = '#1e2236';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffffff';
      g.font = 'bold 26px sans-serif';
      g.textAlign = 'center';
      g.fillText(ctx.t('ask', { p: cut.target, t: tol }), W / 2, 60);
      const fill = (poly: Pt[], dx: number, dy: number) => {
        if (poly.length < 3) return;
        g.beginPath();
        poly.forEach((p, i) => (i ? g.lineTo(p.x + dx, p.y + dy) : g.moveTo(p.x + dx, p.y + dy)));
        g.closePath();
        g.fillStyle = cut.color; g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.stroke();
      };
      if (result) {
        // The two pieces move apart, each showing its share.
        const { a, b, pct } = result;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        const k = Math.min(1, result.t * 3) * 18;
        const left = clip(cut.shape, a, b), right = clip(cut.shape, b, a);
        fill(left, nx * k, ny * k);
        fill(right, -nx * k, -ny * k);
        const mid = (poly: Pt[]) => poly.reduce((m, p) => ({ x: m.x + p.x / poly.length, y: m.y + p.y / poly.length }), { x: 0, y: 0 });
        g.font = 'bold 24px sans-serif';
        for (const [poly, p, s] of [[left, pct[0], 1], [right, pct[1], -1]] as const) {
          if (poly.length < 3) continue;
          const m = mid(poly);
          const hit = Math.abs(p - cut.target) <= tol;
          g.fillStyle = '#000000aa';
          g.fillText(p.toFixed(1) + '%', m.x + nx * k * s + 1, m.y + ny * k * s + 9);
          g.fillStyle = hit ? '#3ddc84' : '#ffffff';
          g.fillText(p.toFixed(1) + '%', m.x + nx * k * s, m.y + ny * k * s + 8);
        }
        g.fillStyle = result.ok ? '#3ddc84' : '#ff5c6c';
        g.font = 'bold 40px sans-serif';
        g.fillText(result.ok ? '✔' : '✘', W / 2, H - 50);
      } else {
        fill(cut.shape, 0, 0);
        if (drag) {
          g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.setLineDash([8, 6]);
          const { a, b } = drag;
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
          g.beginPath(); g.moveTo(a.x - ux * 600, a.y - uy * 600); g.lineTo(a.x + ux * 600, a.y + uy * 600); g.stroke();
          g.setLineDash([]);
        }
      }
      ctx.setInfo(ctx.t('status', { a: round + 1, b: cuts.length }));
    });
  },
};

export default game;

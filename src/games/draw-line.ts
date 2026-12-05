import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export const W = 400, H = 640;
export const BALL_R = 18, LINE_R = 3;
const GRAVITY = 1000;
export const STEP = 1 / 120;
const MAX_TIME = 7;

export type Pt = { x: number; y: number };
export interface Rect { x: number; y: number; w: number; h: number }
export interface DrawLevel { a: Pt; b: Pt; blocks: Rect[]; solution: Pt[][]; ink: number }

const len = (line: Pt[]) => line.reduce((s, p, i) => (i ? s + Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0), 0);
export const inkOf = (lines: Pt[][]) => lines.reduce((s, l) => s + len(l), 0);

function closestOnSeg(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return { x: a.x + dx * t, y: a.y + dy * t };
}

interface Body { p: Pt; v: Pt }

/** Pushes a ball out of a contact point at distance R, keeping a little bounce and sliding. */
function push(b: Body, q: Pt, R: number) {
  let nx = b.p.x - q.x, ny = b.p.y - q.y;
  let d = Math.hypot(nx, ny);
  if (d >= R) return;
  if (d < 1e-6) { nx = 0; ny = -1; d = 0; } else { nx /= d; ny /= d; }
  b.p.x += nx * (R - d);
  b.p.y += ny * (R - d);
  const vn = b.v.x * nx + b.v.y * ny;
  if (vn < 0) { b.v.x -= 1.15 * vn * nx; b.v.y -= 1.15 * vn * ny; }
  b.v.x *= 0.999; b.v.y *= 0.999;
}

/** The falling balls against drawn lines and fixed blocks. */
export class DrawWorld {
  balls: Body[];
  t = 0;
  constructor(public level: DrawLevel, public lines: Pt[][]) {
    this.balls = [level.a, level.b].map((p) => ({ p: { ...p }, v: { x: 0, y: 0 } }));
  }
  touching() { const [a, b] = this.balls; return Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) <= BALL_R * 2 + 1; }
  lost() { return this.t > MAX_TIME || this.balls.some((b) => b.p.y > H + 60 || b.p.x < -60 || b.p.x > W + 60); }
  step() {
    this.t += STEP;
    for (const b of this.balls) {
      b.v.y += GRAVITY * STEP;
      b.p.x += b.v.x * STEP;
      b.p.y += b.v.y * STEP;
      for (let it = 0; it < 2; it++) {
        for (const line of this.lines) for (let k = 1; k < line.length; k++) push(b, closestOnSeg(b.p, line[k - 1], line[k]), BALL_R + LINE_R);
        for (const r of this.level.blocks) push(b, { x: Math.max(r.x, Math.min(r.x + r.w, b.p.x)), y: Math.max(r.y, Math.min(r.y + r.h, b.p.y)) }, BALL_R);
      }
    }
  }
  /** Runs to the end: true if the balls meet. */
  run(): boolean {
    while (!this.touching()) { if (this.lost()) return false; this.step(); }
    return true;
  }
}

const segHitsRect = (a: Pt, b: Pt, r: Rect, pad: number) => {
  for (let k = 0; k <= 20; k++) {
    const x = a.x + ((b.x - a.x) * k) / 20, y = a.y + ((b.y - a.y) * k) / 20;
    if (x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad) return true;
  }
  return false;
};

export function makeDrawLevel(rng: Rng, d: number): DrawLevel {
  for (;;) {
    const gap = rng.int(110, 150 + Math.round(d * 110));
    const xa = rng.int(45, W - 45 - gap);
    const a = { x: xa, y: rng.int(110, 220) };
    const b = { x: xa + gap, y: rng.int(110, 220) };
    if (rng.chance(0.5)) { const t = a.x; a.x = W - b.x; b.x = W - t; }
    const blocks: Rect[] = [];
    // A pillar between the balls, a shelf, or loose blocks, more of them on harder levels.
    if (d > 0.2 && rng.chance(0.4 + d * 0.4)) {
      const w = rng.int(18, 34), top = Math.max(a.y, b.y) + rng.int(90, 200);
      blocks.push({ x: (a.x + b.x) / 2 - w / 2, y: top, w, h: H - top });
    }
    for (let k = 0; k < Math.round(d * 3 * rng.next()); k++) {
      const w = rng.int(40, 110), h = rng.int(14, 24);
      const r = { x: rng.int(10, W - 10 - w), y: rng.int(260, 560), w, h };
      if (blocks.every((o) => r.x > o.x + o.w + 30 || o.x > r.x + r.w + 30 || r.y > o.y + o.h + 30 || o.y > r.y + r.h + 30)) blocks.push(r);
    }
    // Look for the shortest V under the balls that brings them together.
    const left = a.x < b.x ? a : b, right = a.x < b.x ? b : a;
    let best: Pt[][] | null = null, bestLen = Infinity;
    for (let by = Math.max(a.y, b.y) + 50; by <= 600; by += 30) {
      for (let bx = left.x + 10; bx <= right.x - 10; bx += 18) {
        for (const lift of [26, 60]) {
          const v = [{ x: left.x - 34, y: left.y + lift }, { x: bx, y: by }, { x: right.x + 34, y: right.y + lift }];
          if (v.some((p) => p.x < 4 || p.x > W - 4)) continue;
          if (blocks.some((r) => segHitsRect(v[0], v[1], r, 6) || segHitsRect(v[1], v[2], r, 6))) continue;
          const l = len(v);
          if (l >= bestLen) continue;
          if (new DrawWorld({ a, b, blocks, solution: [], ink: 0 }, [v]).run()) { best = [v]; bestLen = l; }
        }
      }
    }
    if (!best) continue;
    // Without any line the balls must not meet by themselves.
    if (new DrawWorld({ a, b, blocks, solution: [], ink: 0 }, []).run()) continue;
    return { a, b, blocks, solution: best, ink: Math.round(bestLen * (1.6 - d * 0.4)) };
  }
}

const game: GameDef = {
  id: 'draw-line',
  icon: '✏️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Draw the Line', desc: 'Draw lines so the two balls roll together', help: 'Draw lines with your finger, then tap ▶ to let the balls fall. They roll along your lines and bounce off the blocks.\nThe two balls have to touch. Your ink is limited: the bar at the top shows how much is left. If they miss, draw some more or start over with ↺.', status: 'Ink: {n}%', drop: '▶ Drop', clear: '↺ Clear', missed: 'Missed! Try again' },
    es: { name: 'Une las bolas', desc: 'Dibuja líneas para que las dos bolas rueden hasta juntarse', help: 'Dibuja líneas con el dedo y toca ▶ para soltar las bolas. Ruedan por tus líneas y rebotan en los bloques.\nLas dos bolas tienen que tocarse. La tinta es limitada: la barra de arriba muestra cuánta queda. Si no se juntan, dibuja más o empieza de nuevo con ↺.', status: 'Tinta: {n}%', drop: '▶ Soltar', clear: '↺ Borrar', missed: '¡Fallaste! Inténtalo otra vez' },
    fr: { name: 'Trace la ligne', desc: 'Tracez des lignes pour que les deux balles se rejoignent', help: 'Tracez des lignes avec le doigt, puis touchez ▶ pour lâcher les balles. Elles roulent sur vos lignes et rebondissent sur les blocs.\nLes deux balles doivent se toucher. L’encre est limitée : la barre en haut indique ce qu’il reste. Si elles se manquent, tracez encore ou recommencez avec ↺.', status: 'Encre : {n} %', drop: '▶ Lâcher', clear: '↺ Effacer', missed: 'Raté ! Réessayez' },
    pt: { name: 'Desenhe a linha', desc: 'Desenhe linhas para as duas bolas rolarem até se juntar', help: 'Desenhe linhas com o dedo e toque em ▶ para soltar as bolas. Elas rolam pelas suas linhas e quicam nos blocos.\nAs duas bolas precisam se tocar. A tinta é limitada: a barra no topo mostra quanto resta. Se não se encontrarem, desenhe mais ou recomece com ↺.', status: 'Tinta: {n}%', drop: '▶ Soltar', clear: '↺ Apagar', missed: 'Errou! Tente de novo' },
  },
  start(ctx) {
    const level = makeDrawLevel(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    canvas.style.touchAction = 'none';
    const ink = getComputedStyle(ctx.root).getPropertyValue('--text').trim() || '#e8e6f0';
    let lines: Pt[][] = [];
    let world: DrawWorld | null = null;
    let over = false, acc = 0, now = 0, ghostAt = -10, missAt = -10;
    const inkLeft = () => Math.max(0, level.ink - inkOf(lines));

    let cur: Pt[] | null = null;
    const nearBall = (p: Pt) => [level.a, level.b].some((b) => Math.hypot(b.x - p.x, b.y - p.y) < BALL_R + LINE_R + 3);
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (over || world) return;
      const p = canvasPoint(canvas, W, H, e);
      if (nearBall(p) || inkLeft() <= 0) return;
      cur = [p];
      lines.push(cur);
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => {
      if (!cur) return;
      const p = canvasPoint(canvas, W, H, e);
      const last = cur[cur.length - 1];
      const step = Math.hypot(p.x - last.x, p.y - last.y);
      if (step < 5) return;
      if (nearBall(p)) { cur = null; return; }
      const left = inkLeft();
      if (left <= 0) { cur = null; return; }
      // The last bit of ink only goes part of the way.
      const k = Math.min(1, left / step);
      cur.push({ x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k });
      info();
    });
    const up = () => { if (cur && cur.length < 2) lines.pop(); cur = null; info(); };
    ctx.listen(window, 'pointerup', up);
    ctx.listen(canvas, 'pointercancel', up);

    const dropBtn = ctx.addTool(ctx.t('drop'), () => {
      if (over || world || !lines.length) return;
      cur = null;
      world = new DrawWorld(level, lines);
      acc = 0;
      ctx.sfx('tap');
    });
    ctx.addTool(ctx.t('clear'), () => { if (over || world) return; lines = []; cur = null; info(); });
    ctx.addTool('💡 ' + ctx.t('hint'), () => { if (!over) { ghostAt = now; ctx.sfx('pop'); } });

    function info() {
      ctx.setInfo(ctx.t('status', { n: Math.round((inkLeft() / level.ink) * 100) }));
      dropBtn.disabled = !lines.length || !!world || over;
    }

    ctx.loop((dt) => {
      now += dt;
      if (world && !over) {
        acc += Math.min(dt, 0.1);
        while (acc >= STEP && world && !over) {
          acc -= STEP;
          world.step();
          if (world.touching()) {
            over = true;
            ctx.sfx('win');
            ctx.vibrate(40);
            ctx.timeout(800, () => ctx.win());
          } else if (world.lost()) {
            ctx.sfx('bad');
            missAt = now;
            // Back to drawing: the lines stay, the balls go back up.
            world = null;
            info();
          }
        }
      }
      draw();
    });

    function drawBall(p: Pt, color: string, other: Pt) {
      g.beginPath(); g.arc(p.x, p.y, BALL_R, 0, Math.PI * 2);
      g.fillStyle = color; g.fill();
      // Eyes look at the other ball.
      const a = Math.atan2(other.y - p.y, other.x - p.x);
      for (const s of [-1, 1]) {
        const ex = p.x + s * 6, ey = p.y - 3;
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 4.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1a1d29'; g.beginPath(); g.arc(ex + Math.cos(a) * 1.8, ey + Math.sin(a) * 1.8, 2.2, 0, Math.PI * 2); g.fill();
      }
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      // Ink bar.
      g.fillStyle = 'rgba(127,127,127,.25)'; g.fillRect(20, 18, W - 40, 8);
      g.fillStyle = '#7c6cff'; g.fillRect(20, 18, (W - 40) * (inkLeft() / level.ink), 8);
      g.fillStyle = '#8a93a6';
      for (const r of level.blocks) { g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 4); g.fill(); }
      if (now - ghostAt < 3) {
        g.setLineDash([8, 8]); g.strokeStyle = 'rgba(61,220,132,.8)'; g.lineWidth = LINE_R * 2;
        for (const l of level.solution) { g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
        g.setLineDash([]);
      }
      g.strokeStyle = ink; g.lineWidth = LINE_R * 2; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const l of lines) { if (l.length < 2) continue; g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
      const [pa, pb] = world ? world.balls.map((b) => b.p) : [level.a, level.b];
      drawBall(pa, '#3fa9f5', pb);
      drawBall(pb, '#ff6ca8', pa);
      if (over) { g.font = '34px sans-serif'; g.textAlign = 'center'; g.fillText('❤️', (pa.x + pb.x) / 2, (pa.y + pb.y) / 2 - 36 - (now % 1) * 10); }
      if (now - missAt < 1.4) {
        g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ff5c6c';
        g.fillText(ctx.t('missed'), W / 2, 60);
      }
    }
    draw();
    info();
  },
};

export default game;

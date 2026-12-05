import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export const W = 400, H = 640;
export const BALL_R = 7, HOLE_R = 11, WALL = 12;
export const STEP = 1 / 120;
export const MAX_SPEED = 950;
const CELL = 20;

export interface Rect { x: number; y: number; w: number; h: number }
export type Pt = { x: number; y: number };
export interface Course { walls: Rect[]; sand: Rect[]; water: Rect[]; tee: Pt; hole: Pt; par: number }

const inRect = (p: Pt, r: Rect, pad = 0) => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
const border = (): Rect[] => [
  { x: 0, y: 0, w: W, h: WALL }, { x: 0, y: H - WALL, w: W, h: WALL },
  { x: 0, y: 0, w: WALL, h: H }, { x: W - WALL, y: 0, w: WALL, h: H },
];

/** Where the ball can sit without touching a wall or water. */
const clear = (c: Omit<Course, 'par'>, p: Pt) => !c.walls.some((r) => inRect(p, r, BALL_R + 1)) && !c.water.some((r) => inRect(p, r, BALL_R));

/** Whether every point of the straight line from a to b is clear, looked up on a fine grid. */
function lineClear(ok: Uint8Array, a: Pt, b: Pt): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5);
  for (let k = 1; k <= n; k++) {
    const x = (a.x + ((b.x - a.x) * k) / n) >> 2, y = (a.y + ((b.y - a.y) * k) / n) >> 2;
    if (!ok[y * (W >> 2) + x]) return false;
  }
  return true;
}

/**
 * Fewest straight shots from `from` to the hole, as the points to aim at, over a grid of spots the
 * ball can stop on. Null if the hole cannot be reached.
 */
export function shotsFrom(c: Omit<Course, 'par'>, from: Pt, reach = 420): Pt[] | null {
  const ok = new Uint8Array((W >> 2) * (H >> 2));
  for (let y = 0; y < H >> 2; y++) for (let x = 0; x < W >> 2; x++) ok[y * (W >> 2) + x] = clear(c, { x: x * 4 + 2, y: y * 4 + 2 }) ? 1 : 0;
  const spots: Pt[] = [];
  for (let y = CELL / 2; y < H; y += CELL) for (let x = CELL / 2; x < W; x += CELL) if (clear(c, { x, y })) spots.push({ x, y });
  const prev = new Map<Pt, Pt | null>([[from, null]]);
  let layer: Pt[] = [from];
  while (layer.length) {
    const next: Pt[] = [];
    for (const p of layer) {
      if (Math.hypot(p.x - c.hole.x, p.y - c.hole.y) <= reach && lineClear(ok, p, c.hole)) {
        const path = [c.hole];
        for (let q: Pt | null = p; q && q !== from; q = prev.get(q) ?? null) path.unshift(q);
        return path;
      }
      for (const s of spots) {
        if (prev.has(s) || Math.hypot(s.x - p.x, s.y - p.y) > reach || !lineClear(ok, p, s)) continue;
        prev.set(s, p);
        next.push(s);
      }
    }
    layer = next;
  }
  return null;
}

export function makeCourse(rng: Rng, d: number): Course {
  for (;;) {
    const walls = border();
    const sand: Rect[] = [], water: Rect[] = [];
    const tee = { x: rng.int(60, W - 60), y: H - 50 };
    const hole = { x: rng.int(60, W - 60), y: rng.int(55, 90) };
    // Zigzag bars from the side walls.
    const bars = rng.int(0, Math.round(d * 3));
    let side = rng.chance(0.5);
    for (let k = 0; k < bars; k++) {
      const y = 130 + ((k + 0.5) * (H - 260)) / bars + rng.int(-15, 15);
      const w = Math.round(W * (0.5 + rng.next() * 0.18));
      walls.push({ x: side ? WALL : W - WALL - w, y, w, h: 14 });
      side = !side;
    }
    for (let k = rng.int(0, 1 + Math.round(d * 2)); k > 0; k--) {
      const s = rng.int(26, 54);
      walls.push({ x: rng.int(40, W - 40 - s), y: rng.int(120, H - 140), w: s, h: s });
    }
    if (rng.chance(0.3 + d * 0.4)) { const w = rng.int(80, 140), h = rng.int(40, 80); sand.push({ x: rng.int(WALL, W - WALL - w), y: rng.int(110, H - 120), w, h }); }
    if (d > 0.25 && rng.chance(0.3 + d * 0.5)) { const w = rng.int(90, 190), h = rng.int(30, 60); water.push({ x: rng.int(WALL, W - WALL - w), y: rng.int(150, H - 160), w, h }); }
    const c = { walls, sand, water, tee, hole };
    if (!clear(c, tee) || !clear(c, hole) || [...sand].some((r) => inRect(hole, r, HOLE_R))) continue;
    const path = shotsFrom(c, tee);
    if (!path) continue;
    // Easy courses can be short, hard ones need some going around.
    if (path.length < 1 + Math.round(d * 2)) continue;
    return { ...c, par: Math.max(2, path.length + 1) };
  }
}

export interface Ball { p: Pt; v: Pt }
export type StepResult = 'roll' | 'stop' | 'sunk' | 'water';

/** One fixed step of the ball on the course. */
export function stepBall(c: Course, b: Ball): StepResult {
  const speed = Math.hypot(b.v.x, b.v.y);
  const onSand = c.sand.some((r) => inRect(b.p, r));
  const decel = (onSand ? 650 : 150) + speed * (onSand ? 3 : 0.7);
  const ns = Math.max(0, speed - decel * STEP);
  if (speed > 0) { b.v.x *= ns / speed; b.v.y *= ns / speed; }
  b.p.x += b.v.x * STEP;
  b.p.y += b.v.y * STEP;
  for (const r of c.walls) {
    const q = { x: Math.max(r.x, Math.min(r.x + r.w, b.p.x)), y: Math.max(r.y, Math.min(r.y + r.h, b.p.y)) };
    let nx = b.p.x - q.x, ny = b.p.y - q.y;
    const dd = Math.hypot(nx, ny);
    if (dd >= BALL_R) continue;
    if (dd < 1e-6) { nx = 0; ny = -1; } else { nx /= dd; ny /= dd; }
    b.p.x += nx * (BALL_R - dd);
    b.p.y += ny * (BALL_R - dd);
    const vn = b.v.x * nx + b.v.y * ny;
    if (vn < 0) { b.v.x -= 1.75 * vn * nx; b.v.y -= 1.75 * vn * ny; }
  }
  const toHole = Math.hypot(b.p.x - c.hole.x, b.p.y - c.hole.y);
  if (toHole < HOLE_R && ns < 520) return 'sunk';
  // The lip of the hole pulls slow balls in.
  if (toHole < HOLE_R + 6 && ns < 300) { b.v.x += ((c.hole.x - b.p.x) / toHole) * 900 * STEP; b.v.y += ((c.hole.y - b.p.y) / toHole) * 900 * STEP; }
  if (c.water.some((r) => inRect(b.p, r))) return 'water';
  return ns < 4 ? 'stop' : 'roll';
}

const game: GameDef = {
  id: 'mini-golf',
  icon: '⛳',
  category: 'arcade',
  mode: 'levels',
  strings: {
    en: { name: 'Mini Golf', desc: 'Sink the ball in as few shots as you can', help: 'Drag backwards from anywhere and let go to hit the ball: the further you pull, the harder the shot. The ball bounces off walls.\nSand slows the ball down and water costs a shot and puts it back. Sink the ball before you run out of shots.', status: 'Shots: {s} / {max} · Par {p}', won: 'In the hole in {s} shots (par {p})', out: 'Out of shots', splash: 'Splash! +1' },
    es: { name: 'Minigolf', desc: 'Mete la bola en el hoyo con los menos golpes posibles', help: 'Arrastra hacia atrás desde cualquier parte y suelta para golpear la bola: cuanto más tires, más fuerte. La bola rebota en las paredes.\nLa arena frena la bola y el agua cuesta un golpe y la devuelve atrás. Mete la bola antes de quedarte sin golpes.', status: 'Golpes: {s} / {max} · Par {p}', won: 'Al hoyo en {s} golpes (par {p})', out: 'Te quedaste sin golpes', splash: '¡Al agua! +1' },
    fr: { name: 'Mini-golf', desc: 'Mettez la balle dans le trou en un minimum de coups', help: 'Tirez vers l’arrière depuis n’importe où et relâchez pour frapper la balle : plus vous tirez, plus le coup est fort. La balle rebondit sur les murs.\nLe sable ralentit la balle et l’eau coûte un coup et la ramène en arrière. Rentrez la balle avant d’être à court de coups.', status: 'Coups : {s} / {max} · Par {p}', won: 'Dans le trou en {s} coups (par {p})', out: 'Plus de coups', splash: 'Plouf ! +1' },
    pt: { name: 'Minigolfe', desc: 'Acerte a bola no buraco com o mínimo de tacadas', help: 'Arraste para trás de qualquer lugar e solte para bater na bola: quanto mais puxar, mais forte. A bola quica nas paredes.\nA areia freia a bola e a água custa uma tacada e a devolve. Acerte o buraco antes de ficar sem tacadas.', status: 'Tacadas: {s} / {max} · Par {p}', won: 'No buraco em {s} tacadas (par {p})', out: 'Sem tacadas', splash: 'Na água! +1' },
  },
  start(ctx) {
    const course = makeCourse(ctx.rng, ctx.difficulty.d);
    const max = course.par + 4;
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    canvas.style.touchAction = 'none';
    const ball: Ball = { p: { ...course.tee }, v: { x: 0, y: 0 } };
    let shots = 0, moving = false, over = false, acc = 0, now = 0, sinkAt = -1, splashAt = -10;
    let lastStill = { ...course.tee };
    let aim: { from: Pt; to: Pt } | null = null;
    let hint: Pt[] | null = null, hintAt = -10;

    const info = () => ctx.setInfo(ctx.t('status', { s: shots, max, p: course.par }));
    const shotVec = () => {
      if (!aim) return { x: 0, y: 0, k: 0 };
      const dx = aim.from.x - aim.to.x, dy = aim.from.y - aim.to.y;
      const l = Math.hypot(dx, dy);
      const k = Math.min(1, l / 160);
      return l ? { x: (dx / l) * k, y: (dy / l) * k, k } : { x: 0, y: 0, k: 0 };
    };

    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (over || moving) return;
      const p = canvasPoint(canvas, W, H, e);
      aim = { from: p, to: p };
      canvas.setPointerCapture(e.pointerId);
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (aim) aim.to = canvasPoint(canvas, W, H, e); });
    const release = () => {
      if (!aim) return;
      const v = shotVec();
      aim = null;
      if (v.k < 0.06 || over || moving) return;
      ball.v = { x: v.x * MAX_SPEED, y: v.y * MAX_SPEED };
      lastStill = { ...ball.p };
      moving = true;
      shots++;
      hint = null;
      ctx.sfx('tap');
      info();
    };
    ctx.listen(canvas, 'pointerup', release);
    ctx.listen(canvas, 'pointercancel', () => { aim = null; });

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over || moving) return;
      hint = shotsFrom(course, ball.p);
      hintAt = now;
      ctx.sfx('pop');
    });

    ctx.loop((dt) => {
      now += dt;
      if (moving && !over) {
        acc += Math.min(dt, 0.1);
        while (acc >= STEP && moving) {
          acc -= STEP;
          const r = stepBall(course, ball);
          if (r === 'sunk') {
            moving = false;
            over = true;
            sinkAt = now;
            ctx.sfx('win');
            ctx.vibrate(40);
            ctx.timeout(900, () => ctx.win({ text: ctx.t('won', { s: shots, p: course.par }) }));
          } else if (r === 'water') {
            moving = false;
            shots++;
            splashAt = now;
            ball.p = { ...lastStill };
            ball.v = { x: 0, y: 0 };
            ctx.sfx('bad');
            info();
          } else if (r === 'stop') {
            moving = false;
            ball.v = { x: 0, y: 0 };
          }
          if (!moving && !over && shots >= max) {
            over = true;
            ctx.sfx('lose');
            ctx.timeout(600, () => ctx.gameOver({ text: ctx.t('out') }));
          }
        }
      }
      draw();
    });

    function draw() {
      g.fillStyle = '#3f9b4f';
      g.fillRect(0, 0, W, H);
      // Mowing stripes.
      g.fillStyle = 'rgba(255,255,255,.05)';
      for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 32);
      g.fillStyle = '#e8d49a';
      for (const r of course.sand) { g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 18); g.fill(); }
      g.fillStyle = '#3fa9f5';
      for (const r of course.water) { g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 14); g.fill(); }
      g.fillStyle = '#7a5a3a';
      for (const r of course.walls) g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = 'rgba(0,0,0,.18)';
      for (const r of course.walls) g.fillRect(r.x, r.y + r.h, r.w, 3);
      // Hole and flag.
      g.fillStyle = '#1b2a1e';
      g.beginPath(); g.arc(course.hole.x, course.hole.y, HOLE_R, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#eee'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(course.hole.x, course.hole.y); g.lineTo(course.hole.x, course.hole.y - 38); g.stroke();
      g.fillStyle = '#ff5c6c';
      g.beginPath(); g.moveTo(course.hole.x, course.hole.y - 38); g.lineTo(course.hole.x + 20, course.hole.y - 32); g.lineTo(course.hole.x, course.hole.y - 26); g.fill();
      if (hint && now - hintAt < 3) {
        g.setLineDash([6, 6]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(ball.p.x, ball.p.y); for (const p of hint) g.lineTo(p.x, p.y); g.stroke();
        g.setLineDash([]);
      }
      // Aim: an arrow from the ball, stronger as it turns red.
      const v = shotVec();
      if (aim && v.k > 0.06) {
        const ex = ball.p.x + v.x * 130, ey = ball.p.y + v.y * 130;
        g.strokeStyle = `hsl(${120 - v.k * 120},90%,60%)`;
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(ball.p.x, ball.p.y); g.lineTo(ex, ey); g.stroke();
        const a = Math.atan2(v.y, v.x);
        g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a - 0.5) * 12, ey - Math.sin(a - 0.5) * 12); g.lineTo(ex - Math.cos(a + 0.5) * 12, ey - Math.sin(a + 0.5) * 12); g.closePath();
        g.fillStyle = g.strokeStyle; g.fill();
      }
      const shrink = sinkAt >= 0 ? Math.max(0, 1 - (now - sinkAt) * 4) : 1;
      if (shrink > 0) {
        const p = sinkAt >= 0 ? course.hole : ball.p;
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath(); g.arc(p.x + 2, p.y + 2, BALL_R * shrink, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(p.x, p.y, BALL_R * shrink, 0, Math.PI * 2); g.fill();
      }
      if (now - splashAt < 1.2) {
        g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff';
        g.fillText(ctx.t('splash'), W / 2, H / 2);
      }
    }
    draw();
    info();
  },
};

export default game;

import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

interface Vec { x: number; y: number }
interface Seg { a: Vec; b: Vec; kick?: number; score?: number }

const R = 8;
const GRAVITY = 760;
const MAX_SPEED = 1500;
const FLIP_LEN = 66;
const FLIP_R = 7;
const FLIP_SPEED = 22;

/** Closest point to `p` on the segment a–b. */
export function closest(p: Vec, a: Vec, b: Vec): Vec {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/**
 * Bounces a ball moving at `v` off a surface with normal `n` that moves at `surface`.
 * Returns the new velocity (unchanged when the ball is already moving away).
 */
export function bounce(v: Vec, n: Vec, surface: Vec, restitution: number): Vec {
  const rx = v.x - surface.x, ry = v.y - surface.y;
  const vn = rx * n.x + ry * n.y;
  if (vn >= 0) return v;
  return { x: v.x - (1 + restitution) * vn * n.x, y: v.y - (1 + restitution) * vn * n.y };
}

const game: GameDef = {
  id: 'pinball',
  icon: '🎱',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Pinball', desc: 'Keep the ball in play with the flippers', help: 'Tap to launch the ball. Touch the left or right half of the screen (or use the arrow keys) to move that flipper.\nHit the bumpers and the bars at the top to score: knocking down all the bars raises the multiplier. You have 3 balls.', status: 'Score: {s} · Balls: {b} · ×{m}' },
    es: { name: 'Pinball', desc: 'Mantén la bola en juego con las paletas', help: 'Toca para lanzar la bola. Toca la mitad izquierda o derecha de la pantalla (o usa las flechas) para mover esa paleta.\nGolpea los parachoques y las barras de arriba para sumar puntos: si tumbas todas las barras sube el multiplicador. Tienes 3 bolas.', status: 'Puntos: {s} · Bolas: {b} · ×{m}' },
    fr: { name: 'Flipper', desc: 'Gardez la bille en jeu avec les batteurs', help: 'Touchez pour lancer la bille. Touchez la moitié gauche ou droite de l’écran (ou utilisez les flèches) pour actionner ce batteur.\nFrappez les bumpers et les barres du haut pour marquer : abattre toutes les barres augmente le multiplicateur. Vous avez 3 billes.', status: 'Score : {s} · Billes : {b} · ×{m}' },
    pt: { name: 'Pinball', desc: 'Mantenha a bola em jogo com as palhetas', help: 'Toque para lançar a bola. Toque na metade esquerda ou direita da tela (ou use as setas) para mover essa palheta.\nAcerte os bumpers e as barras de cima para fazer pontos: derrubar todas as barras aumenta o multiplicador. Você tem 3 bolas.', status: 'Pontos: {s} · Bolas: {b} · ×{m}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const accent = cssVar('--cat-arcade'), text = cssVar('--text'), muted = cssVar('--muted'), line = cssVar('--line');
    const laneX = W - 36;
    const floor = H - 14;
    const pivotY = H - 66;
    const pivots = [{ x: 112, y: pivotY }, { x: laneX - 112 + 12, y: pivotY }];
    const gapCenter = (pivots[0].x + pivots[1].x) / 2;
    // Walls, slingshots and the plunger lane.
    const segs: Seg[] = [
      { a: { x: 12, y: H }, b: { x: 12, y: 96 } },
      { a: { x: 12, y: 96 }, b: { x: 80, y: 18 } },
      { a: { x: 80, y: 18 }, b: { x: W - 80, y: 18 } },
      { a: { x: W - 80, y: 18 }, b: { x: W - 12, y: 96 } },
      { a: { x: W - 12, y: 96 }, b: { x: W - 12, y: H } },
      { a: { x: laneX, y: floor }, b: { x: laneX, y: 150 } },
      { a: { x: laneX, y: floor }, b: { x: W - 12, y: floor } },
      { a: { x: 12, y: pivotY - 60 }, b: { x: pivots[0].x - 4, y: pivotY - 2 } },
      { a: { x: laneX, y: pivotY - 60 }, b: { x: pivots[1].x + 4, y: pivotY - 2 } },
      { a: { x: 62, y: pivotY - 150 }, b: { x: 96, y: pivotY - 78 }, kick: 1.25, score: 10 },
      { a: { x: laneX - 50, y: pivotY - 150 }, b: { x: laneX - 84, y: pivotY - 78 }, kick: 1.25, score: 10 },
    ];
    const bumpers = [
      { x: 130, y: 200, r: 22, lit: 0 },
      { x: laneX - 118, y: 200, r: 22, lit: 0 },
      { x: (laneX + 12) / 2, y: 280, r: 22, lit: 0 },
    ];
    const targets = Array.from({ length: 4 }, (_, k) => ({ x: gapCenter - 84 + k * 44, y: 92, w: 32, down: false }));

    let score = 0, balls = 3, mult = 1;
    let ball = { x: (laneX + W - 12) / 2, y: floor - R - 1, vx: 0, vy: 0 };
    const angles = [0.5, 0.5];
    const omega = [0, 0];
    const pressed = [false, false];
    const pointers = new Map<number, number>();
    const flipperEnd = (k: number): Vec => {
      const dir = k === 0 ? 1 : -1;
      return { x: pivots[k].x + Math.cos(angles[k]) * FLIP_LEN * dir, y: pivots[k].y + Math.sin(angles[k]) * FLIP_LEN };
    };
    const inLane = () => ball.x > laneX && ball.y > floor - 40 && Math.abs(ball.vy) < 60;
    const launch = () => {
      if (!inLane()) return;
      ball.vy = -(1050 + ctx.rng.next() * 150);
      ctx.sfx('move');
    };

    canvas.style.touchAction = 'none';
    const press = (side: number, on: boolean) => {
      if (on && !pressed[side]) ctx.sfx('tap');
      pressed[side] = on;
    };
    const refresh = () => { press(0, [...pointers.values()].includes(0)); press(1, [...pointers.values()].includes(1)); };
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (inLane()) { launch(); return; }
      pointers.set(e.pointerId, canvasPoint(canvas, W, H, e).x < W / 2 ? 0 : 1);
      refresh();
    });
    const release = (e: PointerEvent) => { pointers.delete(e.pointerId); refresh(); };
    ctx.listen(window, 'pointerup', release);
    ctx.listen(window, 'pointercancel', release);
    const keyside = (k: string) => (['ArrowLeft', 'z', 'Z', 'Shift'].includes(k) ? 0 : ['ArrowRight', 'm', 'M', '/'].includes(k) ? 1 : -1);
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter') { launch(); return; }
      const s = keyside(e.key);
      if (s >= 0) press(s, true);
    });
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => { const s = keyside(e.key); if (s >= 0) press(s, false); });

    const hitSurface = (a: Vec, b: Vec, radius: number, surfaceAt: (p: Vec) => Vec, restitution: number) => {
      const c = closest(ball, a, b);
      const dx = ball.x - c.x, dy = ball.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d >= R + radius || d === 0) return false;
      const n = { x: dx / d, y: dy / d };
      ball.x = c.x + n.x * (R + radius);
      ball.y = c.y + n.y * (R + radius);
      const v = bounce({ x: ball.vx, y: ball.vy }, n, surfaceAt(c), restitution);
      const moved = v.x !== ball.vx || v.y !== ball.vy;
      ball.vx = v.x; ball.vy = v.y;
      return moved;
    };

    const step = (dt: number) => {
      // Flippers swing up while pressed and fall back when released.
      for (let k = 0; k < 2; k++) {
        const target = pressed[k] ? -0.45 : 0.5;
        const before = angles[k];
        angles[k] += Math.sign(target - angles[k]) * Math.min(Math.abs(target - angles[k]), FLIP_SPEED * dt);
        omega[k] = (angles[k] - before) / dt;
      }
      ball.vy += GRAVITY * dt;
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > MAX_SPEED) { ball.vx *= MAX_SPEED / sp; ball.vy *= MAX_SPEED / sp; }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      for (const s of segs) {
        if (hitSurface(s.a, s.b, 2, () => ({ x: 0, y: 0 }), s.kick ? 0 : 0.35) && s.kick) {
          const speed = Math.hypot(ball.vx, ball.vy);
          const boost = Math.max(speed * s.kick, 520) / (speed || 1);
          ball.vx *= boost; ball.vy *= boost;
          score += (s.score ?? 0) * mult;
          ctx.sfx('pop');
        }
      }
      for (const b of bumpers) {
        const dx = ball.x - b.x, dy = ball.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d >= b.r + R || d === 0) continue;
        const n = { x: dx / d, y: dy / d };
        ball.x = b.x + n.x * (b.r + R);
        ball.y = b.y + n.y * (b.r + R);
        const speed = Math.max(Math.hypot(ball.vx, ball.vy), 560);
        ball.vx = n.x * speed; ball.vy = n.y * speed;
        b.lit = 0.15;
        score += 100 * mult;
        ctx.sfx('pop');
      }
      for (const t of targets) {
        if (t.down) continue;
        if (hitSurface({ x: t.x, y: t.y }, { x: t.x + t.w, y: t.y }, 4, () => ({ x: 0, y: 0 }), 0.6)) {
          t.down = true;
          score += 250 * mult;
          ctx.sfx('good');
          if (targets.every((x) => x.down)) {
            score += 1000 * mult;
            mult++;
            ctx.sfx('win');
            ctx.timeout(600, () => targets.forEach((x) => (x.down = false)));
          }
        }
      }
      for (let k = 0; k < 2; k++) {
        const p = pivots[k];
        const dir = k === 0 ? 1 : -1;
        // Speed of the flipper surface at the contact point: ω × r.
        hitSurface(p, flipperEnd(k), FLIP_R, (c) => ({ x: -(c.y - p.y) * omega[k] * dir, y: (c.x - p.x) * omega[k] * dir }), 0.3);
      }
    };

    ctx.loop((dt) => {
      const n = 8;
      for (let i = 0; i < n; i++) step(dt / n);
      bumpers.forEach((b) => (b.lit = Math.max(0, b.lit - dt)));
      if (ball.y > H + 20) {
        balls--;
        ctx.sfx('bad');
        ctx.vibrate(80);
        if (balls <= 0) { ctx.gameOver({ score }); return; }
        ball = { x: (laneX + W - 12) / 2, y: floor - R - 1, vx: 0, vy: 0 };
      }

      g.clearRect(0, 0, W, H);
      g.lineCap = 'round';
      g.strokeStyle = line;
      g.lineWidth = 4;
      for (const s of segs) {
        g.strokeStyle = s.kick ? accent : muted;
        g.lineWidth = s.kick ? 6 : 4;
        g.beginPath(); g.moveTo(s.a.x, s.a.y); g.lineTo(s.b.x, s.b.y); g.stroke();
      }
      for (const b of bumpers) {
        g.fillStyle = b.lit > 0 ? '#fff' : accent;
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
        g.fillStyle = cssVar('--panel');
        g.beginPath(); g.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2); g.fill();
      }
      for (const t of targets) {
        g.fillStyle = t.down ? line : '#ffc857';
        g.beginPath(); g.roundRect(t.x, t.y - 4, t.w, 8, 4); g.fill();
      }
      g.strokeStyle = text;
      g.lineWidth = FLIP_R * 2;
      for (let k = 0; k < 2; k++) {
        const e = flipperEnd(k);
        g.beginPath(); g.moveTo(pivots[k].x, pivots[k].y); g.lineTo(e.x, e.y); g.stroke();
      }
      g.fillStyle = '#e8e8f0';
      g.beginPath(); g.arc(ball.x, ball.y, R, 0, Math.PI * 2); g.fill();
      if (inLane()) {
        g.fillStyle = muted;
        g.font = '16px sans-serif';
        g.textAlign = 'center';
        g.fillText(ctx.t('tapToStart'), (laneX + 12) / 2, H / 2);
      }
      ctx.setInfo(ctx.t('status', { s: score, b: balls, m: mult }));
    });
  },
};

export default game;

import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
const BALL_R = 20;
const RIM = 34;
const GRAVITY = 1500;
const START = { x: W / 2, y: H - 80 };
/** Physics step, in seconds. */
export const STEP = 1 / 240;

export interface Hoop { x: number; y: number; move: number; speed: number; phase: number }

/** Where the hoop is at time t (it slides from side to side on harder levels). */
export const hoopAt = (hp: Hoop, t: number) => ({ x: hp.x + Math.sin(t * hp.speed + hp.phase) * hp.move, y: hp.y });

export function makeShots(rng: Rng, d: number, count: number): Hoop[] {
  return Array.from({ length: count }, () => {
    const move = d < 0.4 ? 0 : rng.chance(0.3 + d * 0.5) ? 25 + d * 45 : 0;
    return { x: 120 + rng.next() * 160, y: 150 + rng.next() * (120 + d * 60), move, speed: 0.8 + d * 1, phase: rng.next() * 6 };
  });
}

export interface Ball { x: number; y: number; vx: number; vy: number }

/** One physics step: gravity, the two ends of the rim and the backboard. Returns true when the ball goes through the hoop. */
export function stepBall(b: Ball, hoop: { x: number; y: number }, board: number, dt: number): boolean {
  const before = b.y;
  b.vy += GRAVITY * dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  for (const rx of [hoop.x - RIM, hoop.x + RIM]) {
    const dx = b.x - rx, dy = b.y - hoop.y, dist = Math.hypot(dx, dy);
    if (dist < BALL_R + 4 && dist > 0) {
      const nx = dx / dist, ny = dy / dist, dot = b.vx * nx + b.vy * ny;
      if (dot < 0) { b.vx -= 1.6 * dot * nx; b.vy -= 1.6 * dot * ny; }
      b.x = rx + nx * (BALL_R + 4); b.y = hoop.y + ny * (BALL_R + 4);
    }
  }
  // The backboard stands behind the rim, on the side away from the middle.
  const bx = hoop.x + board * (RIM + 12);
  if (b.y > hoop.y - 90 && b.y < hoop.y + 10 && Math.abs(b.x - bx) < BALL_R && Math.sign(b.vx) === board) {
    b.vx = -b.vx * 0.6;
    b.x = bx - board * BALL_R;
  }
  return before < hoop.y && b.y >= hoop.y && b.vy > 0 && Math.abs(b.x - hoop.x) < RIM - 4;
}

const game: GameDef = {
  id: 'basketball',
  icon: '🏀',
  category: 'arcade',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Basketball', desc: 'Flick the ball into the hoop', help: 'Flick the ball upwards with your finger: the faster and longer the flick, the stronger the throw.\nMake the baskets you need before you run out of balls. On harder levels the hoop moves from side to side.', status: '🏀 {a}/{b} · Balls: {n}', lost: 'No balls left' },
    es: { name: 'Canasta', desc: 'Lanza el balón al aro con el dedo', help: 'Lanza el balón hacia arriba deslizando el dedo: cuanto más rápido y largo el gesto, más fuerte el tiro.\nEncesta las canastas que se piden antes de quedarte sin balones. En los niveles difíciles el aro se mueve de lado a lado.', status: '🏀 {a}/{b} · Balones: {n}', lost: 'No quedan balones' },
    fr: { name: 'Panier', desc: 'Lancez le ballon dans le panier d’un geste', help: 'Lancez le ballon vers le haut en faisant glisser le doigt : plus le geste est rapide et long, plus le tir est fort.\nMarquez les paniers demandés avant d’être à court de ballons. Aux niveaux difficiles, le panier bouge de gauche à droite.', status: '🏀 {a}/{b} · Ballons : {n}', lost: 'Plus de ballons' },
    pt: { name: 'Cesta', desc: 'Lance a bola na cesta com o dedo', help: 'Lance a bola para cima deslizando o dedo: quanto mais rápido e longo o gesto, mais forte o arremesso.\nFaça as cestas pedidas antes que acabem as bolas. Nos níveis difíceis a cesta se move de um lado para o outro.', status: '🏀 {a}/{b} · Bolas: {n}', lost: 'Acabaram as bolas' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const goal = Math.round(3 + d * 3);
    const balls = goal + (d < 0.3 ? 4 : d < 0.85 ? 3 : 2);
    const hoops = makeShots(ctx.rng, d, balls);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    let shot = 0, made = 0, t = 0, over = false;
    let ball: Ball | null = null, flightT = 0, scored = false, flash = 0, acc = 0;
    let drag: { x: number; y: number; t: number } | null = null;

    const toLocal = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
    };
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { if (!ball && !over) drag = { ...toLocal(e), t: performance.now() }; });
    ctx.listen(window, 'pointerup', (e: PointerEvent) => {
      if (!drag || ball || over) { drag = null; return; }
      const p = toLocal(e);
      const dx = p.x - drag.x, dy = p.y - drag.y;
      const secs = Math.max(0.06, (performance.now() - drag.t) / 1000);
      drag = null;
      if (dy > -20) return;
      // The flick sets the throw: its direction, and its speed (kept within a sensible range).
      const speed = Math.min(1500, Math.max(600, Math.hypot(dx, dy) / secs * 0.55));
      const len = Math.hypot(dx, dy);
      ball = { x: START.x, y: START.y, vx: (dx / len) * speed, vy: (dy / len) * speed };
      flightT = 0; scored = false; acc = 0;
      ctx.sfx('tap');
    });

    const next = () => {
      ball = null;
      shot++;
      if (made >= goal) { over = true; ctx.sfx('win'); ctx.timeout(500, () => ctx.win({ text: ctx.t('status', { a: made, b: goal, n: balls - shot }) })); }
      else if (balls - shot < goal - made) { over = true; ctx.sfx('lose'); ctx.timeout(400, () => ctx.gameOver({ text: ctx.t('lost') })); }
    };

    ctx.loop((dt) => {
      t += dt;
      const hp = hoops[Math.min(shot, hoops.length - 1)];
      const hoop = hoopAt(hp, t);
      const board = hoop.x > W / 2 ? 1 : -1;
      if (ball) {
        flightT += dt;
        // Fixed steps, so a throw flies the same at any frame rate.
        acc += dt;
        for (; acc >= STEP; acc -= STEP) {
          if (stepBall(ball, hoopAt(hp, t - acc), board, STEP) && !scored) {
            scored = true; made++; flash = 1;
            ctx.sfx('good'); ctx.vibrate(30);
          }
        }
        if (ball.y > H + 60 || ball.x < -60 || ball.x > W + 60 || flightT > 4) next();
      }
      flash = Math.max(0, flash - dt * 1.5);

      // Court.
      g.fillStyle = '#26305a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#c98b55';
      g.fillRect(0, H - 120, W, 120);
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
      g.beginPath(); g.arc(W / 2, H + 20, 130, Math.PI, 0); g.stroke();
      // Backboard, rim and net.
      const bx = hoop.x + board * (RIM + 12);
      g.fillStyle = '#f7f7f7';
      g.fillRect(bx - 4, hoop.y - 90, 8, 100);
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5;
      for (let k = 0; k <= 4; k++) {
        const x0 = hoop.x - RIM + (k * RIM) / 2;
        g.beginPath(); g.moveTo(x0, hoop.y); g.lineTo(hoop.x - RIM * 0.6 + (k * RIM * 0.6) / 2, hoop.y + 40); g.stroke();
      }
      const drawRim = () => {
        g.strokeStyle = flash > 0 ? '#3ddc84' : '#f05a28'; g.lineWidth = 5;
        g.beginPath(); g.ellipse(hoop.x, hoop.y, RIM, 7, 0, 0, Math.PI * 2); g.stroke();
      };
      // The ball goes behind the front of the rim on its way down.
      const behind = ball && ball.vy > 0 && ball.y < hoop.y + 10;
      if (!behind) drawRim();
      g.font = `${BALL_R * 2.2}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (ball) {
        // Seen from the front, the ball gets smaller as it flies away.
        const s = 1 - Math.min(0.35, flightT * 0.4);
        g.save(); g.translate(ball.x, ball.y); g.scale(s, s); g.rotate(flightT * 6); g.fillText('🏀', 0, 2); g.restore();
      } else if (!over) g.fillText('🏀', START.x, START.y + 2);
      if (behind) drawRim();
      g.textBaseline = 'alphabetic';
      // Balls left.
      for (let k = 0; k < balls; k++) {
        g.globalAlpha = k < balls - shot - (ball ? 1 : 0) ? 1 : 0.2;
        g.font = '18px sans-serif';
        g.fillText('🏀', 20 + k * 22, H - 16);
      }
      g.globalAlpha = 1;
      ctx.setInfo(ctx.t('status', { a: made, b: goal, n: balls - shot }));
    });
  },
};

export default game;

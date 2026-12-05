import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

export const SIZES = [46, 26, 14];
export const ROCK_POINTS = [20, 50, 100];

interface Rock { x: number; y: number; vx: number; vy: number; size: number; shape: number[]; a: number; spin: number }
interface Shot { x: number; y: number; vx: number; vy: number; life: number }

/** Shortest turn from angle `a` to angle `b`, in (-π, π]. */
export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

const game: GameDef = {
  id: 'asteroids',
  icon: '🪨',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Asteroids', desc: 'Turn, fly and shoot the rocks before they hit you', help: 'Touch and hold anywhere: the ship turns towards your finger and fires. Keep holding to fly that way; the edges of the screen wrap around.\nBig rocks break into smaller ones. You have three ships. On a keyboard, use the arrows to turn and fly and the space bar to fire.', status: 'Score: {s} · Ships: {l} · Wave: {w}' },
    es: { name: 'Asteroides', desc: 'Gira, vuela y dispara a las rocas antes de que te golpeen', help: 'Toca y mantén en cualquier parte: la nave gira hacia tu dedo y dispara. Si sigues tocando, vuela hacia allá; los bordes de la pantalla se conectan.\nLas rocas grandes se parten en otras más pequeñas. Tienes tres naves. Con teclado, usa las flechas para girar y avanzar y la barra espaciadora para disparar.', status: 'Puntos: {s} · Naves: {l} · Oleada: {w}' },
    fr: { name: 'Astéroïdes', desc: 'Tournez, volez et tirez sur les rochers avant qu’ils vous touchent', help: 'Touchez et maintenez n’importe où : le vaisseau se tourne vers votre doigt et tire. Gardez le doigt posé pour voler dans cette direction ; les bords de l’écran communiquent.\nLes gros rochers se cassent en plus petits. Vous avez trois vaisseaux. Au clavier, les flèches servent à tourner et avancer, et la barre d’espace à tirer.', status: 'Score : {s} · Vaisseaux : {l} · Vague : {w}' },
    pt: { name: 'Asteroides', desc: 'Gire, voe e atire nas rochas antes que elas te atinjam', help: 'Toque e segure em qualquer lugar: a nave gira para o seu dedo e atira. Se continuar segurando, ela voa para lá; as bordas da tela se conectam.\nAs rochas grandes se quebram em outras menores. Você tem três naves. No teclado, use as setas para girar e avançar e a barra de espaço para atirar.', status: 'Pontos: {s} · Naves: {l} · Onda: {w}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, safe: 2 };
    let rocks: Rock[] = [];
    let shots: Shot[] = [];
    let score = 0, lives = 3, wave = 0, cool = 0, held = 0;
    let pointer: { x: number; y: number } | null = null;
    const keys = new Set<string>();
    let over = false;

    const rock = (x: number, y: number, size: number): Rock => {
      const speed = 40 + size * 25 + wave * 6;
      const dir = ctx.rng.next() * Math.PI * 2;
      return { x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, size, a: 0, spin: (ctx.rng.next() - 0.5) * 2, shape: Array.from({ length: 10 }, () => 0.75 + ctx.rng.next() * 0.35) };
    };
    const newWave = () => {
      wave++;
      for (let k = 0; k < 2 + wave; k++) {
        // Start at the edges, away from the ship.
        const edge = ctx.rng.chance(0.5);
        rocks.push(rock(edge ? 0 : ctx.rng.next() * W, edge ? ctx.rng.next() * H : 0, 0));
      }
      ship.safe = 2;
    };
    const wrap = (o: { x: number; y: number }, m = 0) => {
      if (o.x < -m) o.x += W + 2 * m; else if (o.x > W + m) o.x -= W + 2 * m;
      if (o.y < -m) o.y += H + 2 * m; else if (o.y > H + m) o.y -= H + 2 * m;
    };
    const fire = () => {
      if (cool > 0) return;
      cool = 0.22;
      shots.push({ x: ship.x + Math.cos(ship.a) * 14, y: ship.y + Math.sin(ship.a) * 14, vx: Math.cos(ship.a) * 480 + ship.vx, vy: Math.sin(ship.a) * 480 + ship.vy, life: 0.9 });
      ctx.sfx('tap');
    };

    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { pointer = canvasPoint(canvas, W, H, e); held = 0; });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (pointer) pointer = canvasPoint(canvas, W, H, e); });
    ctx.listen(window, 'pointerup', () => { pointer = null; });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => keys.add(e.key));
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    newWave();
    ctx.loop((dt) => {
      if (!over) {
        cool -= dt;
        ship.safe -= dt;
        let thrust = false;
        if (pointer) {
          held += dt;
          const want = Math.atan2(pointer.y - ship.y, pointer.x - ship.x);
          const diff = angleDiff(ship.a, want);
          ship.a += Math.sign(diff) * Math.min(Math.abs(diff), 7 * dt);
          if (Math.abs(diff) < 0.3) fire();
          thrust = held > 0.35;
        }
        if (keys.has('ArrowLeft')) ship.a -= 4.5 * dt;
        if (keys.has('ArrowRight')) ship.a += 4.5 * dt;
        if (keys.has('ArrowUp')) thrust = true;
        if (keys.has(' ')) fire();
        if (thrust) { ship.vx += Math.cos(ship.a) * 260 * dt; ship.vy += Math.sin(ship.a) * 260 * dt; }
        ship.vx *= 0.99; ship.vy *= 0.99;
        const sp = Math.hypot(ship.vx, ship.vy);
        if (sp > 300) { ship.vx *= 300 / sp; ship.vy *= 300 / sp; }
        ship.x += ship.vx * dt; ship.y += ship.vy * dt;
        wrap(ship);

        for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; wrap(s); }
        shots = shots.filter((s) => s.life > 0);
        for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.spin * dt; wrap(r, SIZES[r.size]); }

        for (const s of shots.slice()) {
          const hit = rocks.find((r) => Math.hypot(r.x - s.x, r.y - s.y) < SIZES[r.size]);
          if (!hit) continue;
          shots.splice(shots.indexOf(s), 1);
          rocks.splice(rocks.indexOf(hit), 1);
          score += ROCK_POINTS[hit.size];
          ctx.sfx('pop');
          if (hit.size < 2) for (let k = 0; k < 2; k++) rocks.push(rock(hit.x, hit.y, hit.size + 1));
        }
        if (ship.safe <= 0 && rocks.some((r) => Math.hypot(r.x - ship.x, r.y - ship.y) < SIZES[r.size] * 0.85 + 8)) {
          lives--;
          ctx.sfx('bad');
          ctx.vibrate(120);
          if (lives <= 0) { over = true; ctx.gameOver({ score }); }
          Object.assign(ship, { x: W / 2, y: H / 2, vx: 0, vy: 0, safe: 2.5 });
        }
        if (!rocks.length) { ctx.sfx('win'); newWave(); }
      }

      g.clearRect(0, 0, W, H);
      g.strokeStyle = cssVar('--text');
      g.lineWidth = 2;
      g.lineJoin = 'round';
      for (const r of rocks) {
        const R = SIZES[r.size];
        g.beginPath();
        r.shape.forEach((f, k) => {
          const a = r.a + (k / r.shape.length) * Math.PI * 2;
          const x = r.x + Math.cos(a) * R * f, y = r.y + Math.sin(a) * R * f;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        });
        g.closePath();
        g.stroke();
      }
      g.fillStyle = '#ffc857';
      for (const s of shots) { g.beginPath(); g.arc(s.x, s.y, 2.5, 0, Math.PI * 2); g.fill(); }
      if (!over && (ship.safe <= 0 || Math.floor(ship.safe * 8) % 2 === 0)) {
        g.save();
        g.translate(ship.x, ship.y);
        g.rotate(ship.a);
        g.strokeStyle = cssVar('--cat-arcade');
        g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(14, 0); g.lineTo(-10, -9); g.lineTo(-6, 0); g.lineTo(-10, 9); g.closePath(); g.stroke();
        if (pointer && held > 0.35) { g.strokeStyle = '#ff9f43'; g.beginPath(); g.moveTo(-8, -4); g.lineTo(-16, 0); g.lineTo(-8, 4); g.stroke(); }
        g.restore();
      }
      ctx.setInfo(ctx.t('status', { s: score, l: lives, w: wave }));
    });
  },
};

export default game;

import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
const START_R = 20;
const SPEED = 270;
const TIERS: { r: [number, number]; emoji: string[] }[] = [
  { r: [8, 11], emoji: ['🍒', '🍓', '🪙', '🌼', '🍪', '🍬'] },
  { r: [14, 19], emoji: ['🍎', '⚽', '🧸', '🍩', '🐤', '🧁'] },
  { r: [24, 32], emoji: ['🪑', '🛴', '🐕', '🌵', '📦', '🛢️'] },
  { r: [38, 52], emoji: ['🚗', '🌳', '🏠', '🚌', '🐘', '⛲'] },
];

export interface Thing { x: number; y: number; r: number; emoji: string }

/** Hole radius after swallowing things with these radii. */
export const grown = (eaten: number[], growth: number) => Math.sqrt(START_R * START_R + growth * eaten.reduce((a, r) => a + r * r, 0));
/** A thing falls in when it is clearly smaller than the hole. */
export const fits = (r: number, hole: number) => r < hole * 0.88;

/**
 * Things to swallow, a growth rate that lets the hole take the biggest ones once
 * it has eaten the smaller ones, and the time for it.
 */
export function makeYard(rng: Rng, d: number): { things: Thing[]; growth: number; time: number } {
  const counts = [Math.round(14 + d * 10), Math.round(5 + d * 6), Math.round(1 + d * 4), d < 0.3 ? 0 : Math.round(d * 3)];
  const things: Thing[] = [];
  counts.forEach((count, tier) => {
    const t = TIERS[tier];
    for (let k = 0; k < count; k++) {
      for (let tries = 0; tries < 200; tries++) {
        const r = t.r[0] + rng.next() * (t.r[1] - t.r[0]);
        const x = r + 6 + rng.next() * (W - 2 * r - 12), y = r + 6 + rng.next() * (H - 2 * r - 12);
        if (Math.hypot(x - W / 2, y - H / 2) < 60 + r) continue;
        if (things.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 4)) continue;
        things.push({ x, y, r, emoji: rng.pick(t.emoji) });
        break;
      }
    }
  });
  // The least growth that works when eating from the smallest up, plus some room.
  const sizes = things.map((t) => t.r).sort((a, b) => a - b);
  let lo = 0.05, hi = 5;
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    const ok = sizes.every((r, i) => fits(r, grown(sizes.slice(0, i), mid)));
    if (ok) hi = mid; else lo = mid;
  }
  const growth = hi * (1.35 - d * 0.25);
  // A trip from thing to nearest thing, at full speed, and some spare time.
  let x = W / 2, y = H / 2, path = 0;
  const todo = things.slice();
  while (todo.length) {
    todo.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const t = todo.shift()!;
    path += Math.hypot(t.x - x, t.y - y);
    x = t.x; y = t.y;
  }
  const time = Math.ceil((path / SPEED) * (2.4 - d * 0.9) + 6);
  return { things, growth, time };
}

const game: GameDef = {
  id: 'hole',
  icon: '🕳️',
  category: 'arcade',
  mode: 'levels',
  strings: {
    en: { name: 'Hungry Hole', desc: 'Move the hole to swallow everything before time runs out', help: 'Drag your finger to move the hole. Anything smaller than the hole falls in, and the hole grows with every bite.\nStart with the small things to grow big enough for cars and houses. Swallow everything before the time runs out.', status: 'Left: {n} · ⏱ {t}', lost: 'Time is up' },
    es: { name: 'Agujero tragón', desc: 'Mueve el agujero para tragarte todo antes de que se acabe el tiempo', help: 'Arrastra el dedo para mover el agujero. Todo lo que sea más pequeño que el agujero se cae dentro, y el agujero crece con cada bocado.\nEmpieza por lo pequeño para crecer lo suficiente y tragarte coches y casas. Trágatelo todo antes de que se acabe el tiempo.', status: 'Faltan: {n} · ⏱ {t}', lost: 'Se acabó el tiempo' },
    fr: { name: 'Trou glouton', desc: 'Déplacez le trou pour tout avaler avant la fin du temps', help: 'Faites glisser le doigt pour déplacer le trou. Tout ce qui est plus petit que le trou tombe dedans, et le trou grandit à chaque bouchée.\nCommencez par les petites choses pour devenir assez grand pour avaler voitures et maisons. Avalez tout avant la fin du temps.', status: 'Restent : {n} · ⏱ {t}', lost: 'Temps écoulé' },
    pt: { name: 'Buraco comilão', desc: 'Mova o buraco para engolir tudo antes que o tempo acabe', help: 'Arraste o dedo para mover o buraco. Tudo o que for menor que o buraco cai dentro, e o buraco cresce a cada mordida.\nComece pelas coisas pequenas para crescer o bastante e engolir carros e casas. Engula tudo antes que o tempo acabe.', status: 'Faltam: {n} · ⏱ {t}', lost: 'O tempo acabou' },
  },
  start(ctx) {
    const { things: start, growth, time } = makeYard(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    const things = start.map((t) => ({ ...t, fall: -1 }));
    const eaten: number[] = [];
    const hole = { x: W / 2, y: H / 2, r: START_R, shown: START_R };
    let target: { x: number; y: number } | null = null;
    let left = time, over = false;
    const keys = new Set<string>();

    const toLocal = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
    };
    // The hole follows the finger, keeping the distance it had when the finger went down.
    let grab: { dx: number; dy: number } | null = null;
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { const p = toLocal(e); grab = { dx: hole.x - p.x, dy: hole.y - p.y }; target = { x: hole.x, y: hole.y }; });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (!grab) return; const p = toLocal(e); target = { x: p.x + grab.dx, y: p.y + grab.dy }; });
    ctx.listen(window, 'pointerup', () => { grab = null; target = null; });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => keys.add(e.key));
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    ctx.loop((dt) => {
      if (!over) {
        left -= dt;
        let kx = 0, ky = 0;
        if (keys.has('ArrowLeft') || keys.has('a')) kx = -1;
        if (keys.has('ArrowRight') || keys.has('d')) kx = 1;
        if (keys.has('ArrowUp') || keys.has('w')) ky = -1;
        if (keys.has('ArrowDown') || keys.has('s')) ky = 1;
        if (kx || ky) {
          const k = Math.hypot(kx, ky);
          hole.x += (kx / k) * SPEED * dt; hole.y += (ky / k) * SPEED * dt;
        } else if (target) {
          const vx = target.x - hole.x, vy = target.y - hole.y, len = Math.hypot(vx, vy);
          if (len > 0.5) {
            const step = Math.min(len, SPEED * dt);
            hole.x += (vx / len) * step; hole.y += (vy / len) * step;
          }
        }
        hole.x = Math.max(hole.r * 0.6, Math.min(W - hole.r * 0.6, hole.x));
        hole.y = Math.max(hole.r * 0.6, Math.min(H - hole.r * 0.6, hole.y));
        for (const t of things) {
          if (t.fall >= 0 || !fits(t.r, hole.r)) continue;
          if (Math.hypot(t.x - hole.x, t.y - hole.y) < hole.r - t.r * 0.35) {
            t.fall = 0;
            eaten.push(t.r);
            hole.r = grown(eaten, growth);
            ctx.sfx(t.r > 20 ? 'good' : 'pop');
            ctx.vibrate(t.r > 20 ? 40 : 10);
          }
        }
        if (things.every((t) => t.fall >= 0)) { over = true; ctx.sfx('win'); ctx.timeout(700, () => ctx.win({ text: ctx.t('status', { n: 0, t: Math.ceil(left) }) })); }
        else if (left <= 0) { over = true; left = 0; ctx.sfx('lose'); ctx.timeout(400, () => ctx.gameOver({ text: ctx.t('lost') })); }
      }
      hole.shown += (hole.r - hole.shown) * Math.min(1, dt * 6);

      // Grass with stripes.
      g.fillStyle = '#7cc66b';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#72bb61';
      for (let y = 0; y < H; y += 60) g.fillRect(0, y, W, 30);
      // The hole.
      g.save();
      g.translate(hole.x, hole.y);
      g.fillStyle = '#3b2a1e';
      g.beginPath(); g.ellipse(0, 3, hole.shown + 5, (hole.shown + 5) * 0.92, 0, 0, Math.PI * 2); g.fill();
      const grad = g.createRadialGradient(0, -hole.shown * 0.2, hole.shown * 0.1, 0, 0, hole.shown);
      grad.addColorStop(0, '#000'); grad.addColorStop(1, '#1b1b22');
      g.fillStyle = grad;
      g.beginPath(); g.ellipse(0, 0, hole.shown, hole.shown * 0.9, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      // Things, falling ones spinning down into the hole.
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const t of things) {
        if (t.fall >= 1) continue;
        let x = t.x, y = t.y, s = 1, a = 0;
        if (t.fall >= 0) {
          t.fall = Math.min(1, t.fall + dt * 3);
          x += (hole.x - x) * t.fall; y += (hole.y - y) * t.fall;
          s = 1 - t.fall; a = t.fall * 4;
        }
        g.save();
        g.translate(x, y); g.rotate(a); g.scale(s, s);
        g.font = `${t.r * 2}px sans-serif`;
        g.fillText(t.emoji, 0, 2);
        g.restore();
      }
      g.textBaseline = 'alphabetic';
      ctx.setInfo(ctx.t('status', { n: things.filter((t) => t.fall < 0).length, t: Math.ceil(left) }));
    });
  },
};

export default game;

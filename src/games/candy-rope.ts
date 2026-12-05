import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export const W = 400, H = 600;
const GRAVITY = 900;
const STEP = 1 / 60;
export const CANDY_R = 15;
export const MOUTH_R = 32;
const STAR_R = 22;
const SPIKE_R = 16;

interface P { x: number; y: number; px: number; py: number }
interface Chain { ps: P[]; seg: number; cut: number }

export interface Level {
  candy: { x: number; y: number };
  anchors: { x: number; y: number; len: number }[];
  frog: { x: number; y: number };
  stars: { x: number; y: number }[];
  spikes: { x: number; y: number }[];
  /** A winning plan: when to cut each rope (null = never). */
  plan: (number | null)[];
}

/**
 * The candy hangs from the anchors by exact maximum-distance constraints, so where a rope is cut
 * never changes the flight. The ropes drawn on screen are light chains that follow along.
 */
export class World {
  candy: P;
  ropes: { x: number; y: number; len: number; on: boolean }[];
  chains: Chain[];
  time = 0;
  constructor(level: Pick<Level, 'candy' | 'anchors'>) {
    const { candy } = level;
    this.candy = { x: candy.x, y: candy.y, px: candy.x, py: candy.y };
    this.ropes = level.anchors.map((a) => ({ ...a, on: true }));
    this.chains = level.anchors.map((a) => {
      const n = Math.max(6, Math.round(a.len / 18));
      const ps = Array.from({ length: n + 1 }, (_, k) => {
        const x = a.x + ((candy.x - a.x) * k) / n, y = a.y + ((candy.y - a.y) * k) / n;
        return { x, y, px: x, py: y };
      });
      return { ps, seg: a.len / n, cut: -1 };
    });
  }
  holding(rope: number): boolean { return this.ropes[rope].on; }
  /** Cuts rope `rope` at link `link` of its chain (the middle one by default). */
  cutRope(rope: number, link = -1): void {
    if (!this.ropes[rope].on) return;
    this.ropes[rope].on = false;
    const ch = this.chains[rope];
    ch.cut = link >= 0 ? link : Math.floor((ch.ps.length - 1) / 2);
  }
  step(): void {
    const g = GRAVITY * STEP * STEP;
    const c = this.candy;
    const vx = (c.x - c.px) * 0.999, vy = (c.y - c.py) * 0.999;
    c.px = c.x; c.py = c.y;
    c.x += vx; c.y += vy + g;
    for (let it = 0; it < 8; it++) {
      for (const r of this.ropes) {
        if (!r.on) continue;
        const dx = c.x - r.x, dy = c.y - r.y, d = Math.hypot(dx, dy);
        // Ropes pull but do not push.
        if (d > r.len) { c.x = r.x + (dx / d) * r.len; c.y = r.y + (dy / d) * r.len; }
      }
    }
    this.time += STEP;
  }
  /** Moves the drawn ropes; only needed on screen. */
  stepRopes(): void {
    const g = GRAVITY * STEP * STEP;
    this.chains.forEach((ch) => {
      const last = ch.ps.length - 1;
      ch.ps.forEach((p, k) => {
        if (k === 0 || k === last) return;
        const vx = (p.x - p.px) * 0.98, vy = (p.y - p.py) * 0.98;
        p.px = p.x; p.py = p.y;
        p.x += vx; p.y += vy + g;
      });
      // The end of the rope stays on the candy.
      ch.ps[last].x = this.candy.x; ch.ps[last].y = this.candy.y;
      for (let it = 0; it < 10; it++) {
        for (let k = 0; k < last; k++) {
          if (k === ch.cut) continue;
          const a = ch.ps[k], b = ch.ps[k + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.0001;
          if (d <= ch.seg) continue;
          const fixedA = k === 0 || k === last, fixedB = k + 1 === last;
          const share = fixedA && fixedB ? 0 : fixedA || fixedB ? 1 : 0.5;
          const diff = ((d - ch.seg) / d) * share;
          if (!fixedA) { a.x += dx * diff; a.y += dy * diff; }
          if (!fixedB) { b.x -= dx * diff; b.y -= dy * diff; }
        }
      }
    });
  }
}

type Outcome = { won: boolean; path: { x: number; y: number }[] };

/** Plays a plan to the end: the candy reaches the frog, hits a spike or leaves the screen. */
export function play(level: Pick<Level, 'candy' | 'anchors' | 'frog' | 'spikes'>, plan: (number | null)[], limit = 7): Outcome {
  const w = new World(level);
  const path: { x: number; y: number }[] = [];
  const last = Math.max(0, ...plan.map((t) => t ?? 0));
  while (w.time < Math.max(limit, last + 3.5)) {
    plan.forEach((t, rope) => { if (t !== null && w.time >= t && w.holding(rope)) w.cutRope(rope); });
    w.step();
    const c = w.candy;
    path.push({ x: c.x, y: c.y });
    if (Math.hypot(c.x - level.frog.x, c.y - level.frog.y) < MOUTH_R) return { won: true, path };
    if (level.spikes.some((s) => Math.hypot(c.x - s.x, c.y - s.y) < SPIKE_R + CANDY_R)) return { won: false, path };
    if (c.y > H + 40 || c.x < -60 || c.x > W + 60) return { won: false, path };
    // Falling freely below the frog: it can only keep falling.
    if (c.y > level.frog.y + MOUTH_R && plan.every((_, r) => !w.holding(r))) return { won: false, path };
    // Still hanging after every planned cut: the plan failed.
    if (w.time > last + 3.5 && plan.every((t, r) => t !== null || w.holding(r))) break;
  }
  return { won: false, path };
}

/** A level built around a plan known to win, with the stars on that plan's path. */
export function makeLevel(rng: Rng, d: number): Level {
  const ropes = d < 0.2 ? 1 : d < 0.55 ? 2 : 3;
  // How early or late a cut may come and still win: generous on easy levels.
  const slack = 0.08 + 0.2 * (1 - d);
  for (let attempt = 0; ; attempt++) {
    const candy = { x: rng.int(110, 290), y: rng.int(150, 240) };
    const anchors = Array.from({ length: ropes }, () => {
      const x = rng.int(30, W - 30), y = rng.int(30, 130);
      return { x, y, len: Math.hypot(x - candy.x, y - candy.y) * (1 + rng.next() * 0.15) };
    });
    // Far-apart anchors make the candy swing when a rope goes.
    if (ropes > 1 && Math.max(...anchors.map((a) => a.x)) - Math.min(...anchors.map((a) => a.x)) < 120 && attempt < 200) continue;
    if (anchors.some((a, i) => anchors.some((b, j) => j > i && Math.hypot(a.x - b.x, a.y - b.y) < 70)) && attempt < 200) continue;
    const spikes: { x: number; y: number }[] = [];
    for (let k = 0; k < 12; k++) {
      const plan = anchors.map(() => (rng.chance(0.15) ? null : 0.3 + Math.round(rng.next() * 10) * 0.25));
      if (plan.every((t) => t === null)) continue;
      // Follow the candy with no frog, and put the frog where it falls through the bottom area.
      const free = play({ candy, anchors, frog: { x: -9999, y: 9999 }, spikes }, plan);
      const spot = free.path.find((p, i) => i > 30 && p.y > 470 && p.y < 550 && p.x > 50 && p.x < W - 50);
      if (!spot) continue;
      const frog = { x: spot.x + rng.int(-5, 5), y: spot.y + rng.int(-5, 5) };
      const out = play({ candy, anchors, frog, spikes }, plan);
      if (!out.won || out.path.length < 30) continue;
      // The plan must forgive a slightly early or late cut.
      const shifted = (s: number) => plan.map((t) => (t === null ? null : Math.max(0, t + s)));
      const tolerance = attempt > 300 ? 0 : slack;
      if (tolerance && (!play({ candy, anchors, frog, spikes }, shifted(tolerance)).won || !play({ candy, anchors, frog, spikes }, shifted(-tolerance)).won)) continue;
      const path = out.path;
      // Stars spread along the distance travelled, not the time, so a swing does not bunch them up.
      const along = [0];
      for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
      const total = along[along.length - 1];
      const stars = [0.3, 0.55, 0.8].map((f) => path[along.findIndex((v) => v >= total * f)]).map((p) => ({ x: p.x, y: p.y }));
      const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
      if (stars.some((s) => apart(s, candy) < 50 || apart(s, frog) < 50) || apart(stars[0], stars[1]) < 50 || apart(stars[1], stars[2]) < 50) continue;
      // Spikes away from the winning path.
      const want = Math.round(d * 4);
      for (let k = 0; k < 60 && spikes.length < want; k++) {
        const s = { x: rng.int(30, W - 30), y: rng.int(160, 460) };
        if (path.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < SPIKE_R + CANDY_R + 22)) continue;
        if (Math.hypot(s.x - frog.x, s.y - frog.y) < 70 || stars.some((t) => Math.hypot(t.x - s.x, t.y - s.y) < 40)) continue;
        spikes.push(s);
      }
      return { candy, anchors, frog, stars, spikes, plan };
    }
  }
}

const game: GameDef = {
  id: 'candy-rope',
  icon: '🍬',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Candy Drop', desc: 'Cut the ropes so the candy falls into the frog’s mouth', help: 'The candy hangs from ropes. Swipe across a rope to cut it, and the candy swings or falls.\nGet the candy into the frog’s mouth 🐸 to finish the level, and pick up the ⭐ on the way. Keep it away from the spiky balls. Timing matters: cut while the candy swings the right way.', status: 'Stars: {s}/3', lost: 'The candy was lost', won: 'Stars: {s}/3' },
    es: { name: 'Caramelo colgante', desc: 'Corta las cuerdas para que el caramelo caiga en la boca de la rana', help: 'El caramelo cuelga de cuerdas. Desliza el dedo sobre una cuerda para cortarla, y el caramelo se balancea o cae.\nHaz que el caramelo llegue a la boca de la rana 🐸 para superar el nivel, y recoge las ⭐ por el camino. Mantenlo lejos de las bolas con púas. El momento importa: corta cuando el caramelo se balancee hacia el lado correcto.', status: 'Estrellas: {s}/3', lost: 'Se perdió el caramelo', won: 'Estrellas: {s}/3' },
    fr: { name: 'Bonbon suspendu', desc: 'Coupez les cordes pour que le bonbon tombe dans la bouche de la grenouille', help: 'Le bonbon pend au bout de cordes. Glissez le doigt sur une corde pour la couper : le bonbon se balance ou tombe.\nFaites arriver le bonbon dans la bouche de la grenouille 🐸 pour réussir le niveau, et ramassez les ⭐ en chemin. Évitez les boules à piquants. Le bon moment compte : coupez quand le bonbon se balance du bon côté.', status: 'Étoiles : {s}/3', lost: 'Le bonbon est perdu', won: 'Étoiles : {s}/3' },
    pt: { name: 'Doce pendurado', desc: 'Corte as cordas para o doce cair na boca do sapo', help: 'O doce está pendurado em cordas. Deslize o dedo sobre uma corda para cortá-la, e o doce balança ou cai.\nFaça o doce chegar à boca do sapo 🐸 para passar de nível, e pegue as ⭐ no caminho. Mantenha-o longe das bolas com espinhos. O momento importa: corte quando o doce balançar para o lado certo.', status: 'Estrelas: {s}/3', lost: 'O doce se perdeu', won: 'Estrelas: {s}/3' },
  },
  start(ctx) {
    const level = makeLevel(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    const world = new World(level);
    const got = level.stars.map(() => false);
    let over = false, acc = 0, eaten = 0;
    let trail: { x: number; y: number; t: number }[] = [];
    let now = 0;

    const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => {
      const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
      const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
      const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
      return d1 * d2 < 0 && d3 * d4 < 0;
    };
    let down = false;
    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { down = true; trail = [{ ...canvasPoint(canvas, W, H, e), t: now }]; });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => {
      if (!down || over) return;
      const p = canvasPoint(canvas, W, H, e);
      const last = trail[trail.length - 1];
      trail.push({ ...p, t: now });
      if (!last) return;
      world.chains.forEach((ch, rope) => {
        if (!world.holding(rope)) return;
        for (let k = 0; k < ch.ps.length - 1; k++) {
          const a = ch.ps[k], b = ch.ps[k + 1];
          if (cross(last.x, last.y, p.x, p.y, a.x, a.y, b.x, b.y)) { world.cutRope(rope, k); ctx.sfx('tap'); ctx.vibrate(15); return; }
        }
      });
    });
    ctx.listen(window, 'pointerup', () => { down = false; });

    const stars = () => got.filter(Boolean).length;

    ctx.loop((dt) => {
      now += dt;
      if (!over) {
        acc += dt;
        while (acc >= STEP && !over) {
          acc -= STEP;
          world.step();
          world.stepRopes();
          const c = world.candy;
          level.stars.forEach((s, k) => {
            if (!got[k] && Math.hypot(c.x - s.x, c.y - s.y) < STAR_R + CANDY_R) { got[k] = true; ctx.sfx('good'); }
          });
          if (Math.hypot(c.x - level.frog.x, c.y - level.frog.y) < MOUTH_R) {
            over = true;
            eaten = now;
            ctx.sfx('win');
            ctx.timeout(700, () => ctx.win({ text: ctx.t('won', { s: stars() }) }));
          } else if (level.spikes.some((s) => Math.hypot(c.x - s.x, c.y - s.y) < SPIKE_R + CANDY_R) || c.y > H + 40 || c.x < -60 || c.x > W + 60) {
            over = true;
            ctx.sfx('lose');
            ctx.vibrate(100);
            ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('lost') }));
          }
        }
      }
      trail = trail.filter((p) => now - p.t < 0.15);
      draw();
    });
    // Show the level behind the "tap to start" overlay.
    draw();

    function draw() {
      g.clearRect(0, 0, W, H);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      // Stars.
      level.stars.forEach((s, k) => {
        if (got[k]) return;
        g.font = `${STAR_R * 1.6 + Math.sin(now * 4 + k) * 2}px sans-serif`;
        g.fillText('⭐', s.x, s.y);
      });
      // Spiky balls.
      for (const s of level.spikes) {
        g.fillStyle = '#8a93a0';
        g.beginPath();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2, r = k % 2 ? SPIKE_R * 0.75 : SPIKE_R * 1.3;
          if (k) g.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); else g.moveTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
        }
        g.closePath(); g.fill();
      }
      // Frog.
      const open = !over && Math.hypot(world.candy.x - level.frog.x, world.candy.y - level.frog.y) < 140;
      g.font = `${open ? 64 : 56}px sans-serif`;
      g.fillText(eaten && now - eaten < 0.5 ? '😋' : '🐸', level.frog.x, level.frog.y + 6);
      // Ropes.
      g.strokeStyle = '#c8a46a';
      g.lineWidth = 3;
      g.lineCap = 'round';
      for (const ch of world.chains) {
        for (let k = 0; k < ch.ps.length - 1; k++) {
          if (k === ch.cut) continue;
          const a = ch.ps[k], b = ch.ps[k + 1];
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
      }
      // Pins.
      for (const a of level.anchors) {
        g.fillStyle = '#6f7783';
        g.beginPath(); g.arc(a.x, a.y, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#c9d1da';
        g.beginPath(); g.arc(a.x, a.y, 3, 0, Math.PI * 2); g.fill();
      }
      // Candy.
      if (!eaten) {
        g.font = `${CANDY_R * 2.3}px sans-serif`;
        g.fillText('🍬', world.candy.x, world.candy.y);
      }
      // Swipe trail.
      if (trail.length > 1) {
        g.strokeStyle = 'rgba(255,255,255,.8)';
        g.lineWidth = 4;
        g.beginPath();
        trail.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
      }
      g.textBaseline = 'alphabetic';
      ctx.setInfo(ctx.t('status', { s: stars() }));
    }
  },
};

export default game;

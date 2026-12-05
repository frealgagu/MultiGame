import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

/** Materials, as indexes into a content's counts. */
export const GOLD = 0, GRAY = 1, LAVA = 2, WATER = 3, STONE = 4;
/** How many balls of each material: [gold, gray, lava, water, stone]. */
export type Content = number[];
export interface Tube { comps: Content[]; open: boolean[] }
export interface PinState { tubes: Tube[]; cup: Content; burnt: boolean }

const none = (): Content => [0, 0, 0, 0, 0];
const total = (c: Content) => c.reduce((a, b) => a + b, 0);

/** Lava and water turn to stone; gray balls touching gold turn gold. Returns true if lava touches gold. */
export function react(c: Content): boolean {
  if (c[LAVA] && c[WATER]) { c[STONE] += c[LAVA] + c[WATER]; c[LAVA] = c[WATER] = 0; }
  if (c[GRAY] && c[GOLD]) { c[GOLD] += c[GRAY]; c[GRAY] = 0; }
  return c[LAVA] > 0 && c[GOLD] > 0;
}

const clone = (s: PinState): PinState => ({ tubes: s.tubes.map((t) => ({ comps: t.comps.map((c) => c.slice()), open: t.open.slice() })), cup: s.cup.slice(), burnt: s.burnt });

/** Pulls pin `i` of tube `t` (pin i sits under compartment i; the last one opens onto the cup). */
export function pull(s: PinState, t: number, i: number): PinState {
  const out = clone(s);
  const tube = out.tubes[t];
  tube.open[i] = true;
  // Everything falls through open pins, top to bottom, reacting where it lands.
  for (let j = 0; j < tube.comps.length; j++) {
    if (!tube.open[j] || !total(tube.comps[j])) continue;
    const to = j + 1 < tube.comps.length ? tube.comps[j + 1] : out.cup;
    tube.comps[j].forEach((n, m) => (to[m] += n));
    tube.comps[j] = none();
    if (react(to)) out.burnt = true;
  }
  return out;
}

/** Won once every gold and gray ball has reached the cup, unburnt. */
export const won = (s: PinState) => !s.burnt && s.cup[GOLD] > 0 && s.tubes.every((t) => t.comps.every((c) => !c[GOLD] && !c[GRAY]));

export const closedPins = (s: PinState) => s.tubes.flatMap((t, ti) => t.open.map((o, i) => (o ? null : [ti, i] as [number, number])).filter((p): p is [number, number] => !!p));

/** A winning order of pins from this state, or null. */
export function solvePins(s: PinState, seen = new Set<string>()): [number, number][] | null {
  if (s.burnt) return null;
  if (won(s)) return [];
  const key = JSON.stringify(s);
  if (seen.has(key)) return null;
  seen.add(key);
  for (const [t, i] of closedPins(s)) {
    const rest = solvePins(pull(s, t, i), seen);
    if (rest) return [[t, i], ...rest];
  }
  return null;
}

/** How tricky a level is: first pins that already lose, and moves in the shortest win. */
export function trickiness(s: PinState): { traps: number; moves: number } {
  const traps = closedPins(s).filter(([t, i]) => !solvePins(pull(s, t, i))).length;
  // Shortest win by breadth-first search over states.
  let layer = [s], moves = 0;
  const seen = new Set([JSON.stringify(s)]);
  while (layer.length && moves < 20) {
    moves++;
    const next: PinState[] = [];
    for (const cur of layer) for (const [t, i] of closedPins(cur)) {
      const n = pull(cur, t, i);
      if (n.burnt) continue;
      if (won(n)) return { traps, moves };
      const key = JSON.stringify(n);
      if (!seen.has(key)) { seen.add(key); next.push(n); }
    }
    layer = next;
  }
  return { traps, moves: 99 };
}

export function makePins(rng: Rng, d: number): PinState {
  const tubesN = d < 0.3 ? 2 : d < 0.65 ? rng.int(2, 3) : 3;
  const wantTraps = 1 + Math.round(d * 2), wantMoves = 2 + Math.round(d * 3);
  let best: PinState | null = null, bestScore = -1;
  for (let attempt = 0; attempt < 400; attempt++) {
    const tubes: Tube[] = Array.from({ length: tubesN }, () => {
      const k = rng.int(2, 2 + Math.round(d * 1.6));
      const comps = Array.from({ length: k }, () => {
        const c = none();
        const m = rng.pick([GOLD, GOLD, GRAY, LAVA, LAVA, WATER, WATER, -1]);
        if (m >= 0) c[m] = rng.int(3, 6);
        return c;
      });
      return { comps, open: comps.map(() => false) };
    });
    const s: PinState = { tubes, cup: none(), burnt: false };
    const all = tubes.flatMap((t) => t.comps);
    if (!all.some((c) => c[GOLD]) || (d > 0.1 && !all.some((c) => c[LAVA]))) continue;
    if (all.filter((c) => total(c)).length < tubesN + 1 || tubes.some((t) => t.comps.every((c) => !total(c)))) continue;
    if (!solvePins(s)) continue;
    const { traps, moves } = trickiness(s);
    const score = Math.min(traps, wantTraps) + Math.min(moves, wantMoves);
    if (score > bestScore) { best = s; bestScore = score; }
    if (traps >= wantTraps && moves >= wantMoves) break;
  }
  return best!;
}

const W = 400, H = 640;
const COLORS = ['#ffc93c', '#9aa0a6', '#ff5a1f', '#3fa9f5', '#6b5d52'];
const BALL = 8.5;

const game: GameDef = {
  id: 'pull-pins',
  icon: '📍',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Pull the Pins', desc: 'Pull the pins in the right order to fill the cup with gold', help: 'Tap a pin to pull it out, and whatever was above it falls. Get every gold ball into the cup at the bottom.\nLava burns gold, so keep them apart. Water and lava turn into harmless stone, and gray balls that touch gold turn into gold too.', status: 'Pins left: {n}', burn: 'The lava touched the gold' },
    es: { name: 'Saca los pasadores', desc: 'Saca los pasadores en el orden correcto para llenar la copa de oro', help: 'Toca un pasador para sacarlo, y lo que estaba encima cae. Lleva todas las bolas de oro a la copa de abajo.\nLa lava quema el oro, así que mantenlos separados. El agua y la lava se convierten en piedra inofensiva, y las bolas grises que tocan oro también se vuelven de oro.', status: 'Pasadores: {n}', burn: 'La lava tocó el oro' },
    fr: { name: 'Tire les goupilles', desc: 'Retirez les goupilles dans le bon ordre pour remplir la coupe d’or', help: 'Touchez une goupille pour la retirer : ce qui était au-dessus tombe. Amenez toutes les billes d’or dans la coupe en bas.\nLa lave brûle l’or, gardez-les séparés. L’eau et la lave deviennent de la pierre inoffensive, et les billes grises qui touchent l’or deviennent dorées.', status: 'Goupilles : {n}', burn: 'La lave a touché l’or' },
    pt: { name: 'Puxe os pinos', desc: 'Puxe os pinos na ordem certa para encher a taça de ouro', help: 'Toque num pino para puxá-lo, e o que estava em cima cai. Leve todas as bolas de ouro até a taça lá embaixo.\nA lava queima o ouro, então mantenha-os separados. Água e lava viram pedra inofensiva, e bolas cinza que tocam o ouro também viram ouro.', status: 'Pinos: {n}', burn: 'A lava tocou o ouro' },
  },
  start(ctx) {
    let state = makePins(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    let over = false, now = 0, hint: [number, number] | null = null, hintAt = 0;
    // Pins being pulled out, and what is falling, for the animation.
    const pulling: { t: number; i: number; at: number }[] = [];
    let falling: { x: number; from: number; to: number; c: Content; w: number; at: number }[] = [];
    let shown = state;

    const n = state.tubes.length;
    const tubeW = Math.min(110, (W - 60) / n - 24);
    const top = 50, bottom = 460;
    const tubeX = (t: number) => W / 2 + (t - (n - 1) / 2) * (tubeW + 34) - tubeW / 2 - 8;
    const compH = (t: number) => (bottom - top) / state.tubes[t].comps.length;
    const pinY = (t: number, i: number) => top + compH(t) * (i + 1);
    const cup = { x: W / 2 - 70, y: 540, w: 140, h: 80 };

    function drawBalls(c: Content, x: number, w: number, yBottom: number, alpha = 1) {
      const per = Math.max(1, Math.floor((w - 4) / (BALL * 2)));
      let k = 0;
      g.globalAlpha = alpha;
      for (const m of [STONE, WATER, LAVA, GRAY, GOLD]) for (let q = 0; q < c[m]; q++, k++) {
        const col = k % per, row = Math.floor(k / per);
        const bx = x + (w - per * BALL * 2) / 2 + BALL + col * BALL * 2 + (row % 2 ? BALL * 0.5 : 0);
        const by = yBottom - BALL - row * BALL * 1.75;
        g.beginPath();
        g.arc(Math.min(bx, x + w - BALL), by, BALL - 0.5, 0, Math.PI * 2);
        g.fillStyle = COLORS[m];
        if (m === LAVA) { g.shadowColor = '#ff8a00'; g.shadowBlur = 8; }
        g.fill();
        g.shadowBlur = 0;
        if (m === GOLD) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(Math.min(bx, x + w - BALL) - 2.5, by - 2.5, 2.4, 0, Math.PI * 2); g.fill(); }
      }
      g.globalAlpha = 1;
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      // Funnel from every tube to the cup.
      g.strokeStyle = 'rgba(150,160,180,.45)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(tubeX(0) - 6, bottom + 6); g.lineTo(cup.x + 10, cup.y - 18);
      g.moveTo(tubeX(n - 1) + tubeW + 6, bottom + 6); g.lineTo(cup.x + cup.w - 10, cup.y - 18);
      g.stroke();
      state.tubes.forEach((tube, t) => {
        const x = tubeX(t);
        g.fillStyle = 'rgba(150,170,200,.10)';
        g.fillRect(x, top, tubeW, bottom - top);
        g.strokeStyle = 'rgba(150,170,200,.55)';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom + 6); g.moveTo(x + tubeW, top); g.lineTo(x + tubeW, bottom + 6); g.stroke();
        shown.tubes[t].comps.forEach((c, i) => drawBalls(c, x, tubeW, pinY(t, i) - 6));
        // Pins: a bar across the tube with a ring on the right.
        tube.open.forEach((open, i) => {
          const p = pulling.find((q) => q.t === t && q.i === i);
          const slide = p ? Math.min(1, (now - p.at) / 0.25) : open ? 1 : 0;
          if (slide >= 1) return;
          const y = pinY(t, i), dx = slide * (tubeW + 30);
          const glow = hint && hint[0] === t && hint[1] === i && now - hintAt < 2 && Math.floor((now - hintAt) * 4) % 2 === 0;
          g.globalAlpha = 1 - slide;
          g.fillStyle = glow ? '#3ddc84' : '#c9ced6';
          g.fillRect(x - 4 + dx, y - 4, tubeW + 10, 8);
          g.beginPath(); g.arc(x + tubeW + 16 + dx, y, 10, 0, Math.PI * 2);
          g.lineWidth = 5; g.strokeStyle = glow ? '#3ddc84' : '#c9ced6'; g.stroke();
          g.globalAlpha = 1;
        });
      });
      // Falling balls.
      for (const f of falling) {
        const k = Math.min(1, (now - f.at) / 0.35);
        drawBalls(f.c, f.x, f.w, f.from + (f.to - f.from) * k * k);
      }
      // Cup.
      g.fillStyle = 'rgba(255,201,60,.10)';
      g.beginPath();
      g.moveTo(cup.x, cup.y); g.lineTo(cup.x + 14, cup.y + cup.h); g.lineTo(cup.x + cup.w - 14, cup.y + cup.h); g.lineTo(cup.x + cup.w, cup.y);
      g.fill();
      g.strokeStyle = '#ffc93c'; g.lineWidth = 4; g.stroke();
      drawBalls(shown.cup, cup.x + 14, cup.w - 28, cup.y + cup.h - 3);
      if (state.burnt) {
        g.fillStyle = 'rgba(255,90,31,.25)';
        g.fillRect(0, 0, W, H);
      }
    }

    function info() { ctx.setInfo(ctx.t('status', { n: closedPins(state).length })); }

    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (over || falling.length) return;
      const p = canvasPoint(canvas, W, H, e);
      let best: [number, number] | null = null, bd = 26;
      for (const [t, i] of closedPins(state)) {
        const x = tubeX(t);
        if (p.x < x - 10 || p.x > x + tubeW + 34) continue;
        const dd = Math.abs(p.y - pinY(t, i));
        if (dd < bd) { bd = dd; best = [t, i]; }
      }
      if (!best) return;
      const [t, i] = best;
      const before = state;
      state = pull(state, t, i);
      pulling.push({ t, i, at: now });
      hint = null;
      ctx.sfx('tap');
      ctx.vibrate(10);
      // Whatever left a compartment falls to where it ends up.
      const x = tubeX(t);
      falling = [];
      before.tubes[t].comps.forEach((c, j) => {
        if (!total(c) || total(state.tubes[t].comps[j])) return;
        let to = j;
        while (to < before.tubes[t].comps.length && state.tubes[t].open[to]) to++;
        const toY = to >= before.tubes[t].comps.length ? cup.y + cup.h - 3 : pinY(t, to) - 6;
        falling.push({ x, w: tubeW, from: pinY(t, j) - 6, to: toY, c, at: now + 0.12 });
      });
      // Keep showing the old contents of the source compartments until the fall ends.
      shown = clone(before);
      falling.forEach((f) => { const j = before.tubes[t].comps.findIndex((c) => c === f.c); if (j >= 0) shown.tubes[t].comps[j] = none(); });
      info();
      ctx.timeout(falling.length ? 500 : 150, () => {
        falling = [];
        shown = state;
        if (state.burnt) {
          over = true;
          ctx.sfx('lose');
          ctx.vibrate(120);
          ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('burn') }));
        } else if (won(state)) {
          over = true;
          ctx.sfx('win');
          ctx.timeout(600, () => ctx.win());
        }
      });
    });

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over || falling.length) return;
      const plan = solvePins(state);
      if (!plan?.length) return;
      hint = plan[0];
      hintAt = now;
      ctx.sfx('pop');
    });

    ctx.loop((dt) => { now += dt; draw(); });
    draw();
    info();
  },
};

export default game;

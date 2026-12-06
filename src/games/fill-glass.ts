import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
const TAP_X = W / 2, TAP_Y = 70;
const GLASS_H = 200, BASE_Y = 520;
/** Seconds water takes to fall from the tap into the glass. */
const FALL = 0.35;

/** Width of the inside of the glass at height t (0 bottom, 1 rim). */
const SHAPES: ((t: number) => number)[] = [
  () => 90,
  (t) => 60 + 70 * t,
  (t) => 120 - 60 * t,
  (t) => 50 + 90 * Math.sqrt(t),
  (t) => 110 - 50 * Math.sin(t * Math.PI),
];

export interface Glass { shape: number; low: number; high: number; speed: number }

/** Share of the glass's volume below height t. */
export function volumeAt(shape: number, t: number): number {
  const f = SHAPES[shape];
  const steps = 60;
  let total = 0, upto = 0;
  for (let k = 0; k < steps; k++) {
    const w = f((k + 0.5) / steps);
    total += w;
    if ((k + 1) / steps <= t) upto += w;
    else if (k / steps < t) upto += w * (t * steps - k);
  }
  return upto / total;
}

/** Height reached by a share v of the volume. */
export function heightOf(shape: number, v: number): number {
  let lo = 0, hi = 1;
  for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (volumeAt(shape, mid) < v) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** Water per second when you start pouring (it grows the longer you hold). */
export const pourRate = (d: number) => 0.16 + d * 0.12;

export function makeGlasses(rng: Rng, d: number): Glass[] {
  const count = Math.round(3 + d * 3);
  const band = 0.16 - d * 0.1;
  return Array.from({ length: count }, () => {
    const mid = 0.45 + rng.next() * 0.35;
    const moving = d >= 0.55 && rng.chance(0.3 + d * 0.5);
    const shape = d < 0.25 ? 0 : rng.int(0, SHAPES.length - 1);
    let speed = moving ? 22 + d * 30 : 0;
    // A moving glass must stay under the tap long enough to fill it, with room to spare.
    const need = volumeAt(shape, mid) * 1.5;
    const pour = (secs: number) => pourRate(d) * (secs + 0.45 * secs * secs);
    while (speed > 8 && pour((SHAPES[shape](1) - 12) / speed) < need) speed -= 2;
    if (speed <= 8) speed = 0;
    return { shape, low: mid - band / 2, high: mid + band / 2, speed: Math.max(0, speed) };
  });
}

const game: GameDef = {
  id: 'fill-glass',
  icon: '🥤',
  category: 'arcade',
  mode: 'levels',
  strings: {
    en: { name: 'Fill the Glass', desc: 'Pour until the water is between the lines', help: 'Hold your finger down to pour and let go to stop. The water keeps falling for a moment after you let go, and the stream gets stronger the longer you hold.\nFill every glass up to the space between the two lines: not less, not more. On harder levels the glasses move along the belt, so fill them while they pass under the tap.', status: 'Glass {a}/{b}', spilled: 'Too much water!', short: 'The glass left half empty' },
    es: { name: 'Llena el vaso', desc: 'Sirve hasta que el agua quede entre las líneas', help: 'Mantén el dedo para servir y suelta para parar. El agua sigue cayendo un momento después de soltar, y el chorro se hace más fuerte cuanto más tiempo sostienes.\nLlena cada vaso hasta el espacio entre las dos líneas: ni menos, ni más. En los niveles difíciles los vasos se mueven por la cinta, así que llénalos mientras pasan bajo el grifo.', status: 'Vaso {a}/{b}', spilled: '¡Demasiada agua!', short: 'El vaso se fue medio vacío' },
    fr: { name: 'Remplis le verre', desc: 'Versez jusqu’à ce que l’eau soit entre les lignes', help: 'Gardez le doigt appuyé pour verser et relâchez pour arrêter. L’eau continue de tomber un instant après, et le jet devient plus fort plus vous appuyez longtemps.\nRemplissez chaque verre jusqu’à l’espace entre les deux lignes : ni moins, ni plus. Aux niveaux difficiles, les verres avancent sur le tapis : remplissez-les pendant qu’ils passent sous le robinet.', status: 'Verre {a}/{b}', spilled: 'Trop d’eau !', short: 'Le verre est parti à moitié vide' },
    pt: { name: 'Encha o copo', desc: 'Sirva até a água ficar entre as linhas', help: 'Segure o dedo para servir e solte para parar. A água continua caindo um instante depois de soltar, e o jato fica mais forte quanto mais tempo você segura.\nEncha cada copo até o espaço entre as duas linhas: nem menos, nem mais. Nos níveis difíceis os copos andam pela esteira, então encha-os enquanto passam sob a torneira.', status: 'Copo {a}/{b}', spilled: 'Água demais!', short: 'O copo saiu meio vazio' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const glasses = makeGlasses(ctx.rng, d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    let index = 0, over = false;
    let vol = 0, x = TAP_X, holding = false, held = 0, idle = 0, leaving = 0;
    // Water on its way down: [time it left the tap, amount].
    const falling: { at: number; v: number }[] = [];
    let t = 0;
    const rate = pourRate(d);

    const reset = () => {
      const gl = glasses[Math.min(index, glasses.length - 1)];
      vol = 0; held = 0; idle = 0; leaving = 0; falling.length = 0;
      x = gl.speed ? W + 80 : TAP_X;
    };
    reset();
    ctx.listen(canvas, 'pointerdown', () => { if (!over && !leaving) holding = true; });
    ctx.listen(window, 'pointerup', () => { holding = false; held = 0; });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { if (e.key === ' ' && !over && !leaving) { e.preventDefault(); holding = true; } });
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => { if (e.key === ' ') { holding = false; held = 0; } });

    const fail = (key: string) => {
      over = true; holding = false;
      ctx.sfx('bad'); ctx.vibrate(120);
      ctx.timeout(700, () => ctx.gameOver({ text: ctx.t(key) }));
    };

    ctx.loop((dt) => {
      t += dt;
      const gl = glasses[Math.min(index, glasses.length - 1)];
      const half = SHAPES[gl.shape](1) / 2;
      if (!over) {
        if (gl.speed && !leaving) x -= gl.speed * dt;
        if (leaving) x -= 420 * dt;
        if (holding) { held += dt; falling.push({ at: t, v: rate * (1 + held * 0.9) * dt }); idle = 0; } else idle += dt;
        // Water lands in the glass only if the glass is under the tap.
        while (falling.length && t - falling[0].at >= FALL) {
          const drop = falling.shift()!;
          if (Math.abs(x - TAP_X) < half - 6) vol += drop.v;
        }
        const level = heightOf(gl.shape, Math.min(1, vol));
        if (level > gl.high) fail('spilled');
        else if (!leaving) {
          const done = level >= gl.low && !holding && !falling.length && idle > 0.6;
          const gone = gl.speed && x < TAP_X - half - 20 && !falling.length;
          if (done || gone) {
            if (level < gl.low) fail('short');
            else { leaving = 1; ctx.sfx('good'); }
          }
        }
        if (leaving && x < -120) {
          index++;
          if (index >= glasses.length) { over = true; ctx.sfx('win'); ctx.timeout(300, () => ctx.win()); }
          else reset();
        }
      }

      g.fillStyle = '#20263d';
      g.fillRect(0, 0, W, H);
      // Belt.
      g.fillStyle = '#3a4160';
      g.fillRect(0, BASE_Y + 4, W, 22);
      g.fillStyle = '#4d5678';
      for (let k = -1; k < W / 30 + 1; k++) g.fillRect(((k * 30 - (t * (gl.speed || 0)) % 30) + 30) % (W + 30) - 30, BASE_Y + 10, 14, 10);
      // Tap.
      g.fillStyle = '#b8c0d8';
      g.fillRect(TAP_X - 60, TAP_Y - 40, 70, 22);
      g.fillRect(TAP_X - 12, TAP_Y - 30, 24, 30);
      g.fillStyle = '#8a93b0';
      g.fillRect(TAP_X - 16, TAP_Y - 2, 32, 8);
      // Falling water.
      g.fillStyle = '#4aa8ff';
      for (const drop of falling) {
        const y = TAP_Y + 6 + ((t - drop.at) / FALL) * (BASE_Y - GLASS_H * 0.2 - TAP_Y);
        const w = Math.min(18, 4 + drop.v * 600);
        g.fillRect(TAP_X - w / 2, y, w, 14);
      }
      // Glass.
      if (index < glasses.length) {
        const f = SHAPES[gl.shape];
        const level = heightOf(gl.shape, Math.min(1, vol));
        g.save();
        g.translate(x, BASE_Y);
        const edge = (side: number) => { for (let k = 0; k <= 20; k++) { const tt = k / 20; g.lineTo((side * f(tt)) / 2, -tt * GLASS_H); } };
        // Water.
        if (level > 0) {
          g.fillStyle = 'rgba(74,168,255,0.85)';
          g.beginPath(); g.moveTo(0, 0);
          for (let k = 0; k <= 20; k++) { const tt = (k / 20) * level; g.lineTo(f(tt) / 2, -tt * GLASS_H); }
          for (let k = 20; k >= 0; k--) { const tt = (k / 20) * level; g.lineTo(-f(tt) / 2, -tt * GLASS_H); }
          g.closePath(); g.fill();
        }
        // Lines.
        g.setLineDash([6, 5]); g.lineWidth = 2;
        for (const [hgt, col] of [[gl.low, '#3ddc84'], [gl.high, '#ff5c6c']] as const) {
          g.strokeStyle = col;
          g.beginPath(); g.moveTo(-f(hgt) / 2 - 8, -hgt * GLASS_H); g.lineTo(f(hgt) / 2 + 8, -hgt * GLASS_H); g.stroke();
        }
        g.setLineDash([]);
        g.strokeStyle = 'rgba(230,240,255,0.9)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(-f(1) / 2, -GLASS_H); edge(-1); g.stroke();
        g.beginPath(); g.moveTo(f(1) / 2, -GLASS_H); edge(1); g.stroke();
        g.beginPath(); g.moveTo(-f(0) / 2, 0); g.lineTo(f(0) / 2, 0); g.stroke();
        g.restore();
      }
      ctx.setInfo(ctx.t('status', { a: Math.min(index + 1, glasses.length), b: glasses.length }));
    });
  },
};

export default game;

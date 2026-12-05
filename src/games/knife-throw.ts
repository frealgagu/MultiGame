import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
const CX = 200, CY = 200, R = 72;
const KNIFE = 64;
/** Closest two knives can be on the log, in radians. */
export const GAP = 0.2;

export interface Spin { base: number; wobble: number; period: number; flip: boolean }

/** The log's angle at time t. */
export function logAngle(s: Spin, t: number): number {
  let a = s.base * t + s.wobble * Math.sin((t * Math.PI * 2) / s.period) * s.period * 0.25;
  // Harder logs stop and turn back now and then.
  if (s.flip) a = s.base * s.period * 0.4 * Math.sin((t * Math.PI * 2) / (s.period * 1.6)) + a * 0.35;
  return a;
}

const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
export const angleGap = (a: number, b: number) => { const d = Math.abs(norm(a) - norm(b)); return Math.min(d, Math.PI * 2 - d); };

export function makeLog(rng: Rng, d: number): { spin: Spin; stuck: number[]; apples: number[]; knives: number } {
  const dir = rng.chance(0.5) ? 1 : -1;
  const spin: Spin = { base: dir * (1.4 + d * 1.8), wobble: d < 0.3 ? 0 : (0.5 + d) * dir, period: 2 + rng.next() * 2, flip: d > 0.6 && rng.chance(0.6) };
  const stuck: number[] = [];
  const want = Math.round(d * 5 + rng.int(0, 1));
  while (stuck.length < want) {
    const a = rng.next() * Math.PI * 2;
    if (stuck.every((s) => angleGap(s, a) > GAP * 3)) stuck.push(a);
  }
  const apples: number[] = [];
  for (let k = 0; k < 2; k++) {
    const a = rng.next() * Math.PI * 2;
    if ([...stuck, ...apples].every((s) => angleGap(s, a) > GAP * 2)) apples.push(a);
  }
  // Enough room is always left for every knife.
  const knives = Math.min(Math.round(5 + d * 8), Math.floor((Math.PI * 2) / (GAP * 1.6)) - stuck.length);
  return { spin, stuck, apples, knives };
}

const game: GameDef = {
  id: 'knife-throw',
  icon: '🗡️',
  category: 'arcade',
  mode: 'levels',
  strings: {
    en: { name: 'Knife Throw', desc: 'Throw every knife into the spinning log without hitting another', help: 'Tap anywhere to throw a knife at the spinning log. It sticks in the wood and spins with it.\nThrow all your knives to break the log and finish the level. If a knife hits another knife, you lose. Hitting an 🍎 on the way is a bonus.', status: 'Knives: {k} · 🍎 {a}', hit: 'Your knife hit another one' },
    es: { name: 'Lanza cuchillos', desc: 'Clava todos los cuchillos en el tronco que gira sin tocar otro', help: 'Toca en cualquier parte para lanzar un cuchillo al tronco que gira. Se clava en la madera y gira con él.\nLanza todos tus cuchillos para romper el tronco y superar el nivel. Si un cuchillo choca con otro, pierdes. Darle a una 🍎 por el camino es un premio.', status: 'Cuchillos: {k} · 🍎 {a}', hit: 'Tu cuchillo chocó con otro' },
    fr: { name: 'Lancer de couteaux', desc: 'Plantez tous les couteaux dans la bûche qui tourne sans en toucher un autre', help: 'Touchez n’importe où pour lancer un couteau sur la bûche qui tourne. Il se plante dans le bois et tourne avec elle.\nLancez tous vos couteaux pour casser la bûche et réussir le niveau. Si un couteau touche un autre couteau, vous perdez. Toucher une 🍎 au passage est un bonus.', status: 'Couteaux : {k} · 🍎 {a}', hit: 'Votre couteau a touché un autre' },
    pt: { name: 'Lance facas', desc: 'Crave todas as facas no tronco que gira sem acertar outra', help: 'Toque em qualquer lugar para lançar uma faca no tronco que gira. Ela se crava na madeira e gira com ele.\nLance todas as suas facas para quebrar o tronco e passar de nível. Se uma faca bater em outra, você perde. Acertar uma 🍎 no caminho é um bônus.', status: 'Facas: {k} · 🍎 {a}', hit: 'Sua faca bateu em outra' },
  },
  start(ctx) {
    const { spin, stuck: start, apples: appleStart, knives } = makeLog(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    // Knives in the log, as angles on the log (0 = pointing right when the log is at angle 0).
    const stuck = start.map((a) => ({ a, mine: false }));
    let apples = appleStart.slice();
    let left = knives, got = 0;
    let flying: { y: number } | null = null;
    let bounce: { x: number; y: number; vx: number; vy: number; a: number } | null = null;
    let t = 0, over = false, broke = -1;
    const throwY = H - 90;

    const shoot = () => {
      if (over || flying || left <= 0) return;
      flying = { y: throwY };
      left--;
      ctx.sfx('tap');
    };
    ctx.listen(canvas, 'pointerdown', shoot);
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); shoot(); } });

    const drawKnife = (x: number, y: number, ang: number, ghost = false) => {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.globalAlpha = ghost ? 0.35 : 1;
      // Blade from the tip (0,0) outwards along +x, handle at the end.
      g.fillStyle = '#d9dee5';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(KNIFE * 0.55, -5); g.lineTo(KNIFE * 0.55, 5); g.closePath(); g.fill();
      g.fillStyle = '#6b4a2b';
      g.fillRect(KNIFE * 0.55, -4.5, KNIFE * 0.45, 9);
      g.restore();
    };

    ctx.loop((dt) => {
      if (!over || broke >= 0) t += dt;
      const rot = logAngle(spin, t);
      if (flying && !over) {
        flying.y -= 1700 * dt;
        if (flying.y <= CY + R) {
          // The knife hits the bottom of the log: that spot on the log is straight down, less the log's turn.
          const at = Math.PI / 2 - rot;
          if (stuck.some((s) => angleGap(s.a, at) < GAP)) {
            over = true;
            bounce = { x: CX, y: CY + R, vx: 140, vy: 260, a: -Math.PI / 2 };
            flying = null;
            ctx.sfx('bad');
            ctx.vibrate(120);
            ctx.timeout(900, () => ctx.gameOver({ text: ctx.t('hit') }));
          } else {
            stuck.push({ a: at, mine: true });
            flying = null;
            ctx.sfx('pop');
            ctx.vibrate(15);
            const before = apples.length;
            apples = apples.filter((p) => angleGap(p, at) > GAP);
            if (apples.length < before) { got++; ctx.sfx('good'); }
            if (!left) {
              over = true;
              broke = t;
              ctx.sfx('win');
              ctx.timeout(900, () => ctx.win({ text: ctx.t('status', { k: knives, a: got }) }));
            }
          }
        }
      }
      if (bounce) { bounce.x += bounce.vx * dt; bounce.y += bounce.vy * dt; bounce.vy += 900 * dt; bounce.a += 9 * dt; }

      g.clearRect(0, 0, W, H);
      // Log (flies apart when broken).
      const parts = broke >= 0 ? Math.min(1, (t - broke) * 1.5) : 0;
      for (let k = 0; k < (broke >= 0 ? 4 : 1); k++) {
        const off = parts * 120;
        const ox = broke >= 0 ? Math.cos(k * Math.PI / 2 + 0.6) * off : 0, oy = broke >= 0 ? Math.sin(k * Math.PI / 2 + 0.6) * off : 0;
        g.save();
        g.translate(CX + ox, CY + oy);
        g.rotate(rot);
        g.globalAlpha = 1 - parts * 0.8;
        g.beginPath();
        if (broke >= 0) { g.moveTo(0, 0); g.arc(0, 0, R, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2); g.closePath(); } else g.arc(0, 0, R, 0, Math.PI * 2);
        g.fillStyle = '#b07a45'; g.fill();
        g.strokeStyle = '#8a5a2e'; g.lineWidth = 3;
        for (const rr of [R * 0.35, R * 0.62, R * 0.88]) { g.beginPath(); g.arc(0, 0, rr, (k * Math.PI) / 2, broke >= 0 ? ((k + 1) * Math.PI) / 2 : Math.PI * 2); g.stroke(); }
        g.restore();
      }
      // Stuck knives and apples turn with the log.
      if (broke < 0) {
        for (const s of stuck) {
          const a = s.a + rot;
          drawKnife(CX + Math.cos(a) * (R - 10), CY + Math.sin(a) * (R - 10), a);
        }
        g.font = '30px sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const p of apples) {
          const a = p + rot;
          g.fillText('🍎', CX + Math.cos(a) * (R + 16), CY + Math.sin(a) * (R + 16));
        }
        g.textBaseline = 'alphabetic';
      }
      if (flying) drawKnife(CX, flying.y, Math.PI / 2);
      else if (!over && left > 0) drawKnife(CX, throwY, Math.PI / 2);
      if (bounce) drawKnife(bounce.x, bounce.y, bounce.a);
      // Knives left.
      for (let k = 0; k < knives; k++) {
        g.globalAlpha = k < left ? 1 : 0.25;
        g.fillStyle = '#d9dee5';
        g.fillRect(24, H - 30 - k * 22, 6, 14);
        g.fillStyle = '#6b4a2b';
        g.fillRect(23, H - 16 - k * 22, 8, 8);
      }
      g.globalAlpha = 1;
      ctx.setInfo(ctx.t('status', { k: left, a: got }));
    });
  },
};

export default game;

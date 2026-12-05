import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

const FRUITS = ['🍉', '🍊', '🍎', '🍋', '🍑', '🍍', '🥝', '🍐', '🥭', '🍓'];

interface Thing { x: number; y: number; vx: number; vy: number; r: number; emoji: string; bomb: boolean; spin: number; a: number }
interface Half { x: number; y: number; vx: number; vy: number; r: number; emoji: string; side: number; a: number; t: number }

/** Distance from point p to the segment a–b. */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

const game: GameDef = {
  id: 'fruit-slice',
  icon: '🔪',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Fruit Slice', desc: 'Swipe to slice the fruit, but not the bombs', help: 'Fruit flies up from below: swipe across it to slice it. Slicing several with one swipe gives bonus points.\nEvery fruit that falls without being sliced costs a life, and you have three. Slicing a bomb 💣 ends the game.', status: 'Score: {s} · Lives: {l}' },
    es: { name: 'Corta frutas', desc: 'Desliza para cortar las frutas, pero no las bombas', help: 'Las frutas salen volando desde abajo: desliza el dedo sobre ellas para cortarlas. Cortar varias de un solo trazo da puntos extra.\nCada fruta que cae sin cortar te quita una vida, y tienes tres. Si cortas una bomba 💣 se acaba la partida.', status: 'Puntos: {s} · Vidas: {l}' },
    fr: { name: 'Coupe-fruits', desc: 'Glissez pour couper les fruits, pas les bombes', help: 'Les fruits jaillissent du bas : glissez le doigt dessus pour les couper. En couper plusieurs d’un seul geste donne des points en plus.\nChaque fruit qui retombe sans être coupé coûte une vie, et vous en avez trois. Couper une bombe 💣 termine la partie.', status: 'Score : {s} · Vies : {l}' },
    pt: { name: 'Corta frutas', desc: 'Deslize para cortar as frutas, mas não as bombas', help: 'As frutas saem voando de baixo: deslize o dedo sobre elas para cortá-las. Cortar várias de uma vez dá pontos extras.\nCada fruta que cai sem ser cortada tira uma vida, e você tem três. Cortar uma bomba 💣 acaba o jogo.', status: 'Pontos: {s} · Vidas: {l}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    let things: Thing[] = [];
    let halves: Half[] = [];
    let trail: { x: number; y: number; t: number }[] = [];
    let score = 0, lives = 3, time = 0, nextWave = 0.8;
    let over = false;
    let swipeCount = 0;
    const gravity = 520;

    const launch = () => {
      const level = Math.min(1, time / 120);
      const count = 1 + ctx.rng.int(0, 1 + Math.floor(level * 3));
      for (let k = 0; k < count; k++) {
        const bomb = time > 8 && ctx.rng.chance(0.12 + 0.12 * level);
        const x = 60 + ctx.rng.next() * (W - 120);
        things.push({
          x, y: H + 30, vx: (W / 2 - x) * (0.3 + ctx.rng.next() * 0.5), vy: -(560 + ctx.rng.next() * 180),
          r: 26, emoji: bomb ? '💣' : ctx.rng.pick(FRUITS), bomb, spin: (ctx.rng.next() - 0.5) * 6, a: 0,
        });
      }
      nextWave = time + Math.max(0.7, 1.9 - level * 1.1) + ctx.rng.next() * 0.5;
    };

    canvas.style.touchAction = 'none';
    let down = false;
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { down = true; swipeCount = 0; const p = canvasPoint(canvas, W, H, e); trail = [{ ...p, t: time }]; });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => {
      if (!down || over) return;
      const p = canvasPoint(canvas, W, H, e);
      const last = trail[trail.length - 1];
      trail.push({ ...p, t: time });
      if (!last) return;
      for (const t of things.slice()) {
        if (segDist(t.x, t.y, last.x, last.y, p.x, p.y) > t.r) continue;
        things.splice(things.indexOf(t), 1);
        if (t.bomb) {
          over = true;
          ctx.sfx('lose');
          ctx.vibrate(200);
          ctx.timeout(600, () => ctx.gameOver({ score }));
          return;
        }
        swipeCount++;
        score += swipeCount >= 3 ? 3 : 1;
        ctx.sfx('pop');
        const ang = Math.atan2(p.y - last.y, p.x - last.x);
        for (const side of [-1, 1]) halves.push({ x: t.x, y: t.y, vx: t.vx + Math.cos(ang + Math.PI / 2) * side * 90, vy: t.vy * 0.4, r: t.r, emoji: t.emoji, side, a: t.a, t: 0 });
      }
    });
    ctx.listen(window, 'pointerup', () => { down = false; });

    ctx.loop((dt) => {
      time += dt;
      if (!over) {
        if (time >= nextWave) launch();
        for (const t of things) { t.vy += gravity * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.spin * dt; }
        for (const t of things.filter((x) => x.y > H + 60 && x.vy > 0)) {
          things.splice(things.indexOf(t), 1);
          if (!t.bomb) {
            lives--;
            ctx.sfx('bad');
            ctx.vibrate(60);
            if (lives <= 0) { over = true; ctx.gameOver({ score }); }
          }
        }
      }
      for (const hf of halves) { hf.vy += gravity * dt; hf.x += hf.vx * dt; hf.y += hf.vy * dt; hf.a += hf.side * 3 * dt; hf.t += dt; }
      halves = halves.filter((hf) => hf.y < H + 80);
      trail = trail.filter((p) => time - p.t < 0.15);

      g.clearRect(0, 0, W, H);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const hf of halves) {
        g.save();
        g.translate(hf.x, hf.y);
        g.rotate(hf.a);
        g.beginPath();
        g.rect(hf.side < 0 ? -hf.r * 1.5 : 0, -hf.r * 1.5, hf.r * 1.5, hf.r * 3);
        g.clip();
        g.globalAlpha = Math.max(0, 1 - hf.t);
        g.font = `${hf.r * 1.9}px sans-serif`;
        g.fillText(hf.emoji, 0, 0);
        g.restore();
      }
      for (const t of things) {
        g.save();
        g.translate(t.x, t.y);
        g.rotate(t.a);
        g.font = `${t.r * 1.9}px sans-serif`;
        g.fillText(t.emoji, 0, 0);
        g.restore();
      }
      if (trail.length > 1) {
        g.strokeStyle = cssVar('--text');
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.lineWidth = 5;
        g.beginPath();
        trail.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
      }
      g.textBaseline = 'alphabetic';
      ctx.setInfo(ctx.t('status', { s: score, l: '❤️'.repeat(Math.max(0, lives)) || '0' }));
    });
  },
};

export default game;

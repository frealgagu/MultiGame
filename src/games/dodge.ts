import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

interface Rock { x: number; y: number; r: number; vy: number; spin: number; star: boolean }

const game: GameDef = {
  id: 'dodge',
  icon: '☄️',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Meteor Dodge', desc: 'Dodge the falling meteors', help: 'Drag your finger left and right (or use the arrow keys) to move the ship.\nDodge the meteors: they fall faster and faster. Catch the stars for 5 extra points. One hit and the game is over.' },
    es: { name: 'Lluvia de meteoritos', desc: 'Esquiva los meteoritos que caen', help: 'Arrastra el dedo a izquierda y derecha (o usa las flechas) para mover la nave.\nEsquiva los meteoritos: caen cada vez más rápido. Atrapa las estrellas para ganar 5 puntos extra. Un golpe y se acaba la partida.' },
    fr: { name: 'Pluie de météores', desc: 'Évitez les météores qui tombent', help: 'Faites glisser le doigt à gauche et à droite (ou utilisez les flèches) pour déplacer le vaisseau.\nÉvitez les météores : ils tombent de plus en plus vite. Attrapez les étoiles pour 5 points de plus. Un choc et la partie est finie.' },
    pt: { name: 'Chuva de meteoros', desc: 'Desvie dos meteoros que caem', help: 'Arraste o dedo para a esquerda e a direita (ou use as setas) para mover a nave.\nDesvie dos meteoros: eles caem cada vez mais rápido. Pegue as estrelas para ganhar 5 pontos extras. Uma batida e o jogo acaba.' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const rng = ctx.rng;
    const accent = cssVar('--cat-arcade');
    const ship = { x: W / 2, y: H - 50, r: 16 };
    let target = ship.x;
    let rocks: Rock[] = [];
    let score = 0, t = 0, spawn = 0, dead = false;
    const keys = new Set<string>();
    const stars = Array.from({ length: 40 }, () => ({ x: rng.int(0, W), y: rng.int(0, H), s: rng.next() * 1.5 + 0.5 }));

    const aim = (e: PointerEvent) => { target = canvasPoint(canvas, W, H, e).x; };
    ctx.listen(canvas, 'pointerdown', aim);
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch') aim(e); });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => keys.add(e.key));
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    ctx.loop((dt) => {
      if (dead) return;
      t += dt;
      const dir = keys.has('ArrowLeft') ? -1 : keys.has('ArrowRight') ? 1 : 0;
      if (dir) target = ship.x + dir * 40;
      ship.x += Math.max(-520 * dt, Math.min(520 * dt, target - ship.x));
      ship.x = Math.max(ship.r, Math.min(W - ship.r, ship.x));

      // Meteors come more often and faster as time goes by.
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.18, 0.9 - t * 0.012);
        const star = rng.chance(0.08);
        const r = star ? 13 : rng.int(10, 22);
        rocks.push({ x: rng.int(r, W - r), y: -r, r, vy: 140 + t * 4 + rng.int(0, 80), spin: rng.next() * 6, star });
      }
      for (const k of rocks) { k.y += k.vy * dt; k.spin += dt * 2; }
      for (const k of rocks) {
        if (Math.hypot(k.x - ship.x, k.y - ship.y) > k.r + ship.r * 0.75) continue;
        if (k.star) { score += 5; k.y = H + 100; ctx.sfx('good'); continue; }
        dead = true;
        ctx.sfx('lose');
        ctx.vibrate(80);
        ctx.gameOver({ score });
        return;
      }
      // One point for every meteor that falls past the ship.
      score += rocks.filter((k) => k.y >= H + k.r && !k.star).length;
      rocks = rocks.filter((k) => k.y < H + k.r);

      g.clearRect(0, 0, W, H);
      g.fillStyle = cssVar('--muted');
      for (const s of stars) {
        s.y = (s.y + s.s * 30 * dt) % H;
        g.globalAlpha = 0.5;
        g.fillRect(s.x, s.y, s.s, s.s);
      }
      g.globalAlpha = 1;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const k of rocks) {
        g.save();
        g.translate(k.x, k.y);
        g.rotate(k.spin);
        g.font = `${k.r * 2.1}px sans-serif`;
        g.fillText(k.star ? '⭐' : '🪨', 0, 0);
        g.restore();
      }
      g.fillStyle = accent;
      g.globalAlpha = 0.25;
      g.beginPath();
      g.ellipse(ship.x, ship.y + ship.r + 6, ship.r, 4, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.font = `${ship.r * 2.2}px sans-serif`;
      g.fillText('🚀', ship.x, ship.y);
      ctx.setInfo(ctx.t('score', { n: score }));
    });
  },
};

export default game;

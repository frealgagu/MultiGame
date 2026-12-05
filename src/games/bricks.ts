import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS, cssVar } from './shared';

const game: GameDef = {
  id: 'bricks',
  icon: '🧱',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Brick Breaker', desc: 'Bounce the ball and smash every brick', help: 'Drag anywhere (or use the arrow keys) to move the paddle. Tap to launch the ball.\nBreak all the bricks to reach the next wave. You have 3 lives.', status: 'Score: {s} · Lives: {l} · Wave: {w}' },
    es: { name: 'Rompeladrillos', desc: 'Rebota la bola y rompe todos los ladrillos', help: 'Arrastra en cualquier parte (o usa las flechas) para mover la pala. Toca para lanzar la bola.\nRompe todos los ladrillos para pasar a la siguiente oleada. Tienes 3 vidas.', status: 'Puntos: {s} · Vidas: {l} · Oleada: {w}' },
    fr: { name: 'Casse-briques', desc: 'Faites rebondir la balle et cassez les briques', help: "Faites glisser n'importe où (ou utilisez les flèches) pour déplacer la raquette. Touchez pour lancer la balle.\nCassez toutes les briques pour passer à la vague suivante. Vous avez 3 vies.", status: 'Score : {s} · Vies : {l} · Vague : {w}' },
    pt: { name: 'Quebra-tijolos', desc: 'Rebata a bola e quebre todos os tijolos', help: 'Arraste em qualquer lugar (ou use as setas) para mover a raquete. Toque para lançar a bola.\nQuebre todos os tijolos para ir à próxima onda. Você tem 3 vidas.', status: 'Pontos: {s} · Vidas: {l} · Onda: {w}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const text = cssVar('--text'), accent = cssVar('--cat-arcade');
    const PW = 70, PH = 10, R = 6;
    let px = W / 2, score = 0, lives = 3, wave = 1;
    let ball = { x: W / 2, y: H - 40, vx: 0, vy: 0, stuck: true };
    let bricks: { x: number; y: number; w: number; h: number; hp: number; c: string }[] = [];
    const keys = new Set<string>();

    const build = () => {
      bricks = [];
      const rows = Math.min(9, 3 + wave), cols = 8;
      const bw = (W - 20) / cols;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (wave > 2 && ctx.rng.chance(0.12)) continue;
        bricks.push({ x: 10 + c * bw + 2, y: 50 + r * 20, w: bw - 4, h: 16, hp: r < wave - 2 ? 2 : 1, c: COLORS[r % 8] });
      }
    };
    const launch = () => {
      if (!ball.stuck) return;
      const speed = 300 + wave * 25;
      const a = -Math.PI / 2 + (ctx.rng.next() - 0.5) * 0.8;
      ball = { ...ball, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, stuck: false };
    };
    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { px = canvasPoint(canvas, W, H, e).x; launch(); });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { px = canvasPoint(canvas, W, H, e).x; });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { keys.add(e.key); if (e.key === ' ' || e.key === 'ArrowUp') launch(); });
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    ctx.loop((dt) => {
      if (keys.has('ArrowLeft')) px -= 420 * dt;
      if (keys.has('ArrowRight')) px += 420 * dt;
      px = Math.max(PW / 2, Math.min(W - PW / 2, px));
      const py = H - 24;
      if (ball.stuck) { ball.x = px; ball.y = py - R - 1; }
      else {
        // Sub-steps keep the fast ball from tunnelling through bricks.
        const steps = 3;
        for (let s = 0; s < steps; s++) {
          ball.x += (ball.vx * dt) / steps;
          ball.y += (ball.vy * dt) / steps;
          if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx); }
          if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx); }
          if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy); }
          if (ball.vy > 0 && ball.y + R >= py && ball.y + R <= py + PH + 6 && Math.abs(ball.x - px) <= PW / 2 + R) {
            const hit = (ball.x - px) / (PW / 2);
            const speed = Math.hypot(ball.vx, ball.vy) * 1.01;
            const a = -Math.PI / 2 + hit * 1.05;
            ball.vx = Math.cos(a) * speed;
            ball.vy = Math.sin(a) * speed;
            ctx.sfx('tap');
          }
          for (const b of bricks) {
            if (b.hp <= 0) continue;
            const cx = Math.max(b.x, Math.min(ball.x, b.x + b.w)), cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
            if (Math.hypot(ball.x - cx, ball.y - cy) > R) continue;
            b.hp--;
            score += 10;
            ctx.sfx('pop');
            if (cx === b.x || cx === b.x + b.w) ball.vx = -ball.vx; else ball.vy = -ball.vy;
            break;
          }
        }
        bricks = bricks.filter((b) => b.hp > 0);
        if (ball.y > H + 20) {
          lives--;
          ctx.sfx('bad');
          ctx.vibrate(80);
          ball.stuck = true;
          if (lives <= 0) { ctx.gameOver({ score }); return; }
        }
        if (!bricks.length) { wave++; build(); ball.stuck = true; ctx.sfx('win'); }
      }
      g.clearRect(0, 0, W, H);
      bricks.forEach((b) => {
        g.fillStyle = b.c;
        g.globalAlpha = b.hp > 1 ? 1 : 0.85;
        g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 4); g.fill();
        if (b.hp > 1) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      });
      g.globalAlpha = 1;
      g.fillStyle = accent;
      g.beginPath(); g.roundRect(px - PW / 2, py, PW, PH, 5); g.fill();
      g.fillStyle = text;
      g.beginPath(); g.arc(ball.x, ball.y, R, 0, Math.PI * 2); g.fill();
      if (ball.stuck) {
        g.font = '16px sans-serif'; g.textAlign = 'center';
        g.fillText(ctx.t('tapToStart'), W / 2, H / 2 + 60);
      }
      ctx.setInfo(ctx.t('status', { s: score, l: lives, w: wave }));
    });
    build();
  },
};

export default game;

import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

interface Plat { x: number; y: number; w: number; vx: number; kind: 'normal' | 'moving' | 'fragile' | 'spring' }

const game: GameDef = {
  id: 'jump',
  icon: '🦘',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Sky Jump', desc: 'Bounce from platform to platform as high as you can', help: 'Your jumper bounces automatically. Hold the left or right side of the screen (or use the arrow keys) to steer.\nGoing off one edge brings you back on the other. Springs launch you higher; cracked platforms break. Do not fall!' },
    es: { name: 'Salto al cielo', desc: 'Salta de plataforma en plataforma lo más alto posible', help: 'Tu saltador rebota solo. Mantén pulsado el lado izquierdo o derecho de la pantalla (o usa las flechas) para dirigirlo.\nSi sales por un lado, apareces por el otro. Los muelles te lanzan más alto; las plataformas agrietadas se rompen. ¡No te caigas!' },
    fr: { name: 'Saut céleste', desc: 'Rebondissez de plateforme en plateforme le plus haut possible', help: "Votre sauteur rebondit tout seul. Maintenez le côté gauche ou droit de l'écran (ou utilisez les flèches) pour le diriger.\nSortir d'un côté vous fait revenir de l'autre. Les ressorts vous propulsent plus haut ; les plateformes fissurées cassent. Ne tombez pas !" },
    pt: { name: 'Salto ao céu', desc: 'Pule de plataforma em plataforma o mais alto possível', help: 'Seu saltador quica sozinho. Segure o lado esquerdo ou direito da tela (ou use as setas) para guiá-lo.\nSaindo por um lado, você volta pelo outro. Molas lançam mais alto; plataformas rachadas quebram. Não caia!' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const rng = ctx.rng;
    const accent = cssVar('--cat-arcade');
    const P = { x: W / 2, y: H - 120, vx: 0, vy: -620, r: 14 };
    let plats: Plat[] = [];
    let camera = 0, best = 0, steer = 0, dead = false;
    const keys = new Set<string>();

    const addPlat = (y: number) => {
      const height = -y;
      const roll = rng.next();
      const kind: Plat['kind'] = height > 1500 && roll < 0.2 ? 'moving' : height > 800 && roll < 0.32 ? 'fragile' : roll > 0.93 ? 'spring' : 'normal';
      plats.push({ x: rng.int(0, W - 64), y, w: 64, vx: kind === 'moving' ? rng.pick([-1, 1]) * (60 + rng.int(0, 60)) : 0, kind });
    };
    plats.push({ x: W / 2 - 32, y: H - 60, w: 64, vx: 0, kind: 'normal' });
    for (let y = H - 140; y > -H; y -= 70) addPlat(y);

    const press = (e: PointerEvent) => { steer = canvasPoint(canvas, W, H, e).x < W / 2 ? -1 : 1; };
    ctx.listen(canvas, 'pointerdown', press);
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch') press(e); });
    ctx.listen(window, 'pointerup', () => { steer = 0; });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => keys.add(e.key));
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    ctx.loop((dt) => {
      if (dead) return;
      const dir = steer || (keys.has('ArrowLeft') ? -1 : keys.has('ArrowRight') ? 1 : 0);
      P.vx += (dir * 900 - P.vx * 4) * dt;
      P.x += P.vx * dt;
      if (P.x < -P.r) P.x = W + P.r;
      if (P.x > W + P.r) P.x = -P.r;
      P.vy += 1100 * dt;
      const prevY = P.y;
      P.y += P.vy * dt;
      if (P.vy > 0) {
        for (const p of plats) {
          if (prevY + P.r <= p.y && P.y + P.r >= p.y && P.x > p.x - 6 && P.x < p.x + p.w + 6) {
            if (p.kind === 'fragile') { p.y = 1e9; ctx.sfx('bad'); continue; }
            P.y = p.y - P.r;
            P.vy = p.kind === 'spring' ? -1050 : -620;
            ctx.sfx(p.kind === 'spring' ? 'good' : 'tap');
            break;
          }
        }
      }
      for (const p of plats) {
        if (!p.vx) continue;
        p.x += p.vx * dt;
        if (p.x < 0 || p.x + p.w > W) p.vx = -p.vx;
      }
      // Camera follows upward only.
      const screenY = P.y - camera;
      if (screenY < H * 0.4) camera = P.y - H * 0.4;
      best = Math.max(best, Math.round((H - 120 - P.y) / 10));
      plats = plats.filter((p) => p.y - camera < H + 40);
      let top = Math.min(...plats.map((p) => p.y));
      while (top > camera - 80) { top -= 60 + Math.min(40, best / 50) + rng.int(0, 20); addPlat(top); }
      if (P.y - camera > H + 40) {
        dead = true;
        ctx.gameOver({ score: best });
        return;
      }
      g.clearRect(0, 0, W, H);
      for (const p of plats) {
        const y = p.y - camera;
        g.fillStyle = p.kind === 'fragile' ? '#c0855a' : p.kind === 'moving' ? '#48b5ff' : p.kind === 'spring' ? '#ffc857' : accent;
        g.beginPath(); g.roundRect(p.x, y, p.w, 10, 5); g.fill();
        if (p.kind === 'spring') { g.fillStyle = '#ff6ca8'; g.fillRect(p.x + p.w / 2 - 6, y - 7, 12, 7); }
        if (p.kind === 'fragile') { g.strokeStyle = '#5a3a22'; g.beginPath(); g.moveTo(p.x + 20, y); g.lineTo(p.x + 28, y + 10); g.lineTo(p.x + 36, y); g.stroke(); }
      }
      g.font = `${P.r * 2.2}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🐸', P.x, P.y - camera);
      ctx.setInfo(ctx.t('score', { n: best }));
    });
  },
};

export default game;

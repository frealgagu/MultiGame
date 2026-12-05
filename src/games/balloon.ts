import { fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

interface Gate { x: number; gapY: number; gap: number; passed: boolean }

const game: GameDef = {
  id: 'balloon',
  icon: '🎈',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Balloon Flight', desc: 'Float through the gaps between the columns', help: 'Tap the screen (or press space) to give the balloon a puff of hot air; it slowly sinks when you stop.\nFly through the gaps between the columns without touching them, the ground or the sky. Each gap you pass is a point.' },
    es: { name: 'Vuelo en globo', desc: 'Flota entre los huecos de las columnas', help: 'Toca la pantalla (o pulsa espacio) para dar al globo un soplo de aire caliente; cuando paras, baja poco a poco.\nPasa por los huecos entre las columnas sin tocarlas, ni el suelo ni el cielo. Cada hueco que cruzas es un punto.' },
    fr: { name: 'Vol en ballon', desc: 'Passez entre les colonnes', help: 'Touchez l’écran (ou appuyez sur espace) pour donner au ballon un souffle d’air chaud ; il redescend doucement quand vous arrêtez.\nPassez dans les trous entre les colonnes sans les toucher, ni le sol ni le ciel. Chaque passage vaut un point.' },
    pt: { name: 'Voo de balão', desc: 'Flutue pelos vãos entre as colunas', help: 'Toque na tela (ou aperte espaço) para dar ao balão um sopro de ar quente; ele desce devagar quando você para.\nPasse pelos vãos entre as colunas sem tocar nelas, no chão ou no céu. Cada vão que você atravessa vale um ponto.' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const rng = ctx.rng;
    const accent = cssVar('--cat-arcade');
    const B = { x: W * 0.28, y: H * 0.45, vy: 0, r: 17 };
    const GATE_W = 56;
    let gates: Gate[] = [];
    let score = 0, dead = false, dist = 0;
    const clouds = Array.from({ length: 6 }, () => ({ x: rng.int(0, W), y: rng.int(20, H - 120), s: rng.int(20, 40) }));

    const puff = () => { if (!dead) { B.vy = -330; ctx.sfx('tap'); } };
    ctx.listen(canvas, 'pointerdown', puff);
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); puff(); } });

    const addGate = (x: number) => {
      const gap = Math.max(120, 190 - score * 2.5);
      gates.push({ x, gapY: rng.int(60 + gap / 2, H - 60 - gap / 2), gap, passed: false });
    };
    addGate(W + 60);

    ctx.loop((dt) => {
      if (dead) return;
      const speed = 120 + Math.min(90, score * 3);
      dist += speed * dt;
      B.vy = Math.min(420, B.vy + 780 * dt);
      B.y += B.vy * dt;
      for (const gt of gates) gt.x -= speed * dt;
      const last = gates[gates.length - 1];
      if (last.x < W - Math.max(170, 230 - score * 2)) addGate(W + 20);
      gates = gates.filter((gt) => gt.x > -GATE_W);
      for (const gt of gates) {
        if (!gt.passed && gt.x + GATE_W < B.x - B.r) { gt.passed = true; score++; ctx.sfx('good'); }
      }
      const hit = B.y - B.r < 0 || B.y + B.r > H - 24 || gates.some((gt) =>
        B.x + B.r * 0.8 > gt.x && B.x - B.r * 0.8 < gt.x + GATE_W && (B.y - B.r * 0.85 < gt.gapY - gt.gap / 2 || B.y + B.r * 0.85 > gt.gapY + gt.gap / 2));
      if (hit) {
        dead = true;
        ctx.sfx('lose');
        ctx.vibrate(80);
        ctx.gameOver({ score });
        return;
      }

      g.clearRect(0, 0, W, H);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalAlpha = 0.5;
      for (const c of clouds) {
        c.x -= speed * 0.3 * dt;
        if (c.x < -40) { c.x = W + 40; c.y = rng.int(20, H - 120); }
        g.font = `${c.s}px sans-serif`;
        g.fillText('☁️', c.x, c.y);
      }
      g.globalAlpha = 1;
      g.fillStyle = accent;
      for (const gt of gates) {
        g.beginPath(); g.roundRect(gt.x, -10, GATE_W, gt.gapY - gt.gap / 2 + 10, 10); g.fill();
        g.beginPath(); g.roundRect(gt.x, gt.gapY + gt.gap / 2, GATE_W, H - (gt.gapY + gt.gap / 2) + 10, 10); g.fill();
      }
      g.fillStyle = cssVar('--panel2');
      g.fillRect(0, H - 24, W, 24);
      g.fillStyle = cssVar('--muted');
      for (let x = -(dist % 40); x < W; x += 40) g.fillRect(x, H - 24, 20, 3);
      g.save();
      g.translate(B.x, B.y);
      g.rotate(Math.max(-0.3, Math.min(0.3, B.vy / 900)));
      g.font = `${B.r * 2.4}px sans-serif`;
      g.fillText('🎈', 0, 0);
      g.restore();
      ctx.setInfo(ctx.t('score', { n: score }));
    });
  },
};

export default game;

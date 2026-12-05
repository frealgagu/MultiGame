import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS } from './shared';

interface Target { x: number; y: number; r: number; life: number; max: number; bomb: boolean; c: string }

const game: GameDef = {
  id: 'tap-rush',
  icon: '👆',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Tap Rush', desc: 'Tap the targets before they vanish', help: 'Circles pop up and shrink. Tap them before they disappear: the faster you tap, the more points.\nLetting one escape or tapping a 💣 costs a life. You have 3 lives.', status: 'Score: {s} · Lives: {l}' },
    es: { name: 'Toque rápido', desc: 'Toca los objetivos antes de que desaparezcan', help: 'Aparecen círculos que se van encogiendo. Tócalos antes de que desaparezcan: cuanto más rápido, más puntos.\nSi se te escapa uno o tocas una 💣, pierdes una vida. Tienes 3 vidas.', status: 'Puntos: {s} · Vidas: {l}' },
    fr: { name: 'Tap éclair', desc: 'Touchez les cibles avant qu’elles disparaissent', help: "Des cercles apparaissent et rétrécissent. Touchez-les avant qu'ils disparaissent : plus vous êtes rapide, plus vous marquez.\nEn laisser filer un ou toucher une 💣 coûte une vie. Vous avez 3 vies.", status: 'Score : {s} · Vies : {l}' },
    pt: { name: 'Toque rápido', desc: 'Toque nos alvos antes que sumam', help: 'Círculos aparecem e encolhem. Toque neles antes que sumam: quanto mais rápido, mais pontos.\nDeixar um escapar ou tocar em uma 💣 custa uma vida. Você tem 3 vidas.', status: 'Pontos: {s} · Vidas: {l}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.65);
    let targets: Target[] = [];
    let score = 0, lives = 3, spawnIn = 0.5, elapsed = 0;
    const pops: { x: number; y: number; t: number; text: string }[] = [];

    const loseLife = () => {
      lives--;
      ctx.sfx('bad');
      ctx.vibrate(60);
      if (lives <= 0) ctx.gameOver({ score });
    };

    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      const p = canvasPoint(canvas, W, H, e);
      const t = targets.find((o) => Math.hypot(o.x - p.x, o.y - p.y) <= Math.max(18, o.r * (o.life / o.max)) + 6);
      if (!t) return;
      targets = targets.filter((o) => o !== t);
      if (t.bomb) { loseLife(); pops.push({ x: t.x, y: t.y, t: 0.6, text: '💥' }); return; }
      const pts = 1 + Math.round((t.life / t.max) * 4);
      score += pts;
      pops.push({ x: t.x, y: t.y, t: 0.6, text: `+${pts}` });
      ctx.sfx('pop');
    });

    ctx.loop((dt) => {
      if (lives <= 0) return;
      elapsed += dt;
      spawnIn -= dt;
      if (spawnIn <= 0) {
        const r = Math.max(22, 40 - elapsed * 0.3);
        const max = Math.max(0.9, 2.2 - elapsed * 0.025);
        targets.push({
          x: ctx.rng.int(r, W - r), y: ctx.rng.int(r, H - r), r, life: max, max,
          bomb: elapsed > 10 && ctx.rng.chance(0.18), c: ctx.rng.pick(COLORS.slice(0, 9)),
        });
        spawnIn = Math.max(0.35, 1 - elapsed * 0.012);
      }
      for (const t of targets) t.life -= dt;
      const escaped = targets.filter((t) => t.life <= 0);
      targets = targets.filter((t) => t.life > 0);
      for (const t of escaped) if (!t.bomb) loseLife();

      g.clearRect(0, 0, W, H);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const t of targets) {
        const r = t.r * (0.35 + 0.65 * (t.life / t.max));
        if (t.bomb) {
          g.font = `${r * 1.7}px sans-serif`;
          g.fillText('💣', t.x, t.y);
          continue;
        }
        g.fillStyle = t.c;
        g.beginPath(); g.arc(t.x, t.y, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 3;
        g.beginPath(); g.arc(t.x, t.y, r * 0.55, 0, Math.PI * 2); g.stroke();
      }
      for (const p of pops) {
        p.t -= dt;
        g.globalAlpha = Math.max(0, p.t / 0.6);
        g.fillStyle = '#ffd23d';
        g.font = 'bold 22px sans-serif';
        g.fillText(p.text, p.x, p.y - (0.6 - p.t) * 40);
      }
      g.globalAlpha = 1;
      pops.splice(0, pops.length, ...pops.filter((p) => p.t > 0));
      ctx.setInfo(ctx.t('status', { s: score, l: Math.max(0, lives) }));
    });
  },
};

export default game;

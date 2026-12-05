import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { cellSize } from './shared';

const DURATION = 60;

const game: GameDef = {
  id: 'odd-one-out',
  icon: '👁️',
  category: 'memory',
  mode: 'score',
  strings: {
    en: { name: 'Odd One Out', desc: 'Spot the square with a slightly different color', help: 'All squares share the same color except one, which is a tiny bit different. Tap it!\nThe grid grows and the difference shrinks as you go. Wrong taps cost 3 seconds.', status: 'Time: {t}s · Score: {s}' },
    es: { name: 'El intruso', desc: 'Encuentra la casilla de un color ligeramente distinto', help: 'Todas las casillas tienen el mismo color menos una, que es un poquito diferente. ¡Tócala!\nLa cuadrícula crece y la diferencia disminuye según avanzas. Cada fallo resta 3 segundos.', status: 'Tiempo: {t}s · Puntos: {s}' },
    fr: { name: "L'intrus", desc: 'Repérez la case de couleur légèrement différente', help: "Toutes les cases ont la même couleur sauf une, très légèrement différente. Touchez-la !\nLa grille grandit et la différence diminue au fil du jeu. Chaque erreur coûte 3 secondes.", status: 'Temps : {t} s · Score : {s}' },
    pt: { name: 'O intruso', desc: 'Ache a casa com a cor um pouco diferente', help: 'Todas as casas têm a mesma cor, menos uma, que é um pouquinho diferente. Toque nela!\nA grade cresce e a diferença diminui conforme você avança. Cada erro custa 3 segundos.', status: 'Tempo: {t}s · Pontos: {s}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    let score = 0, left = DURATION, odd = 0;
    const holder = h('div', {});
    const bar = h('div', { class: 'qm-bar' }, h('div'));
    ctx.root.append(h('div', { class: 'stack' }, bar, holder));

    const next = () => {
      const n = Math.min(8, 2 + Math.floor(score / 3));
      const delta = Math.max(4, 28 - score * 1.1);
      const hue = rng.int(0, 359), sat = rng.int(45, 80), light = rng.int(40, 60);
      const base = `hsl(${hue} ${sat}% ${light}%)`;
      const diff = `hsl(${hue} ${sat}% ${light + (light > 50 ? -delta : delta)}%)`;
      odd = rng.int(0, n * n - 1);
      const cs = cellSize(ctx.root, n, n, 6, 30, 110);
      const board = h('div', { class: 'board' });
      board.style.cssText = `grid-template-columns:repeat(${n},${cs}px);grid-template-rows:repeat(${n},${cs}px);--gap:6px;width:auto;height:auto`;
      for (let i = 0; i < n * n; i++) {
        board.append(h('button', {
          class: 'cell', style: `background:${i === odd ? diff : base};border-radius:${cs * 0.2}px`,
          onclick: (e: Event) => pick(i, e.currentTarget as HTMLElement),
        }));
      }
      holder.replaceChildren(board);
    };
    const pick = (i: number, el: HTMLElement) => {
      if (left <= 0) return;
      if (i === odd) { score++; ctx.sfx('good'); next(); }
      else { left = Math.max(0, left - 3); ctx.sfx('bad'); ctx.vibrate(); el.classList.add('flash-bad'); }
      draw();
    };
    const draw = () => {
      ctx.setInfo(ctx.t('status', { t: Math.ceil(left), s: score }));
      (bar.firstChild as HTMLElement).style.width = `${(left / DURATION) * 100}%`;
      if (left <= 0) ctx.gameOver({ score });
    };
    ctx.loop((dt) => {
      if (left <= 0) return;
      left = Math.max(0, left - dt);
      draw();
    });
    next();
    draw();
  },
};

export default game;

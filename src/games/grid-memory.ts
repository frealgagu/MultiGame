import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { makeBoard } from './shared';

const game: GameDef = {
  id: 'grid-memory',
  icon: '🧠',
  category: 'memory',
  mode: 'score',
  strings: {
    en: { name: 'Grid Memory', desc: 'Remember which squares lit up', help: 'Some squares light up for a moment. Memorize them, then tap all of them.\nEach round adds more squares and the grid grows. You have 3 lives.', status: 'Round: {r} · Lives: {l}', watch: 'Watch…', go: 'Your turn!' },
    es: { name: 'Memoria de cuadrícula', desc: 'Recuerda qué casillas se iluminaron', help: 'Algunas casillas se iluminan un momento. Memorízalas y luego tócalas todas.\nCada ronda añade más casillas y la cuadrícula crece. Tienes 3 vidas.', status: 'Ronda: {r} · Vidas: {l}', watch: 'Observa…', go: '¡Tu turno!' },
    fr: { name: 'Mémoire de grille', desc: 'Retenez les cases qui se sont allumées', help: "Quelques cases s'allument un instant. Mémorisez-les, puis touchez-les toutes.\nChaque manche ajoute des cases et la grille grandit. Vous avez 3 vies.", status: 'Manche : {r} · Vies : {l}', watch: 'Regardez…', go: 'À vous !' },
    pt: { name: 'Memória da grade', desc: 'Lembre quais casas acenderam', help: 'Algumas casas acendem por um momento. Memorize-as e depois toque em todas.\nCada rodada adiciona mais casas e a grade cresce. Você tem 3 vidas.', status: 'Rodada: {r} · Vidas: {l}', watch: 'Observe…', go: 'Sua vez!' },
  },
  start(ctx) {
    let round = 1, lives = 3;
    const label = h('div', { class: 'pill' });
    const holder = h('div', { class: 'gm-holder' });
    ctx.root.append(h('div', { class: 'stack' }, label, holder));

    const play = () => {
      const n = Math.min(7, 3 + Math.floor((round - 1) / 3));
      const count = Math.min(n * n - 2, 2 + round);
      holder.replaceChildren();
      const { board, cs } = makeBoard(ctx.root, n, n, { gap: 8, reserveH: 70, max: 80 });
      holder.append(board);
      const targets = new Set(ctx.rng.shuffle([...Array(n * n).keys()]).slice(0, count));
      const hit = new Set<number>();
      let accepting = false;
      const cells = Array.from({ length: n * n }, (_, i) => {
        const c = h('button', { class: 'cell gm-cell', onclick: () => tap(i) });
        c.style.borderRadius = cs * 0.18 + 'px';
        board.append(c);
        return c;
      });
      ctx.setInfo(ctx.t('status', { r: round, l: lives }));
      label.textContent = ctx.t('watch');
      ctx.timeout(500, () => targets.forEach((i) => cells[i].classList.add('lit')));
      ctx.timeout(1300 + count * 120, () => {
        targets.forEach((i) => cells[i].classList.remove('lit'));
        accepting = true;
        label.textContent = ctx.t('go');
      });
      function tap(i: number) {
        if (!accepting || hit.has(i)) return;
        if (targets.has(i)) {
          hit.add(i);
          cells[i].classList.add('lit');
          ctx.sfx('tap');
          if (hit.size === targets.size) {
            accepting = false;
            ctx.sfx('good');
            round++;
            ctx.timeout(600, play);
          }
        } else {
          accepting = false;
          cells[i].classList.add('wrong');
          targets.forEach((k) => cells[k].classList.add('lit'));
          lives--;
          ctx.sfx('bad');
          ctx.vibrate(60);
          ctx.setInfo(ctx.t('status', { r: round, l: lives }));
          if (lives <= 0) ctx.timeout(700, () => ctx.gameOver({ score: round - 1 }));
          else ctx.timeout(1100, play);
        }
      }
    };
    play();
  },
};

export default game;

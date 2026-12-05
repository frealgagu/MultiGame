import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { makeBoard } from './shared';

const game: GameDef = {
  id: 'chimp',
  icon: '🐒',
  category: 'memory',
  mode: 'levels',
  strings: {
    en: { name: 'Chimp Test', desc: 'Remember where the numbers were and tap them in order', help: 'Numbers appear in random squares. Remember where each one is and tap them from 1 upwards.\nAs soon as you tap the 1, the others are hidden. One mistake and you have to try again.', status: 'Numbers: {n}', wrong: 'That was not the next number' },
    es: { name: 'Test del chimpancé', desc: 'Recuerda dónde estaban los números y tócalos en orden', help: 'Aparecen números en casillas al azar. Recuerda dónde está cada uno y tócalos desde el 1 en adelante.\nEn cuanto tocas el 1, los demás se ocultan. Con un error tienes que volver a intentarlo.', status: 'Números: {n}', wrong: 'Ese no era el siguiente número' },
    fr: { name: 'Test du chimpanzé', desc: 'Retenez où étaient les nombres et touchez-les dans l’ordre', help: 'Des nombres apparaissent dans des cases au hasard. Retenez où se trouve chacun et touchez-les à partir de 1.\nDès que vous touchez le 1, les autres sont cachés. À la moindre erreur, il faut recommencer.', status: 'Nombres : {n}', wrong: 'Ce n’était pas le nombre suivant' },
    pt: { name: 'Teste do chimpanzé', desc: 'Lembre onde estavam os números e toque neles em ordem', help: 'Aparecem números em casas aleatórias. Lembre onde está cada um e toque neles a partir do 1.\nAssim que você toca no 1, os outros se escondem. Com um erro você precisa tentar de novo.', status: 'Números: {n}', wrong: 'Esse não era o próximo número' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const count = Math.round(4 + d * 9);
    const cols = count <= 6 ? 4 : count <= 9 ? 5 : 6, rows = count <= 6 ? 4 : count <= 9 ? 6 : 7;
    const spots = ctx.rng.shuffle([...Array(cols * rows).keys()]).slice(0, count);
    let next = 1;
    let over = false;

    const { board, cs } = makeBoard(ctx.root, cols, rows, { gap: 8, max: 72 });
    const cells = Array.from({ length: cols * rows }, (_, i) => {
      const n = spots.indexOf(i) + 1;
      const c = h('button', { class: 'cell ch-cell' + (n ? ' num' : ''), onclick: () => tap(n, c) }, n ? String(n) : '');
      c.style.fontSize = cs * 0.5 + 'px';
      if (!n) c.style.visibility = 'hidden';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    function tap(n: number, c: HTMLElement) {
      if (over || !n || c.classList.contains('done')) return;
      if (n !== next) {
        over = true;
        ctx.sfx('bad');
        ctx.vibrate(80);
        // Show where everything was.
        cells.forEach((el) => el.classList.remove('hidden'));
        c.classList.add('wrong');
        ctx.timeout(900, () => ctx.gameOver({ text: ctx.t('wrong') }));
        return;
      }
      if (n === 1) cells.forEach((el) => el.classList.add('hidden'));
      c.classList.remove('hidden');
      c.classList.add('done');
      ctx.sfx('tap');
      next++;
      if (next > count) { over = true; ctx.win(); }
    }
    ctx.setInfo(ctx.t('status', { n: count }));
  },
};

export default game;

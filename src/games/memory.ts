import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { cellSize, EMOJIS } from './shared';

const LAYOUTS: [number, number][] = [[3, 4], [4, 4], [4, 5], [4, 6], [5, 6], [6, 6]];

const game: GameDef = {
  id: 'memory',
  icon: '🃏',
  category: 'memory',
  mode: 'levels',
  strings: {
    en: { name: 'Pairs', desc: 'Flip the cards and find matching pairs', help: 'Tap two cards to turn them over. If they match, they stay face up; if not, they turn back.\nFind all the pairs with as few moves as possible.', status: 'Moves: {m} · Pairs: {a}/{b}' },
    es: { name: 'Parejas', desc: 'Da la vuelta a las cartas y encuentra parejas', help: 'Toca dos cartas para darles la vuelta. Si son iguales se quedan boca arriba; si no, se vuelven a girar.\nEncuentra todas las parejas con los menos movimientos posibles.', status: 'Movimientos: {m} · Parejas: {a}/{b}' },
    fr: { name: 'Paires', desc: 'Retournez les cartes et trouvez les paires', help: "Touchez deux cartes pour les retourner. Si elles sont identiques, elles restent visibles ; sinon, elles se retournent.\nTrouvez toutes les paires en un minimum de coups.", status: 'Coups : {m} · Paires : {a}/{b}' },
    pt: { name: 'Pares', desc: 'Vire as cartas e encontre os pares', help: 'Toque em duas cartas para virá-las. Se forem iguais, ficam viradas para cima; se não, voltam.\nEncontre todos os pares com o menor número de jogadas.', status: 'Jogadas: {m} · Pares: {a}/{b}' },
  },
  start(ctx) {
    const [cols, rows] = LAYOUTS[ctx.scale(0, LAYOUTS.length - 1)];
    const pairs = (cols * rows) / 2;
    const faces = ctx.rng.shuffle(EMOJIS.slice()).slice(0, pairs);
    const deck = ctx.rng.shuffle([...faces, ...faces]);
    const matched = new Array(deck.length).fill(false);
    let open: number[] = [];
    let moves = 0;
    let busy = false;

    const cs = cellSize(ctx.root, cols, rows * 1.25, 8, 0, 90);
    const board = h('div', { class: 'mem-board' });
    board.style.cssText = `grid-template-columns:repeat(${cols},${cs}px);grid-auto-rows:${cs * 1.25}px`;
    const cards = deck.map((face, i) => {
      const c = h('button', { class: 'mem-card', onclick: () => flip(i) },
        h('div', { class: 'mem-inner' }, h('div', { class: 'mem-back' }), h('div', { class: 'mem-front' }, face)));
      (c.querySelector('.mem-front') as HTMLElement).style.fontSize = cs * 0.55 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const saved = ctx.saved<{ matched: boolean[]; moves: number }>();
    if (saved && saved.matched.length === deck.length) {
      moves = saved.moves;
      saved.matched.forEach((m, i) => { if (m) { matched[i] = true; cards[i].classList.add('open', 'matched'); } });
    }
    ctx.autosave(() => (moves ? { matched, moves } : undefined));

    const status = () => ctx.setInfo(ctx.t('status', { m: moves, a: matched.filter(Boolean).length / 2, b: pairs }));

    function flip(i: number) {
      if (busy || matched[i] || open.includes(i)) return;
      open.push(i);
      cards[i].classList.add('open');
      ctx.sfx('tap');
      if (open.length < 2) return;
      moves++;
      const [a, b] = open;
      if (deck[a] === deck[b]) {
        matched[a] = matched[b] = true;
        cards[a].classList.add('matched');
        cards[b].classList.add('matched');
        open = [];
        ctx.sfx('good');
        if (matched.every(Boolean)) ctx.win({ text: ctx.t('status', { m: moves, a: pairs, b: pairs }) });
      } else {
        busy = true;
        ctx.timeout(750, () => {
          cards[a].classList.remove('open');
          cards[b].classList.remove('open');
          open = [];
          busy = false;
        });
      }
      status();
    }
    status();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { cellSize } from './shared';

const game: GameDef = {
  id: 'sliding',
  icon: '🔲',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Sliding Puzzle', desc: 'Slide the tiles back into order', help: 'Tap a tile in the same row or column as the empty space to slide it (or swipe).\nPut the numbers back in order, left to right and top to bottom, with the empty space last.', moves: 'Moves: {n}' },
    es: { name: 'Puzle deslizante', desc: 'Desliza las fichas hasta ordenarlas', help: 'Toca una ficha en la misma fila o columna que el hueco para deslizarla (o desliza el dedo).\nOrdena los números de izquierda a derecha y de arriba abajo, con el hueco al final.', moves: 'Movimientos: {n}' },
    fr: { name: 'Taquin', desc: 'Faites glisser les tuiles pour les remettre en ordre', help: "Touchez une tuile dans la même ligne ou colonne que la case vide pour la faire glisser (ou balayez).\nRemettez les nombres dans l'ordre, de gauche à droite et de haut en bas, avec la case vide à la fin.", moves: 'Coups : {n}' },
    pt: { name: 'Quebra-cabeça deslizante', desc: 'Deslize as peças até ordená-las', help: 'Toque em uma peça na mesma linha ou coluna do espaço vazio para deslizá-la (ou deslize o dedo).\nOrdene os números da esquerda para a direita e de cima para baixo, com o espaço vazio no final.', moves: 'Movimentos: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.25 ? 3 : d < 0.85 ? 4 : 5;
    const tiles = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n)); // 0 = empty
    let blank = n * n - 1;
    const swapBlank = (to: number) => { tiles[blank] = tiles[to]; tiles[to] = 0; blank = to; };
    const neighbors = (i: number) => [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1].filter((x) => x >= 0 && x < n * n);
    let prev = -1;
    for (let k = 0; k < n * n * 25; k++) {
      const opts = neighbors(blank).filter((x) => x !== prev);
      prev = blank;
      swapBlank(ctx.rng.pick(opts));
    }
    let moves = 0;
    const saved = ctx.saved<{ tiles: number[]; moves: number }>();
    if (saved?.tiles.length === tiles.length) { saved.tiles.forEach((v, i) => (tiles[i] = v)); blank = tiles.indexOf(0); moves = saved.moves; }
    ctx.autosave(() => (moves ? { tiles, moves } : undefined));
    const gap = 6;
    const cs = cellSize(ctx.root, n, n, gap, 0, 100);
    const board = h('div', { class: 'sl-board' });
    board.style.cssText = `width:${n * cs + (n - 1) * gap}px;height:${n * cs + (n - 1) * gap}px`;
    const els = new Map<number, HTMLElement>();
    tiles.forEach((v) => {
      if (!v) return;
      const el = h('button', { class: 'sl-tile', onclick: () => tap(tiles.indexOf(v)) }, v);
      el.style.cssText = `width:${cs}px;height:${cs}px;font-size:${cs * 0.42}px`;
      els.set(v, el);
      board.append(el);
    });
    ctx.root.append(board);

    const render = () => {
      tiles.forEach((v, i) => {
        if (!v) return;
        const el = els.get(v)!;
        el.style.transform = `translate(${(i % n) * (cs + gap)}px,${Math.floor(i / n) * (cs + gap)}px)`;
        el.classList.toggle('home', v === i + 1);
      });
      ctx.setInfo(ctx.t('moves', { n: moves }));
    };

    function tap(i: number) {
      const r = Math.floor(i / n), c = i % n, br = Math.floor(blank / n), bc = blank % n;
      if (r !== br && c !== bc) return;
      const step = r === br ? (c < bc ? -1 : 1) : c < bc || r < br ? -n : n;
      while (blank !== i) swapBlank(blank + step);
      moves++;
      ctx.sfx('move');
      render();
      if (tiles.every((v, k) => v === (k + 1) % (n * n))) ctx.win({ text: ctx.t('moves', { n: moves }) });
    }

    ctx.onDirection(ctx.root, (dir) => {
      const br = Math.floor(blank / n), bc = blank % n;
      // Swiping moves the tile on the opposite side of the blank into it.
      const target = { up: br < n - 1 ? blank + n : -1, down: br > 0 ? blank - n : -1, left: bc < n - 1 ? blank + 1 : -1, right: bc > 0 ? blank - 1 : -1 }[dir];
      if (target >= 0) tap(target);
    });
    render();
  },
};

export default game;

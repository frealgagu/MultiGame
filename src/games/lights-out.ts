import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { makeBoard } from './shared';

const game: GameDef = {
  id: 'lights-out',
  icon: '🔆',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Lights Out', desc: 'Switch off every light on the board', help: 'Tapping a light toggles it and the lights directly above, below, left and right of it.\nTurn every light off to win.', status: 'Moves: {m} · Lights on: {n}' },
    es: { name: 'Luces fuera', desc: 'Apaga todas las luces del tablero', help: 'Al tocar una luz cambias su estado y el de las luces de arriba, abajo, izquierda y derecha.\nApaga todas las luces para ganar.', status: 'Movimientos: {m} · Encendidas: {n}' },
    fr: { name: 'Lumières éteintes', desc: 'Éteignez toutes les lumières', help: "Toucher une lumière l'inverse, ainsi que celles juste au-dessus, en dessous, à gauche et à droite.\nÉteignez toutes les lumières pour gagner.", status: 'Coups : {m} · Allumées : {n}' },
    pt: { name: 'Apague as luzes', desc: 'Apague todas as luzes do tabuleiro', help: 'Tocar em uma luz inverte ela e as luzes logo acima, abaixo, à esquerda e à direita.\nApague todas as luzes para vencer.', status: 'Movimentos: {m} · Acesas: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.15 ? 3 : d < 0.4 ? 4 : d < 0.65 ? 5 : 6;
    const on = new Array(n * n).fill(false);
    const press = (i: number) => {
      const x = i % n, y = Math.floor(i / n);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < n && ny < n) on[ny * n + nx] = !on[ny * n + nx];
      }
    };
    // Scramble by pressing random cells from the solved state: always solvable.
    const presses = Math.min(n * n - 1, Math.max(2, Math.round(n * n * (0.15 + 0.5 * d))));
    while (!on.some(Boolean)) {
      ctx.rng.shuffle([...on.keys()]).slice(0, presses).forEach(press);
    }
    let moves = 0;
    const saved = ctx.saved<{ on: boolean[]; moves: number }>();
    if (saved && saved.on.length === on.length) { saved.on.forEach((v, i) => (on[i] = v)); moves = saved.moves; }
    ctx.autosave(() => ({ on, moves }));
    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 8, max: 90 });
    const cells = on.map((_, i) => {
      const c = h('button', { class: 'cell lo-cell', onclick: () => {
        press(i);
        moves++;
        ctx.sfx('tap');
        render();
        if (!on.some(Boolean)) ctx.win();
      } });
      c.style.borderRadius = cs * 0.22 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);
    const render = () => {
      cells.forEach((c, i) => c.classList.toggle('on', on[i]));
      ctx.setInfo(ctx.t('status', { m: moves, n: on.filter(Boolean).length }));
    };
    render();
  },
};

export default game;

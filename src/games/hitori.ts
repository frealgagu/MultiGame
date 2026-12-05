import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { latinConflicts, latinSquare } from './latin';
import { DIRS4, makeBoard } from './shared';

const WHITE = 0, BLACK = 1, CIRCLE = 2;

/** Whether all the cells not in `black` form one orthogonally connected area. */
export function whiteConnected(black: boolean[], n: number): boolean {
  const start = black.indexOf(false);
  if (start < 0) return false;
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const c = stack.pop()!;
    for (const [dx, dy] of DIRS4) {
      const x = (c % n) + dx, y = Math.floor(c / n) + dy;
      const o = y * n + x;
      if (x < 0 || y < 0 || x >= n || y >= n || black[o] || seen.has(o)) continue;
      seen.add(o);
      stack.push(o);
    }
  }
  return seen.size === black.filter((b) => !b).length;
}

const game: GameDef = {
  id: 'hitori',
  icon: '⬛',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Hitori', desc: 'Shade squares until no number repeats', help: 'Shade squares so that no number appears twice in any row or column among the white squares.\nShaded squares never touch each other side by side, and all the white squares must stay connected.\nTap a square to shade it, again to circle it (to remember it stays white), and again to clear it.', status: 'Shaded: {n}' },
    es: { name: 'Hitori', desc: 'Sombrea casillas hasta que ningún número se repita', help: 'Sombrea casillas para que ningún número aparezca dos veces en una fila o columna entre las casillas blancas.\nLas casillas sombreadas nunca se tocan por un lado, y todas las blancas deben seguir conectadas.\nToca una casilla para sombrearla, otra vez para rodearla con un círculo (para recordar que queda blanca) y otra más para limpiarla.', status: 'Sombreadas: {n}' },
    fr: { name: 'Hitori', desc: 'Noircissez des cases jusqu’à ce qu’aucun nombre ne se répète', help: 'Noircissez des cases pour qu’aucun nombre n’apparaisse deux fois dans une ligne ou une colonne parmi les cases blanches.\nLes cases noircies ne se touchent jamais par un côté, et toutes les cases blanches doivent rester reliées.\nTouchez une case pour la noircir, encore pour l’entourer (pour retenir qu’elle reste blanche), et encore pour l’effacer.', status: 'Noircies : {n}' },
    pt: { name: 'Hitori', desc: 'Pinte casas até nenhum número se repetir', help: 'Pinte casas para que nenhum número apareça duas vezes em uma linha ou coluna entre as casas brancas.\nAs casas pintadas nunca se tocam pelos lados, e todas as brancas devem continuar conectadas.\nToque em uma casa para pintá-la, de novo para circulá-la (para lembrar que fica branca) e mais uma vez para limpá-la.', status: 'Pintadas: {n}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const rng = ctx.rng;
    const n = ctx.scale(5, 9);
    const values = latinSquare(rng, n);
    // Choose the shaded squares of the solution, then give each one a number that repeats in its row or column.
    const black = new Array(n * n).fill(false);
    const want = Math.round(n * n * (0.18 + 0.1 * d));
    let count = 0;
    for (const c of rng.shuffle([...Array(n * n).keys()])) {
      if (count >= want) break;
      const x = c % n, y = Math.floor(c / n);
      if (DIRS4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < n && ny < n && black[ny * n + nx]; })) continue;
      black[c] = true;
      if (!whiteConnected(black, n)) { black[c] = false; continue; }
      count++;
    }
    black.forEach((b, c) => {
      if (!b) return;
      const x = c % n, y = Math.floor(c / n);
      const peers = [...Array(n).keys()].flatMap((k) => [y * n + k, k * n + x]).filter((o) => o !== c && !black[o]);
      values[c] = values[rng.pick(peers)];
    });

    const state = new Array(n * n).fill(WHITE);
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) saved.forEach((v, i) => (state[i] = v));
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 3, max: 64 });
    const cells = values.map((v, i) => {
      const c = h('button', { class: 'cell ht-cell', onclick: () => tap(i) }, v);
      c.style.fontSize = cs * 0.5 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const shaded = () => state.map((s) => s === BLACK);

    function tap(i: number) {
      state[i] = (state[i] + 1) % 3;
      ctx.sfx('tap');
      render();
      check();
    }
    function check() {
      const b = shaded();
      const touching = b.some((v, c) => v && ((c % n < n - 1 && b[c + 1]) || b[c + n]));
      if (!touching && whiteConnected(b, n) && !latinConflicts(values, n, (k) => b[k]).size) ctx.win();
    }

    function render() {
      const b = shaded();
      const dup = latinConflicts(values, n, (k) => b[k]);
      cells.forEach((c, i) => {
        c.classList.toggle('black', state[i] === BLACK);
        c.classList.toggle('circle', state[i] === CIRCLE);
        const x = i % n;
        const touch = b[i] && ((x < n - 1 && b[i + 1]) || (x > 0 && b[i - 1]) || b[i + n] || b[i - n]);
        c.classList.toggle('bad', !!touch || (state[i] === CIRCLE && dup.has(i)));
      });
      ctx.setInfo(ctx.t('status', { n: b.filter(Boolean).length }));
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Clear a wrongly shaded square, otherwise shade one that should be.
      const wrong = state.findIndex((s, i) => s === BLACK && !black[i]);
      const i = wrong >= 0 ? wrong : black.findIndex((b, k) => b && state[k] !== BLACK);
      if (i < 0) return;
      state[i] = wrong >= 0 ? CIRCLE : BLACK;
      ctx.sfx('pop');
      render();
      check();
    });
    render();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { REGION_COLORS, generate } from './queens';
import { makeBoard } from './shared';

/**
 * A placement (column per row) with one cat per row, column and room, no two touching, that keeps
 * every cat already placed (`fixed[row]` is its column or -1); null if there is none.
 */
export function completeCats(n: number, room: number[], fixed: number[]): number[] | null {
  const cols = new Array(n).fill(false), rooms = new Array(n).fill(false);
  const out: number[] = [];
  const rec = (row: number, prev: number): boolean => {
    if (row === n) return true;
    const choices = fixed[row] >= 0 ? [fixed[row]] : [...Array(n).keys()];
    for (const c of choices) {
      const r = room[row * n + c];
      if (cols[c] || rooms[r] || Math.abs(c - prev) <= 1) continue;
      // A cat fixed further down in this column or room rules this square out.
      if (fixed.some((fc, fr) => fr > row && fc >= 0 && (fc === c || room[fr * n + fc] === r))) continue;
      cols[c] = rooms[r] = true;
      out.push(c);
      if (rec(row + 1, c)) return true;
      out.pop();
      cols[c] = rooms[r] = false;
    }
    return false;
  };
  return rec(0, -9) ? out : null;
}

const game: GameDef = {
  id: 'cat-rooms',
  icon: '🐈',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Cat Rooms', desc: 'One cat per row, column and room, with three lives', help: 'Put one 🐱 in every row, every column and every colored room. Cats do not like each other: two can never touch, not even diagonally.\nEvery cat you place is checked at once: a cat in the wrong square costs one of your three ❤️. Turn on ✕ to mark squares where a cat cannot go.', status: 'Cats: {a}/{b} · {l}', lost: 'Out of lives' },
    es: { name: 'Cuartos de gatos', desc: 'Un gato por fila, columna y cuarto, con tres vidas', help: 'Pon un 🐱 en cada fila, cada columna y cada cuarto de color. Los gatos no se llevan bien: dos nunca pueden tocarse, ni siquiera en diagonal.\nCada gato que pones se revisa al momento: un gato en la casilla equivocada te quita una de tus tres ❤️. Activa ✕ para marcar casillas donde no puede ir un gato.', status: 'Gatos: {a}/{b} · {l}', lost: 'Te quedaste sin vidas' },
    fr: { name: 'Chambres à chats', desc: 'Un chat par ligne, colonne et chambre, avec trois vies', help: 'Placez un 🐱 dans chaque ligne, chaque colonne et chaque chambre colorée. Les chats ne s’entendent pas : deux ne peuvent jamais se toucher, même en diagonale.\nChaque chat placé est vérifié tout de suite : un chat sur la mauvaise case vous coûte une de vos trois ❤️. Activez ✕ pour marquer les cases où un chat ne peut pas aller.', status: 'Chats : {a}/{b} · {l}', lost: 'Plus de vies' },
    pt: { name: 'Quartos de gatos', desc: 'Um gato por linha, coluna e quarto, com três vidas', help: 'Coloque um 🐱 em cada linha, cada coluna e cada quarto colorido. Os gatos não se dão bem: dois nunca podem se tocar, nem na diagonal.\nCada gato que você coloca é conferido na hora: um gato na casa errada tira uma das suas três ❤️. Ative ✕ para marcar casas onde um gato não pode ficar.', status: 'Gatos: {a}/{b} · {l}', lost: 'Suas vidas acabaram' },
  },
  start(ctx) {
    const n = ctx.scale(5, 9);
    const room = generate(n, ctx.rng);
    // 0 empty, 1 ✕, 2 cat
    let state = new Array(n * n).fill(0);
    let lives = 3;
    const saved = ctx.saved<{ state: number[]; lives: number }>();
    if (saved?.state.length === state.length) ({ state, lives } = saved);
    ctx.autosave(() => (state.some(Boolean) ? { state, lives } : undefined));
    let markMode = false;
    let over = false;

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 0, max: 64 });
    board.classList.add('cr-board');
    const cells = state.map((_, i) => {
      const c = h('button', { class: 'cell cr-cell', onclick: () => tap(i) });
      c.style.background = REGION_COLORS[room[i]];
      c.style.fontSize = cs * 0.6 + 'px';
      const x = i % n, y = Math.floor(i / n);
      const edge = (dx: number, dy: number) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= n || ny >= n || room[ny * n + nx] !== room[i];
      };
      c.style.borderTop = edge(0, -1) ? '2px solid #222' : '1px solid rgba(0,0,0,.12)';
      c.style.borderLeft = edge(-1, 0) ? '2px solid #222' : '1px solid rgba(0,0,0,.12)';
      c.style.borderRight = edge(1, 0) ? '2px solid #222' : 'none';
      c.style.borderBottom = edge(0, 1) ? '2px solid #222' : 'none';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const fixed = () => Array.from({ length: n }, (_, r) => {
      const c = state.slice(r * n, r * n + n).indexOf(2);
      return c;
    });
    const cats = () => state.filter((s) => s === 2).length;

    /** After a cat is placed, every square it rules out gets a ✕. */
    const crossAround = (i: number) => {
      const x = i % n, y = Math.floor(i / n);
      state.forEach((s, k) => {
        if (s || k === i) return;
        const kx = k % n, ky = Math.floor(k / n);
        if (kx === x || ky === y || room[k] === room[i] || (Math.abs(kx - x) <= 1 && Math.abs(ky - y) <= 1)) state[k] = 1;
      });
    };

    function place(i: number) {
      const f = fixed();
      const r = Math.floor(i / n);
      f[r] = i % n;
      if (completeCats(n, room, f)) {
        state[i] = 2;
        crossAround(i);
        ctx.sfx('good');
        render();
        if (cats() === n) { over = true; ctx.timeout(400, () => ctx.win()); }
        return;
      }
      // Wrong square: lose a life and mark it.
      lives--;
      state[i] = 1;
      cells[i].classList.add('wrong');
      ctx.timeout(600, () => cells[i].classList.remove('wrong'));
      ctx.sfx('bad');
      ctx.vibrate(80);
      render();
      if (lives <= 0) { over = true; ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('lost') })); }
    }

    function tap(i: number) {
      if (over || state[i] === 2) return;
      if (markMode) { state[i] = state[i] ? 0 : 1; ctx.sfx('tap'); render(); return; }
      place(i);
    }

    function render() {
      cells.forEach((c, i) => { c.textContent = state[i] === 2 ? '🐱' : state[i] === 1 ? '✕' : ''; });
      ctx.setInfo(ctx.t('status', { a: cats(), b: n, l: '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives)) }));
    }

    ctx.addTool('✕', (b) => { markMode = b.classList.contains('active'); }, { toggle: true });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over) return;
      const sol = completeCats(n, room, fixed());
      if (!sol) return;
      const row = sol.findIndex((c, r) => state[r * n + c] !== 2);
      if (row < 0) return;
      const i = row * n + sol[row];
      state[i] = 0;
      place(i);
    });
    render();
  },
};

export default game;

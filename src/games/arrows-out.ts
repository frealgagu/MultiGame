import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

/** Directions: 0 up, 1 right, 2 down, 3 left. */
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const ARROW = ['⬆', '➡', '⬇', '⬅'];

/** -1 empty, 0–3 a block that flies in that direction. */
export type Arrows = number[];

/** True when nothing stands between the block at `i` and the edge it points to. */
export function canFly(grid: Arrows, n: number, i: number): boolean {
  const dir = grid[i];
  if (dir < 0) return false;
  for (let x = (i % n) + DX[dir], y = Math.floor(i / n) + DY[dir]; x >= 0 && y >= 0 && x < n && y < n; x += DX[dir], y += DY[dir]) {
    if (grid[y * n + x] >= 0) return false;
  }
  return true;
}

/**
 * A board that can be cleared. Blocks are placed one by one, each pointing at a
 * clear way out among the blocks already there: taking them in the reverse order
 * always works.
 */
export function makeArrows(rng: Rng, n: number, fill: number): Arrows {
  const grid: Arrows = new Array(n * n).fill(-1);
  const want = Math.round(n * n * fill);
  let placed = 0;
  for (let round = 0; round < 4 && placed < want; round++) {
    for (const i of rng.shuffle([...grid.keys()])) {
      if (placed >= want) break;
      if (grid[i] >= 0) continue;
      const dirs = rng.shuffle([0, 1, 2, 3]);
      for (const dir of dirs) {
        grid[i] = dir;
        if (canFly(grid, n, i)) { placed++; break; }
        grid[i] = -1;
      }
    }
  }
  return grid;
}

const game: GameDef = {
  id: 'arrows-out',
  icon: '➡️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Arrows Out', desc: 'Tap the blocks so they fly off in the direction of their arrow', help: 'Tap a block and it flies off the board in the direction of its arrow, but only if nothing is in its way.\nTapping a block that is stuck behind another one costs a ❤️. Clear the whole board to finish the level.', status: 'Blocks: {n} · {h}', stuck: 'That block is stuck', lost: 'No hearts left' },
    es: { name: 'Flechas fuera', desc: 'Toca los bloques para que salgan volando hacia donde apunta su flecha', help: 'Toca un bloque y sale volando del tablero hacia donde apunta su flecha, pero solo si nada se lo impide.\nTocar un bloque que está atascado detrás de otro te cuesta un ❤️. Vacía todo el tablero para superar el nivel.', status: 'Bloques: {n} · {h}', stuck: 'Ese bloque está atascado', lost: 'Te quedaste sin corazones' },
    fr: { name: 'Flèches dehors', desc: 'Touchez les blocs pour qu’ils s’envolent dans le sens de leur flèche', help: 'Touchez un bloc et il s’envole hors du plateau dans le sens de sa flèche, mais seulement si rien ne le gêne.\nToucher un bloc coincé derrière un autre coûte un ❤️. Videz tout le plateau pour réussir le niveau.', status: 'Blocs : {n} · {h}', stuck: 'Ce bloc est coincé', lost: 'Plus de cœurs' },
    pt: { name: 'Flechas fora', desc: 'Toque nos blocos para que saiam voando para onde aponta a flecha', help: 'Toque em um bloco e ele sai voando do tabuleiro para onde aponta a flecha, mas só se nada estiver no caminho.\nTocar em um bloco preso atrás de outro custa um ❤️. Esvazie todo o tabuleiro para passar de nível.', status: 'Blocos: {n} · {h}', stuck: 'Esse bloco está preso', lost: 'Acabaram os corações' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = ctx.scale(4, 9);
    const start = makeArrows(ctx.rng, n, 0.55 + d * 0.4);
    const grid = start.slice();
    const fullHearts = d < 0.3 ? 5 : d < 0.65 ? 4 : 3;
    let hearts = fullHearts;
    const saved = ctx.saved<{ gone: number[]; hearts: number }>();
    if (saved) { saved.gone.forEach((i) => (grid[i] = -1)); hearts = saved.hearts; }
    ctx.autosave(() => (grid.some((v, i) => v !== start[i]) || hearts < fullHearts ? { gone: grid.flatMap((v, i) => (v !== start[i] ? [i] : [])), hearts } : undefined));
    let over = false;

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 4, max: 64 });
    board.classList.add('ao-board');
    const cells = grid.map((dir, i) => {
      const el = h('button', { class: `cell ao-cell ao-d${dir}`, onclick: () => tap(i) }, dir >= 0 ? ARROW[dir] : '');
      el.style.fontSize = cs * 0.5 + 'px';
      if (dir < 0) el.classList.add('gone');
      board.append(el);
      return el;
    });
    ctx.root.append(board);

    const left = () => grid.filter((v) => v >= 0).length;
    const info = () => ctx.setInfo(ctx.t('status', { n: left(), h: '❤️'.repeat(Math.max(0, hearts)) }));

    function tap(i: number) {
      if (over || grid[i] < 0) return;
      const dir = grid[i];
      const el = cells[i];
      el.classList.remove('hint');
      if (!canFly(grid, n, i)) {
        hearts--;
        ctx.sfx('bad');
        ctx.vibrate(80);
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
        info();
        if (hearts <= 0) { over = true; ctx.timeout(500, () => ctx.gameOver({ text: ctx.t('lost') })); }
        return;
      }
      grid[i] = -1;
      ctx.sfx('pop');
      const far = (n + 1) * (cs + 4);
      el.style.transform = `translate(${DX[dir] * far}px, ${DY[dir] * far}px)`;
      el.classList.add('flying');
      ctx.timeout(400, () => el.classList.add('gone'));
      info();
      if (!left()) { over = true; ctx.timeout(450, () => ctx.win()); }
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (over) return;
      const i = grid.findIndex((v, k) => v >= 0 && canFly(grid, n, k));
      if (i < 0) return;
      cells[i].classList.remove('hint');
      void cells[i].offsetWidth;
      cells[i].classList.add('hint');
      ctx.sfx('tap');
    });
    info();
  },
};

export default game;

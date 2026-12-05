import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

const COLS = 7, ROWS = 6;
/** Board cells by row from the top: 0 empty, 1 player, 2 computer. */
export type Grid = number[];

export const dropRow = (b: Grid, c: number) => {
  for (let r = ROWS - 1; r >= 0; r--) if (!b[r * COLS + c]) return r;
  return -1;
};

/** The four cells of a line of `who`, or null. */
export function winLine(b: Grid, who: number): number[] | null {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const line = [0, 1, 2, 3].map((k) => [r + dr * k, c + dc * k]);
      if (line.every(([y, x]) => y >= 0 && y < ROWS && x >= 0 && x < COLS && b[y * COLS + x] === who)) return line.map(([y, x]) => y * COLS + x);
    }
  }
  return null;
}

const score = (b: Grid) => {
  let s = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (b[r * COLS + c] === 2 && c === 3) s += 3;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells: number[] = [];
      for (let k = 0; k < 4; k++) {
        const y = r + dr * k, x = c + dc * k;
        if (y < 0 || y >= ROWS || x < 0 || x >= COLS) break;
        cells.push(b[y * COLS + x]);
      }
      if (cells.length < 4) continue;
      const mine = cells.filter((v) => v === 2).length, theirs = cells.filter((v) => v === 1).length;
      if (mine && theirs) continue;
      s += [0, 1, 5, 40][mine] ?? 0;
      s -= [0, 1, 6, 60][theirs] ?? 0;
    }
  }
  return s;
};

const ORDER = [3, 2, 4, 1, 5, 0, 6];

function search(b: Grid, depth: number, who: number, alpha: number, beta: number): number {
  if (winLine(b, 2)) return 100000 + depth;
  if (winLine(b, 1)) return -100000 - depth;
  const cols = ORDER.filter((c) => dropRow(b, c) >= 0);
  if (!cols.length) return 0;
  if (!depth) return score(b);
  let best = who === 2 ? -Infinity : Infinity;
  for (const c of cols) {
    const r = dropRow(b, c);
    b[r * COLS + c] = who;
    const v = search(b, depth - 1, who === 2 ? 1 : 2, alpha, beta);
    b[r * COLS + c] = 0;
    if (who === 2) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
    else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (alpha >= beta) break;
  }
  return best;
}

/** The column the computer (2) plays, looking `depth` moves ahead. */
export function bestColumn(b: Grid, depth: number, rng: Rng, noise = 0, who = 2): number {
  const work = who === 2 ? b.slice() : b.map((v) => (v ? 3 - v : 0));
  const cols = ORDER.filter((c) => dropRow(work, c) >= 0);
  if (noise && rng.chance(noise)) return rng.pick(cols);
  let best = cols[0], bestScore = -Infinity;
  for (const c of cols) {
    const r = dropRow(work, c);
    work[r * COLS + c] = 2;
    const v = search(work, depth - 1, 1, -Infinity, Infinity) + rng.next();
    work[r * COLS + c] = 0;
    if (v > bestScore) { bestScore = v; best = c; }
  }
  return best;
}

const game: GameDef = {
  id: 'connect-four',
  icon: '🟡',
  category: 'board',
  mode: 'levels',
  strings: {
    en: { name: 'Four in a Row', desc: 'Line up four of your pieces before the computer', help: 'Tap a column to drop a piece; it falls to the lowest free spot. You play red and the computer plays yellow.\nThe first to line up four pieces in a row, a column or a diagonal wins. The computer gets stronger with each level.', status: 'Your turn', thinking: 'The computer is thinking…', lost: 'The computer made four in a row', draw: 'The board is full: it’s a draw' },
    es: { name: '4 en línea', desc: 'Alinea cuatro fichas antes que la máquina', help: 'Toca una columna para soltar una ficha; cae hasta el lugar libre más bajo. Tú juegas con rojas y la máquina con amarillas.\nGana quien primero alinee cuatro fichas en fila, columna o diagonal. La máquina juega mejor en cada nivel.', status: 'Tu turno', thinking: 'La máquina está pensando…', lost: 'La máquina hizo 4 en línea', draw: 'El tablero se llenó: empate' },
    fr: { name: 'Puissance 4', desc: 'Alignez quatre pions avant l’ordinateur', help: 'Touchez une colonne pour lâcher un pion ; il tombe à la place libre la plus basse. Vous jouez les rouges et l’ordinateur les jaunes.\nLe premier qui aligne quatre pions en ligne, en colonne ou en diagonale gagne. L’ordinateur joue mieux à chaque niveau.', status: 'À vous', thinking: 'L’ordinateur réfléchit…', lost: 'L’ordinateur a aligné quatre pions', draw: 'Le plateau est plein : match nul' },
    pt: { name: 'Quatro em linha', desc: 'Alinhe quatro peças antes do computador', help: 'Toque em uma coluna para soltar uma peça; ela cai até o lugar livre mais baixo. Você joga com as vermelhas e o computador com as amarelas.\nGanha quem primeiro alinhar quatro peças em linha, coluna ou diagonal. O computador joga melhor a cada nível.', status: 'Sua vez', thinking: 'O computador está pensando…', lost: 'O computador fez quatro em linha', draw: 'O tabuleiro encheu: empate' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const depth = d < 0.15 ? 1 : d < 0.35 ? 2 : d < 0.55 ? 4 : d < 0.8 ? 5 : 6;
    const noise = d < 0.1 ? 0.45 : d < 0.25 ? 0.2 : 0;
    let b: Grid = new Array(COLS * ROWS).fill(0);
    const saved = ctx.saved<{ b: Grid }>();
    if (saved?.b.length === b.length) b = saved.b;
    ctx.autosave(() => (b.some(Boolean) ? { b } : undefined));
    let busy = false;
    let hint = -1;
    let last = -1;
    let line: number[] = [];

    const { board } = makeBoard(ctx.root, COLS, ROWS, { gap: 4, max: 60, pad: 10 });
    board.classList.add('c4-board');
    const cells = b.map((_, i) => {
      const c = h('button', { class: 'cell c4-cell', onclick: () => tap(i % COLS) });
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    function render() {
      cells.forEach((c, i) => {
        c.className = 'cell c4-cell' + (b[i] ? ` p${b[i]}` : '') + (i === last ? ' drop' : '') + (line.includes(i) ? ' won' : '') + (!busy && i % COLS === hint && dropRow(b, hint) === Math.floor(i / COLS) ? ' hint' : '');
      });
      ctx.setInfo(busy ? ctx.t('thinking') : ctx.t('status'));
    }

    const full = () => b.every(Boolean);
    function computer() {
      const c = bestColumn(b, depth, ctx.rng, noise);
      const r = dropRow(b, c);
      b[r * COLS + c] = 2;
      last = r * COLS + c;
      ctx.sfx('pop');
      busy = false;
      const won = winLine(b, 2);
      if (won) { line = won; busy = true; render(); ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('lost') })); return; }
      render();
      if (full()) ctx.gameOver({ text: ctx.t('draw') });
    }

    function tap(c: number) {
      if (busy) return;
      const r = dropRow(b, c);
      if (r < 0) return;
      b[r * COLS + c] = 1;
      last = r * COLS + c;
      hint = -1;
      ctx.sfx('tap');
      const won = winLine(b, 1);
      busy = true;
      if (won) { line = won; render(); ctx.win(); return; }
      render();
      if (full()) { ctx.gameOver({ text: ctx.t('draw') }); return; }
      ctx.timeout(400, computer);
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (busy) return;
      hint = bestColumn(b, Math.max(4, depth), ctx.rng, 0, 1);
      render();
    });
    render();
  },
};

export default game;

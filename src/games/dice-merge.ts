import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

export const N = 5;
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const DIE_COLORS = ['', '#f7f7f7', '#9fd8f5', '#8fd16a', '#f5c542', '#f08a3c', '#e8505b'];

/** A piece: one or two dice; the second one is to the right (dir 0) or below (dir 1) the first. */
export interface Piece { dice: number[]; dir: number }

const near = (i: number) => {
  const x = i % N, y = Math.floor(i / N);
  return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a);
};

/** Squares a piece covers when its first die goes on `i`, or null if it does not fit there. */
export function spots(board: number[], p: Piece, i: number): number[] | null {
  const out = [i];
  if (p.dice.length > 1) {
    const x = i % N, y = Math.floor(i / N);
    if (p.dir === 0 ? x + 1 >= N : y + 1 >= N) return null;
    out.push(p.dir === 0 ? i + 1 : i + N);
  }
  return out.every((k) => !board[k]) ? out : null;
}

export function fitsAnywhere(board: number[], p: Piece): boolean {
  for (const dir of p.dice.length > 1 ? [0, 1] : [0]) {
    for (let i = 0; i < N * N; i++) if (spots(board, { ...p, dir }, i)) return true;
  }
  return false;
}

/**
 * Three or more equal dice touching each other merge into one die one higher on the
 * square just played; three sixes clear the squares around them. Returns the points.
 */
export function settle(board: number[], placed: number[]): number {
  let points = 0, chain = 1;
  for (const start of placed) {
    for (let v = board[start]; v; v = board[start]) {
      const group = new Set([start]);
      const stack = [start];
      while (stack.length) for (const j of near(stack.pop()!)) if (!group.has(j) && board[j] === v) { group.add(j); stack.push(j); }
      if (group.size < 3) break;
      group.forEach((j) => (board[j] = 0));
      points += v * group.size * 10 * chain;
      chain++;
      if (v === 6) {
        const x = start % N, y = Math.floor(start / N);
        for (let b = y - 1; b <= y + 1; b++) for (let a = x - 1; a <= x + 1; a++) if (a >= 0 && b >= 0 && a < N && b < N) { points += board[b * N + a] * 10; board[b * N + a] = 0; }
        points += 200;
        break;
      }
      board[start] = v + 1;
    }
  }
  return points;
}

export function nextPiece(rng: Rng, score: number): Piece {
  const top = Math.min(5, 3 + Math.floor(score / 400));
  const die = () => rng.int(1, top);
  return rng.chance(0.45) ? { dice: [die()], dir: 0 } : { dice: [die(), die()], dir: rng.int(0, 1) };
}

const game: GameDef = {
  id: 'dice-merge',
  icon: '🎲',
  category: 'numbers',
  mode: 'score',
  strings: {
    en: { name: 'Dice Merge', desc: 'Put three equal dice together to merge them into a higher one', help: 'Tap a square to place the dice shown below; tap them to turn a pair around.\nThree or more equal dice touching each other merge into one die one point higher, on the square you just played. Three sixes explode and clear the squares around them. The game ends when the next piece does not fit.', score: 'Score: {n}', turn: 'Turn' },
    es: { name: 'Dados fusión', desc: 'Junta tres dados iguales para fusionarlos en uno mayor', help: 'Toca un cuadro para colocar los dados que aparecen abajo; tócalos para girar una pareja.\nTres o más dados iguales que se tocan se fusionan en un dado con un punto más, en el cuadro que acabas de jugar. Tres seises explotan y vacían los cuadros de alrededor. La partida termina cuando la siguiente pieza no cabe.', score: 'Puntos: {n}', turn: 'Girar' },
    fr: { name: 'Fusion de dés', desc: 'Réunissez trois dés égaux pour les fusionner en un plus grand', help: 'Touchez une case pour poser les dés affichés en bas ; touchez-les pour tourner une paire.\nTrois dés égaux ou plus qui se touchent fusionnent en un dé d’un point de plus, sur la case que vous venez de jouer. Trois six explosent et vident les cases autour. La partie se termine quand la pièce suivante ne rentre plus.', score: 'Score : {n}', turn: 'Tourner' },
    pt: { name: 'Fusão de dados', desc: 'Junte três dados iguais para fundi-los em um maior', help: 'Toque em um quadrado para colocar os dados que aparecem embaixo; toque neles para girar um par.\nTrês ou mais dados iguais que se tocam se fundem em um dado com um ponto a mais, no quadrado que você acabou de jogar. Três seis explodem e esvaziam os quadrados em volta. A partida termina quando a próxima peça não cabe.', score: 'Pontos: {n}', turn: 'Girar' },
  },
  start(ctx) {
    let board = new Array(N * N).fill(0);
    let score = 0;
    let piece = nextPiece(ctx.rng, 0);
    const saved = ctx.saved<{ board: number[]; score: number; piece: Piece }>();
    if (saved?.board.length === board.length) ({ board, score, piece } = saved);
    ctx.autosave(() => (score || board.some(Boolean) ? { board, score, piece } : undefined));
    let over = false;

    const { board: grid, cs } = makeBoard(ctx.root, N, N, { gap: 6, max: 70, reserveH: 130 });
    const cells = board.map((_, i) => {
      const el = h('button', { class: 'cell dm-cell', onclick: () => place(i) });
      el.style.fontSize = cs * 0.85 + 'px';
      grid.append(el);
      return el;
    });
    const tray = h('button', { class: 'dm-tray', onclick: () => turn() });
    ctx.root.append(grid, tray);

    const die = (v: number, size: number) => {
      const el = h('span', { class: 'dm-die', style: `background:${DIE_COLORS[v]};width:${size}px;height:${size}px;font-size:${size * 1.05}px` }, FACES[v]);
      return el;
    };
    function render(changed: number[] = []) {
      board.forEach((v, i) => {
        cells[i].replaceChildren(v ? die(v, cs * 0.86) : '');
        if (changed.includes(i) && v) { cells[i].classList.remove('merge'); void cells[i].offsetWidth; cells[i].classList.add('merge'); }
      });
      tray.replaceChildren(h('span', { class: 'dm-piece' + (piece.dir ? ' vertical' : '') }, piece.dice.map((v) => die(v, cs * 0.7))));
      ctx.setInfo(ctx.t('score', { n: score }));
    }
    function turn() {
      if (over || piece.dice.length < 2) return;
      // Right, below, then the same with the dice swapped.
      if (piece.dir === 1) piece = { dice: [piece.dice[1], piece.dice[0]], dir: 0 };
      else piece = { ...piece, dir: 1 };
      ctx.sfx('tap');
      render();
    }
    function place(i: number) {
      if (over) return;
      const at = spots(board, piece, i);
      if (!at) { cells[i].classList.remove('flash-bad'); void cells[i].offsetWidth; cells[i].classList.add('flash-bad'); ctx.sfx('bad'); return; }
      at.forEach((k, j) => (board[k] = piece.dice[j]));
      const before = board.slice();
      const got = settle(board, at);
      score += got + piece.dice.length;
      ctx.sfx(got ? 'good' : 'pop');
      if (got) ctx.vibrate(25);
      piece = nextPiece(ctx.rng, score);
      render(board.flatMap((v, k) => (v !== before[k] ? [k] : [])));
      if (!fitsAnywhere(board, piece)) { over = true; ctx.timeout(600, () => ctx.gameOver({ score })); }
    }
    render();
  },
};

export default game;

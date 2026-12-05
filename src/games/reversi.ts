import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

/** Board cells: 0 empty, 1 player (dark), 2 computer (light). */
export type Disc = 0 | 1 | 2;
const N = 8;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Corners are worth a lot; the squares next to them give corners away. */
const WEIGHTS = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -50, -2, -2, -2, -2, -50, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -50, -2, -2, -2, -2, -50, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];

export function initial(): Disc[] {
  const b = new Array<Disc>(N * N).fill(0);
  b[27] = 2; b[36] = 2; b[28] = 1; b[35] = 1;
  return b;
}

/** Discs that a move at `i` by `who` would flip (empty when the move is not allowed). */
export function flips(b: Disc[], i: number, who: Disc): number[] {
  if (b[i]) return [];
  const other = who === 1 ? 2 : 1;
  const out: number[] = [];
  const x0 = i % N, y0 = Math.floor(i / N);
  for (const [dx, dy] of DIRS) {
    const line: number[] = [];
    let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === other) { line.push(y * N + x); x += dx; y += dy; }
    if (line.length && x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === who) out.push(...line);
  }
  return out;
}

export const movesFor = (b: Disc[], who: Disc) => b.flatMap((_, i) => (flips(b, i, who).length ? [i] : []));

export function play(b: Disc[], i: number, who: Disc): Disc[] {
  const next = b.slice();
  for (const f of flips(b, i, who)) next[f] = who;
  next[i] = who;
  return next;
}

const evaluate = (b: Disc[]) => {
  let s = 0;
  b.forEach((v, i) => { if (v === 2) s += WEIGHTS[i]; else if (v === 1) s -= WEIGHTS[i]; });
  return s + 5 * (movesFor(b, 2).length - movesFor(b, 1).length);
};

function search(b: Disc[], depth: number, who: Disc, alpha: number, beta: number): number {
  const moves = movesFor(b, who);
  const other: Disc = who === 1 ? 2 : 1;
  if (!moves.length) {
    if (!movesFor(b, other).length) {
      const diff = b.filter((v) => v === 2).length - b.filter((v) => v === 1).length;
      return diff * 1000;
    }
    return depth ? search(b, depth - 1, other, alpha, beta) : evaluate(b);
  }
  if (!depth) return evaluate(b);
  if (who === 2) {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(play(b, m, 2), depth - 1, 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(play(b, m, 1), depth - 1, 2, alpha, beta));
    beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's move: looks `depth` moves ahead; with `noise`, sometimes picks a weaker one. */
export function bestMove(b: Disc[], depth: number, rng: Rng, noise = 0): number {
  const moves = rng.shuffle(movesFor(b, 2));
  if (!moves.length) return -1;
  if (noise && rng.chance(noise)) return moves[0];
  let best = moves[0], score = -Infinity;
  for (const m of moves) {
    const s = search(play(b, m, 2), depth - 1, 1, -Infinity, Infinity);
    if (s > score) { score = s; best = m; }
  }
  return best;
}

const game: GameDef = {
  id: 'reversi',
  icon: '⚪',
  category: 'board',
  mode: 'levels',
  strings: {
    en: { name: 'Reversi', desc: 'Surround the computer’s discs to turn them your color', help: 'You play the dark discs. Place a disc so that it closes a line (straight or diagonal) of the computer’s discs between yours: they all turn dark. The dots show where you can play.\nIf someone cannot play, they pass. When the board is full or nobody can play, whoever has more discs wins. The computer gets stronger with each level.', status: 'You: {a} · Computer: {b}', thinking: 'The computer is thinking…', pass: 'Nobody can play there: pass', lost: 'The computer won', draw: 'It’s a draw' },
    es: { name: 'Reversi', desc: 'Encierra las fichas de la máquina para voltearlas', help: 'Juegas con las fichas oscuras. Pon una ficha de modo que encierre una línea (recta o diagonal) de fichas de la máquina entre las tuyas: todas se vuelven oscuras. Los puntos muestran dónde puedes jugar.\nSi alguien no puede jugar, pasa. Cuando el tablero se llena o nadie puede jugar, gana quien tenga más fichas. La máquina juega mejor en cada nivel.', status: 'Tú: {a} · Máquina: {b}', thinking: 'La máquina está pensando…', pass: 'No hay jugada: pasa el turno', lost: 'Ganó la máquina', draw: 'Empate' },
    fr: { name: 'Reversi', desc: 'Encadrez les pions de l’ordinateur pour les retourner', help: 'Vous jouez les pions foncés. Posez un pion de façon à encadrer une ligne (droite ou diagonale) de pions de l’ordinateur entre les vôtres : ils deviennent tous foncés. Les points montrent où vous pouvez jouer.\nSi quelqu’un ne peut pas jouer, il passe. Quand le plateau est plein ou que personne ne peut jouer, celui qui a le plus de pions gagne. L’ordinateur joue mieux à chaque niveau.', status: 'Vous : {a} · Ordinateur : {b}', thinking: 'L’ordinateur réfléchit…', pass: 'Aucun coup possible : on passe', lost: 'L’ordinateur a gagné', draw: 'Match nul' },
    pt: { name: 'Reversi', desc: 'Cerque as peças do computador para virá-las', help: 'Você joga com as peças escuras. Coloque uma peça de modo a cercar uma linha (reta ou diagonal) de peças do computador entre as suas: todas ficam escuras. Os pontos mostram onde você pode jogar.\nSe alguém não puder jogar, passa a vez. Quando o tabuleiro enche ou ninguém pode jogar, ganha quem tiver mais peças. O computador joga melhor a cada nível.', status: 'Você: {a} · Computador: {b}', thinking: 'O computador está pensando…', pass: 'Sem jogada: passa a vez', lost: 'O computador ganhou', draw: 'Empate' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const depth = d < 0.2 ? 1 : d < 0.45 ? 2 : d < 0.7 ? 3 : 4;
    const noise = d < 0.1 ? 0.5 : d < 0.25 ? 0.25 : 0;
    let b = initial();
    const saved = ctx.saved<{ b: Disc[] }>();
    if (saved?.b.length === N * N) b = saved.b;
    ctx.autosave(() => (b.filter(Boolean).length > 4 ? { b } : undefined));
    let busy = false;
    let last = -1;
    let hint: number[] = [];

    const { board, cs } = makeBoard(ctx.root, N, N, { gap: 2, max: 56, pad: 8 });
    board.classList.add('rv-board');
    const cells = b.map((_, i) => {
      const c = h('button', { class: 'cell rv-cell', onclick: () => tap(i) });
      board.append(c);
      return c;
    });
    board.style.setProperty('--disc', cs * 0.8 + 'px');
    ctx.root.append(board);

    const count = (v: Disc) => b.filter((x) => x === v).length;
    function render(msg?: string) {
      const mine = busy ? [] : movesFor(b, 1);
      cells.forEach((c, i) => {
        c.replaceChildren(b[i] ? h('span', { class: `rv-disc p${b[i]}` }) : mine.includes(i) ? h('span', { class: 'rv-dot' + (hint.includes(i) ? ' hint' : '') }) : '');
        c.classList.toggle('last', i === last);
      });
      ctx.setInfo(msg ?? (busy ? ctx.t('thinking') : ctx.t('status', { a: count(1), b: count(2) })));
    }

    function finish() {
      const me = count(1), cpu = count(2);
      if (me > cpu) ctx.win();
      else ctx.gameOver({ text: me === cpu ? ctx.t('draw') : ctx.t('lost') });
    }

    function computer() {
      if (!movesFor(b, 2).length) {
        busy = false;
        if (!movesFor(b, 1).length) return finish();
        render(ctx.t('pass'));
        return;
      }
      const m = bestMove(b, depth, ctx.rng, noise);
      b = play(b, m, 2);
      last = m;
      ctx.sfx('pop');
      if (movesFor(b, 1).length) { busy = false; render(); return; }
      if (!movesFor(b, 2).length) { render(); return finish(); }
      render(ctx.t('pass'));
      ctx.timeout(900, computer);
    }

    function tap(i: number) {
      if (busy || !flips(b, i, 1).length) return;
      b = play(b, i, 1);
      last = i;
      hint = [];
      ctx.sfx('tap');
      busy = true;
      render();
      ctx.timeout(450, computer);
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (busy) return;
      const moves = movesFor(b, 1);
      if (!moves.length) return;
      // Ask the computer's own search which move it would fear most.
      const flipped = b.map((v) => (v === 1 ? 2 : v === 2 ? 1 : 0) as Disc);
      hint = [bestMove(flipped, Math.max(2, depth), ctx.rng)];
      render();
    });

    if (!movesFor(b, 1).length) { busy = true; render(); ctx.timeout(500, computer); }
    else render();
  },
};

export default game;

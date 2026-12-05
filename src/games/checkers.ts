import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

const N = 8;
/** Pieces: 0 empty, 1 player man, 2 computer man, 3 player king, 4 computer king. */
export type Board = number[];
export interface Move { path: number[]; captured: number[] }

const owner = (p: number) => (p === 1 || p === 3 ? 1 : p === 2 || p === 4 ? 2 : 0);
const isKing = (p: number) => p >= 3;

export function initial(): Board {
  const b = new Array(N * N).fill(0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if ((x + y) % 2 === 0) continue;
    if (y < 3) b[y * N + x] = 2;
    if (y > 4) b[y * N + x] = 1;
  }
  return b;
}

const dirsOf = (p: number) => (isKing(p) ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : owner(p) === 1 ? [[1, -1], [-1, -1]] : [[1, 1], [-1, 1]]);
const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;

/** Every jump sequence of the piece at `from` (men and kings move one square; captures are compulsory and chain). */
function jumps(b: Board, from: number, piece: number, captured: number[], path: number[]): Move[] {
  const x0 = from % N, y0 = Math.floor(from / N);
  const out: Move[] = [];
  for (const [dx, dy] of dirsOf(piece)) {
    const mx = x0 + dx, my = y0 + dy, tx = x0 + 2 * dx, ty = y0 + 2 * dy;
    if (!inside(tx, ty)) continue;
    const mid = my * N + mx, to = ty * N + tx;
    if (owner(b[mid]) !== 3 - owner(piece) || captured.includes(mid) || (b[to] && to !== path[0])) continue;
    const nextPath = [...path, to], nextCaptured = [...captured, mid];
    // A man that reaches the far row is crowned and the move ends there.
    const crowned = !isKing(piece) && (ty === 0 || ty === N - 1);
    const more = crowned ? [] : jumps(b, to, piece, nextCaptured, nextPath);
    if (more.length) out.push(...more);
    else out.push({ path: nextPath, captured: nextCaptured });
  }
  return out;
}

export function legalMoves(b: Board, who: number): Move[] {
  const caps: Move[] = [];
  const steps: Move[] = [];
  b.forEach((p, i) => {
    if (owner(p) !== who) return;
    caps.push(...jumps(b, i, p, [], [i]));
    const x = i % N, y = Math.floor(i / N);
    for (const [dx, dy] of dirsOf(p)) {
      if (inside(x + dx, y + dy) && !b[(y + dy) * N + x + dx]) steps.push({ path: [i, (y + dy) * N + x + dx], captured: [] });
    }
  });
  return caps.length ? caps : steps;
}

export function apply(b: Board, m: Move): Board {
  const next = b.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  let piece = next[from];
  next[from] = 0;
  m.captured.forEach((c) => (next[c] = 0));
  const y = Math.floor(to / N);
  if (piece === 1 && y === 0) piece = 3;
  if (piece === 2 && y === N - 1) piece = 4;
  next[to] = piece;
  return next;
}

const evaluate = (b: Board) => {
  let s = 0;
  b.forEach((p, i) => {
    if (!p) return;
    const y = Math.floor(i / N);
    const v = isKing(p) ? 30 : 10 + (owner(p) === 2 ? y : N - 1 - y) * 0.5;
    s += owner(p) === 2 ? v : -v;
  });
  return s;
};

function search(b: Board, depth: number, who: number, alpha: number, beta: number): number {
  const moves = legalMoves(b, who);
  if (!moves.length) return who === 2 ? -1000 - depth : 1000 + depth;
  if (!depth) return evaluate(b);
  let best = who === 2 ? -Infinity : Infinity;
  for (const m of moves) {
    const v = search(apply(b, m), depth - 1, 3 - who, alpha, beta);
    if (who === 2) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
    else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (alpha >= beta) break;
  }
  return best;
}

export function bestMove(b: Board, depth: number, rng: Rng, noise = 0, who = 2): Move | null {
  const moves = rng.shuffle(legalMoves(b, who));
  if (!moves.length) return null;
  if (noise && rng.chance(noise)) return moves[0];
  let best = moves[0], score = who === 2 ? -Infinity : Infinity;
  for (const m of moves) {
    const v = search(apply(b, m), depth - 1, 3 - who, -Infinity, Infinity);
    if (who === 2 ? v > score : v < score) { score = v; best = m; }
  }
  return best;
}

const game: GameDef = {
  id: 'checkers',
  icon: '♟️',
  category: 'board',
  mode: 'levels',
  strings: {
    en: { name: 'Checkers', desc: 'Capture all the computer’s pieces', help: 'Pieces move one square diagonally forward. Jump over an enemy piece to capture it; capturing is compulsory and you keep jumping while you can.\nA piece that reaches the far side becomes a king ♛ and can move backwards too. You win when the computer has no pieces or cannot move. Tap a piece and then where it goes.', status: 'You: {a} · Computer: {b}', thinking: 'The computer is thinking…', lost: 'The computer won', draw: 'Too many moves without captures: it’s a draw' },
    es: { name: 'Damas', desc: 'Captura todas las fichas de la máquina', help: 'Las fichas avanzan una casilla en diagonal. Salta sobre una ficha rival para capturarla; capturar es obligatorio y sigues saltando mientras puedas.\nLa ficha que llega al otro lado se corona ♛ y también puede ir hacia atrás. Ganas cuando la máquina se queda sin fichas o sin jugadas. Toca una ficha y luego a dónde va.', status: 'Tú: {a} · Máquina: {b}', thinking: 'La máquina está pensando…', lost: 'Ganó la máquina', draw: 'Demasiadas jugadas sin capturas: empate' },
    fr: { name: 'Dames', desc: 'Prenez tous les pions de l’ordinateur', help: 'Les pions avancent d’une case en diagonale. Sautez par-dessus un pion adverse pour le prendre ; la prise est obligatoire et vous continuez à sauter tant que vous pouvez.\nUn pion qui atteint l’autre côté devient une dame ♛ et peut aussi reculer. Vous gagnez quand l’ordinateur n’a plus de pions ou ne peut plus jouer. Touchez un pion puis sa destination.', status: 'Vous : {a} · Ordinateur : {b}', thinking: 'L’ordinateur réfléchit…', lost: 'L’ordinateur a gagné', draw: 'Trop de coups sans prise : match nul' },
    pt: { name: 'Damas', desc: 'Capture todas as peças do computador', help: 'As peças avançam uma casa na diagonal. Pule sobre uma peça adversária para capturá-la; capturar é obrigatório e você continua pulando enquanto puder.\nA peça que chega ao outro lado vira dama ♛ e também pode voltar. Você ganha quando o computador fica sem peças ou sem jogadas. Toque em uma peça e depois no destino.', status: 'Você: {a} · Computador: {b}', thinking: 'O computador está pensando…', lost: 'O computador ganhou', draw: 'Muitas jogadas sem captura: empate' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const depth = d < 0.2 ? 1 : d < 0.45 ? 2 : d < 0.7 ? 4 : 5;
    const noise = d < 0.1 ? 0.5 : d < 0.25 ? 0.25 : 0;
    let b = initial();
    let quiet = 0;
    const saved = ctx.saved<{ b: Board; quiet: number }>();
    if (saved?.b.length === N * N) ({ b, quiet } = saved);
    ctx.autosave(() => ({ b, quiet }));
    let busy = false;
    let sel = -1;
    let lastPath: number[] = [];
    let hint: Move | null = null;

    const { board } = makeBoard(ctx.root, N, N, { gap: 0, max: 56 });
    board.classList.add('ck-board');
    const cells = b.map((_, i) => {
      const dark = (i % N + Math.floor(i / N)) % 2 === 1;
      const c = h('button', { class: 'ck-cell' + (dark ? ' dark' : ''), onclick: () => tap(i) });
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const count = (who: number) => b.filter((p) => owner(p) === who).length;
    function render() {
      const moves = busy ? [] : legalMoves(b, 1);
      const targets = moves.filter((m) => m.path[0] === sel).map((m) => m.path[m.path.length - 1]);
      const movable = new Set(moves.map((m) => m.path[0]));
      cells.forEach((c, i) => {
        const p = b[i];
        c.replaceChildren(p ? h('span', { class: `ck-piece p${owner(p)}` + (isKing(p) ? ' king' : '') }, isKing(p) ? '♛' : '') : targets.includes(i) ? h('span', { class: 'ck-dot' }) : '');
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('can', !busy && sel < 0 && movable.has(i));
        c.classList.toggle('last', lastPath.includes(i));
        c.classList.toggle('hint', !!hint && (hint.path[0] === i || hint.path[hint.path.length - 1] === i));
      });
      ctx.setInfo(busy ? ctx.t('thinking') : ctx.t('status', { a: count(1), b: count(2) }));
    }

    const after = (m: Move) => { quiet = m.captured.length ? 0 : quiet + 1; };
    function computer() {
      const m = bestMove(b, depth, ctx.rng, noise);
      if (!m) { busy = false; render(); ctx.win(); return; }
      b = apply(b, m);
      after(m);
      lastPath = m.path;
      ctx.sfx(m.captured.length ? 'bad' : 'pop');
      busy = false;
      render();
      if (!legalMoves(b, 1).length) ctx.gameOver({ text: ctx.t('lost') });
      else if (quiet >= 60) ctx.gameOver({ text: ctx.t('draw') });
    }

    function tap(i: number) {
      if (busy) return;
      const moves = legalMoves(b, 1);
      if (owner(b[i]) === 1 && moves.some((m) => m.path[0] === i)) { sel = i; ctx.sfx('tap'); render(); return; }
      const m = moves.find((mv) => mv.path[0] === sel && mv.path[mv.path.length - 1] === i);
      if (!m) { if (owner(b[i]) === 1) { ctx.sfx('bad'); ctx.vibrate(); } return; }
      b = apply(b, m);
      after(m);
      lastPath = m.path;
      sel = -1;
      hint = null;
      ctx.sfx(m.captured.length ? 'good' : 'move');
      busy = true;
      render();
      if (!legalMoves(b, 2).length) { ctx.win(); return; }
      if (quiet >= 60) { ctx.gameOver({ text: ctx.t('draw') }); return; }
      ctx.timeout(450, computer);
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (busy) return;
      hint = bestMove(b, Math.max(3, depth), ctx.rng, 0, 1);
      sel = hint ? hint.path[0] : -1;
      render();
    });
    render();
  },
};

export default game;

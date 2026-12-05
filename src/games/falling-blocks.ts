import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

const COLS = 10, ROWS = 20;

/** The seven pieces of four squares, as [x, y] cells inside their box. */
export const PIECES: [number, number][][] = [
  [[0, 1], [1, 1], [2, 1], [3, 1]], // I
  [[1, 0], [2, 0], [1, 1], [2, 1]], // O
  [[1, 0], [0, 1], [1, 1], [2, 1]], // T
  [[1, 0], [2, 0], [0, 1], [1, 1]], // S
  [[0, 0], [1, 0], [1, 1], [2, 1]], // Z
  [[0, 0], [0, 1], [1, 1], [2, 1]], // J
  [[2, 0], [0, 1], [1, 1], [2, 1]], // L
];
const BOX = [4, 4, 3, 3, 3, 3, 3];
const PIECE_COLORS = ['#2ec4b6', '#ffc857', '#b06cff', '#3ddc97', '#ff5c6c', '#48b5ff', '#ff9f43'];
const LINE_SCORE = [0, 100, 300, 500, 800];

/** Cells of piece `p` after `r` quarter turns clockwise. */
export function cellsOf(p: number, r: number): [number, number][] {
  const n = BOX[p];
  let cells = PIECES[p];
  if (p === 1) return cells;
  for (let k = 0; k < ((r % 4) + 4) % 4; k++) cells = cells.map(([x, y]) => [n - 1 - y, x]);
  return cells;
}

/** Removes the full rows; returns how many there were. */
export function clearLines(grid: number[][]): number {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (grid[y].every((c) => c >= 0)) {
      grid.splice(y, 1);
      grid.unshift(new Array(COLS).fill(-1));
      cleared++;
      y++;
    }
  }
  return cleared;
}

const game: GameDef = {
  id: 'falling-blocks',
  icon: '🟦',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Falling Blocks', desc: 'Fit the falling pieces and clear lines', help: 'Pieces of four squares fall from the top. Move and turn them so they fill complete rows: full rows disappear and give points (more for several at once).\nTap the board to turn the piece, drag sideways to move it, drag down to drop it faster and swipe down quickly to drop it at once. The buttons below do the same.\nEvery ten lines the pieces fall faster. The game ends when the pile reaches the top.', status: 'Score: {s} · Lines: {l} · Speed: {v}', next: 'Next' },
    es: { name: 'Bloques que caen', desc: 'Encaja las piezas que caen y completa líneas', help: 'Caen piezas de cuatro cuadros. Muévelas y gíralas para completar filas: las filas llenas desaparecen y dan puntos (más si haces varias a la vez).\nToca el tablero para girar la pieza, arrastra a los lados para moverla, hacia abajo para bajarla más rápido y desliza rápido hacia abajo para soltarla de una vez. Los botones de abajo hacen lo mismo.\nCada diez líneas las piezas caen más rápido. La partida termina cuando la pila llega arriba.', status: 'Puntos: {s} · Líneas: {l} · Velocidad: {v}', next: 'Siguiente' },
    fr: { name: 'Blocs qui tombent', desc: 'Placez les pièces qui tombent et complétez des lignes', help: 'Des pièces de quatre carrés tombent. Déplacez-les et tournez-les pour compléter des lignes : les lignes pleines disparaissent et rapportent des points (plus si vous en faites plusieurs à la fois).\nTouchez le plateau pour tourner la pièce, glissez sur le côté pour la déplacer, vers le bas pour l’accélérer, et d’un coup rapide vers le bas pour la lâcher. Les boutons du bas font la même chose.\nToutes les dix lignes, les pièces tombent plus vite. La partie se termine quand la pile atteint le haut.', status: 'Score : {s} · Lignes : {l} · Vitesse : {v}', next: 'Suivante' },
    pt: { name: 'Blocos que caem', desc: 'Encaixe as peças que caem e complete linhas', help: 'Caem peças de quatro quadrados. Mova e gire as peças para completar fileiras: as fileiras cheias somem e dão pontos (mais se forem várias de uma vez).\nToque no tabuleiro para girar a peça, arraste para os lados para movê-la, para baixo para descer mais rápido e deslize rápido para baixo para soltá-la de uma vez. Os botões de baixo fazem o mesmo.\nA cada dez linhas as peças caem mais rápido. O jogo termina quando a pilha chega ao topo.', status: 'Pontos: {s} · Linhas: {l} · Velocidade: {v}', next: 'Próxima' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.66);
    const cs = Math.floor(Math.min((W - 110) / COLS, (H - 16) / ROWS));
    const ox = 8, oy = Math.floor((H - cs * ROWS) / 2);
    const px = ox + cs * COLS + 14;
    const grid: number[][] = Array.from({ length: ROWS }, () => new Array(COLS).fill(-1));
    let bag: number[] = [];
    const nextPiece = () => {
      if (!bag.length) bag = ctx.rng.shuffle([0, 1, 2, 3, 4, 5, 6]);
      return bag.pop()!;
    };
    let cur = { p: nextPiece(), r: 0, x: 3, y: 0 };
    let next = nextPiece();
    let score = 0, lines = 0, dead = false;
    let fall = 0, lock = 0, flash = 0;
    const speed = () => 1 + Math.floor(lines / 10);
    const interval = () => Math.max(0.06, 0.8 * 0.83 ** (speed() - 1));

    const fits = (p: number, r: number, x: number, y: number) => cellsOf(p, r).every(([cx, cy]) => {
      const gx = x + cx, gy = y + cy;
      return gx >= 0 && gx < COLS && gy < ROWS && (gy < 0 || grid[gy][gx] < 0);
    });
    const spawn = () => {
      cur = { p: next, r: 0, x: 3, y: next === 0 ? -1 : 0 };
      next = nextPiece();
      if (!fits(cur.p, cur.r, cur.x, cur.y)) {
        dead = true;
        ctx.sfx('lose');
        ctx.gameOver({ score });
      }
    };
    const move = (dx: number) => {
      if (dead || !fits(cur.p, cur.r, cur.x + dx, cur.y)) return false;
      cur.x += dx;
      lock = 0;
      return true;
    };
    const rotate = () => {
      if (dead) return;
      const r = cur.r + 1;
      for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) {
        if (fits(cur.p, r, cur.x + kx, cur.y + ky)) { cur.r = r; cur.x += kx; cur.y += ky; lock = 0; ctx.sfx('tap'); return; }
      }
    };
    const place = () => {
      for (const [cx, cy] of cellsOf(cur.p, cur.r)) {
        if (cur.y + cy < 0) { dead = true; ctx.sfx('lose'); ctx.gameOver({ score }); return; }
        grid[cur.y + cy][cur.x + cx] = cur.p;
      }
      const n = clearLines(grid);
      if (n) {
        score += LINE_SCORE[n] * speed();
        lines += n;
        flash = 0.15;
        ctx.sfx(n >= 4 ? 'win' : 'good');
      } else ctx.sfx('pop');
      fall = 0;
      lock = 0;
      spawn();
    };
    const down = (soft: boolean) => {
      if (dead) return false;
      if (fits(cur.p, cur.r, cur.x, cur.y + 1)) { cur.y++; if (soft) score += 1; return true; }
      return false;
    };
    const drop = () => {
      if (dead) return;
      let n = 0;
      while (down(false)) n++;
      score += n * 2;
      place();
    };

    // Touch: tap turns, sideways drag moves one column per step, downward drag soft-drops, quick flick drops.
    let start: { x: number; y: number; t: number; mx: number; my: number; moved: boolean } | null = null;
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      const p = canvasPoint(canvas, W, H, e);
      start = { x: p.x, y: p.y, t: performance.now(), mx: p.x, my: p.y, moved: false };
      canvas.setPointerCapture(e.pointerId);
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => {
      if (!start) return;
      const p = canvasPoint(canvas, W, H, e);
      while (p.x - start.mx > cs * 0.9) { move(1); start.mx += cs * 0.9; start.moved = true; }
      while (start.mx - p.x > cs * 0.9) { move(-1); start.mx -= cs * 0.9; start.moved = true; }
      while (p.y - start.my > cs * 0.9) { down(true); start.my += cs * 0.9; start.moved = true; }
    });
    ctx.listen(canvas, 'pointerup', (e: PointerEvent) => {
      if (!start) return;
      const p = canvasPoint(canvas, W, H, e);
      const quick = performance.now() - start.t < 220;
      if (quick && p.y - start.y > cs * 2.5 && Math.abs(p.x - start.x) < cs * 2) drop();
      else if (!start.moved && Math.hypot(p.x - start.x, p.y - start.y) < cs * 0.6) rotate();
      start = null;
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'ArrowLeft') move(-1);
      else if (k === 'ArrowRight') move(1);
      else if (k === 'ArrowDown') down(true);
      else if (k === 'ArrowUp' || k === 'x') rotate();
      else if (k === ' ') { e.preventDefault(); drop(); }
      else return;
      e.preventDefault();
    });
    ctx.addTool('◀', () => move(-1));
    ctx.addTool('⟳', () => rotate());
    ctx.addTool('▶', () => move(1));
    ctx.addTool('⤓', () => drop());

    const cell = (x: number, y: number, color: string, alpha = 1) => {
      g.globalAlpha = alpha;
      g.fillStyle = color;
      g.beginPath(); g.roundRect(x + 1, y + 1, cs - 2, cs - 2, cs * 0.18); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(x + 3, y + 3, cs - 6, cs * 0.18);
      g.globalAlpha = 1;
    };

    ctx.loop((dt) => {
      if (!dead) {
        fall += dt;
        if (fits(cur.p, cur.r, cur.x, cur.y + 1)) {
          lock = 0;
          if (fall >= interval()) { fall = 0; cur.y++; }
        } else {
          lock += dt;
          if (lock >= 0.45) place();
        }
      }
      flash = Math.max(0, flash - dt);

      g.clearRect(0, 0, W, H);
      g.fillStyle = cssVar('--panel');
      g.fillRect(ox, oy, cs * COLS, cs * ROWS);
      g.strokeStyle = cssVar('--line');
      g.lineWidth = 0.5;
      for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(ox + x * cs, oy); g.lineTo(ox + x * cs, oy + cs * ROWS); g.stroke(); }
      for (let y = 1; y < ROWS; y++) { g.beginPath(); g.moveTo(ox, oy + y * cs); g.lineTo(ox + cs * COLS, oy + y * cs); g.stroke(); }
      grid.forEach((row, y) => row.forEach((c, x) => { if (c >= 0) cell(ox + x * cs, oy + y * cs, PIECE_COLORS[c]); }));
      if (!dead) {
        let gy = cur.y;
        while (fits(cur.p, cur.r, cur.x, gy + 1)) gy++;
        for (const [cx, cy] of cellsOf(cur.p, cur.r)) {
          if (gy + cy >= 0) cell(ox + (cur.x + cx) * cs, oy + (gy + cy) * cs, PIECE_COLORS[cur.p], 0.22);
          if (cur.y + cy >= 0) cell(ox + (cur.x + cx) * cs, oy + (cur.y + cy) * cs, PIECE_COLORS[cur.p]);
        }
      }
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 2})`; g.fillRect(ox, oy, cs * COLS, cs * ROWS); }
      g.fillStyle = cssVar('--muted');
      g.font = '600 15px sans-serif';
      g.textAlign = 'left';
      g.fillText(ctx.t('next'), px, oy + 16);
      const ncs = Math.min(cs * 0.8, (W - px - 6) / 4);
      for (const [cx, cy] of cellsOf(next, 0)) {
        g.fillStyle = PIECE_COLORS[next];
        g.beginPath(); g.roundRect(px + cx * ncs, oy + 30 + cy * ncs, ncs - 2, ncs - 2, 4); g.fill();
      }
      ctx.setInfo(ctx.t('status', { s: score, l: lines, v: speed() }));
    });
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { cellSize, COLORS } from './shared';

const N = 8;
type Shape = [number, number][];

const SHAPES: Shape[] = [
  [[0, 0]],
  [[0, 0], [1, 0]], [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [1, 1], [1, 2]], [[2, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]],
];

interface Piece { shape: Shape; color: string }

const game: GameDef = {
  id: 'block-fit',
  icon: '🧱',
  category: 'puzzle',
  mode: 'score',
  strings: {
    en: { name: 'Block Fit', desc: 'Place blocks and clear full rows and columns', help: 'Drag the pieces onto the board. When a row or column is completely filled, it is cleared and you score points.\nClearing several lines at once gives bonus points. The game ends when no piece fits.' },
    es: { name: 'Encaja bloques', desc: 'Coloca piezas y limpia filas y columnas llenas', help: 'Arrastra las piezas al tablero. Cuando una fila o columna se llena por completo, se limpia y sumas puntos.\nLimpiar varias líneas a la vez da puntos extra. La partida termina cuando ninguna pieza cabe.' },
    fr: { name: 'Blocs à caser', desc: 'Placez des blocs et videz lignes et colonnes', help: "Faites glisser les pièces sur la grille. Quand une ligne ou une colonne est pleine, elle s'efface et vous marquez des points.\nEffacer plusieurs lignes à la fois donne un bonus. La partie se termine quand aucune pièce ne rentre." },
    pt: { name: 'Encaixe blocos', desc: 'Encaixe peças e limpe linhas e colunas', help: 'Arraste as peças para o tabuleiro. Quando uma linha ou coluna fica cheia, ela é limpa e você ganha pontos.\nLimpar várias linhas de uma vez dá bônus. O jogo acaba quando nenhuma peça cabe.' },
  },
  start(ctx) {
    const grid: (string | null)[] = new Array(N * N).fill(null);
    let tray: (Piece | null)[] = [];
    let score = 0;
    const cs = cellSize(ctx.root, N, N + 4, 2, 20, 46);
    const board = h('div', { class: 'board bf-board' });
    board.style.cssText = `grid-template-columns:repeat(${N},${cs}px);grid-template-rows:repeat(${N},${cs}px);--gap:2px;width:auto;height:auto`;
    const cells = grid.map(() => {
      const c = h('div', { class: 'cell bf-cell' });
      board.append(c);
      return c;
    });
    const trayEl = h('div', { class: 'bf-tray' });
    trayEl.style.height = cs * 3 + 'px';
    ctx.root.append(h('div', { class: 'stack' }, board, trayEl));

    const fits = (p: Piece, x: number, y: number) =>
      p.shape.every(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < N && y + dy < N && !grid[(y + dy) * N + x + dx]);
    const fitsAnywhere = (p: Piece) => {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(p, x, y)) return true;
      return false;
    };

    const refill = () => {
      tray = [0, 1, 2].map(() => ({ shape: ctx.rng.pick(SHAPES), color: ctx.rng.pick(COLORS.slice(0, 9)) }));
    };

    const pieceEl = (p: Piece, size: number) => {
      const w = Math.max(...p.shape.map(([x]) => x)) + 1, hh = Math.max(...p.shape.map(([, y]) => y)) + 1;
      const el = h('div', { class: 'bf-piece' });
      el.style.cssText = `width:${w * size}px;height:${hh * size}px`;
      p.shape.forEach(([x, y]) => {
        const b = h('div', { class: 'bf-block' });
        b.style.cssText = `left:${x * size}px;top:${y * size}px;width:${size - 2}px;height:${size - 2}px;background:${p.color}`;
        el.append(b);
      });
      return el;
    };

    function render(preview?: { p: Piece; x: number; y: number; ok: boolean }) {
      cells.forEach((c, i) => {
        c.style.background = grid[i] ?? '';
        c.classList.remove('ghost', 'ghost-bad');
      });
      if (preview) preview.p.shape.forEach(([dx, dy]) => {
        const x = preview.x + dx, y = preview.y + dy;
        if (x >= 0 && y >= 0 && x < N && y < N) {
          const c = cells[y * N + x];
          c.classList.add(preview.ok ? 'ghost' : 'ghost-bad');
          if (preview.ok) c.style.background = preview.p.color;
        }
      });
      ctx.setInfo(ctx.t('score', { n: score }));
    }

    function renderTray() {
      trayEl.replaceChildren(...tray.map((p, i) => {
        const slot = h('div', { class: 'bf-slot' });
        if (p) {
          const el = pieceEl(p, Math.floor(cs * 0.62));
          slot.append(el);
          slot.addEventListener('pointerdown', (ev) => startDrag(i, ev));
          if (!fitsAnywhere(p)) slot.style.opacity = '0.35';
        }
        return slot;
      }));
    }

    function place(p: Piece, x: number, y: number) {
      p.shape.forEach(([dx, dy]) => (grid[(y + dy) * N + x + dx] = p.color));
      score += p.shape.length;
      const full: number[] = [];
      let lines = 0;
      for (let r = 0; r < N; r++) {
        const row = Array.from({ length: N }, (_, c) => r * N + c);
        if (row.every((i) => grid[i])) { full.push(...row); lines++; }
      }
      for (let c = 0; c < N; c++) {
        const col = Array.from({ length: N }, (_, r) => r * N + c);
        if (col.every((i) => grid[i])) { full.push(...col); lines++; }
      }
      if (lines) {
        score += lines * 10 * lines;
        full.forEach((i) => { grid[i] = null; cells[i].classList.add('pop'); setTimeout(() => cells[i].classList.remove('pop'), 200); });
        ctx.sfx('good');
      } else ctx.sfx('pop');
    }

    function startDrag(i: number, ev: PointerEvent) {
      const p = tray[i];
      if (!p) return;
      ev.preventDefault();
      const ghost = pieceEl(p, cs + 2);
      ghost.classList.add('bf-drag');
      document.body.append(ghost);
      const lift = cs * 2.2;
      let target: { x: number; y: number; ok: boolean } | null = null;
      const move = (e: PointerEvent) => {
        const gx = e.clientX - ghost.offsetWidth / 2, gy = e.clientY - ghost.offsetHeight / 2 - lift;
        ghost.style.transform = `translate(${gx}px,${gy}px)`;
        const r = board.getBoundingClientRect();
        const x = Math.round((gx - r.left - 4) / (cs + 2)), y = Math.round((gy - r.top - 4) / (cs + 2));
        if (x >= -2 && y >= -2 && x < N + 1 && y < N + 1) {
          target = { x, y, ok: fits(p, x, y) };
          render({ p, ...target });
        } else { target = null; render(); }
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        ghost.remove();
        if (target?.ok) {
          place(p, target.x, target.y);
          tray[i] = null;
          if (tray.every((t) => !t)) refill();
          renderTray();
          render();
          if (!tray.some((t) => t && fitsAnywhere(t))) ctx.gameOver({ score });
        } else render();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      ctx.onCleanup(() => { ghost.remove(); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); });
      move(ev);
    }

    const saved = ctx.saved<{ grid: (string | null)[]; tray: (Piece | null)[]; score: number }>();
    if (saved?.grid.length === grid.length) { saved.grid.forEach((v, i) => (grid[i] = v)); tray = saved.tray; score = saved.score; }
    else refill();
    ctx.autosave(() => (score ? { grid, tray, score } : undefined));
    renderTray();
    render();
  },
};

export default game;

import { h, toast } from '../core/dom';
import type { Dir, GameDef } from '../core/types';
import { cellSize } from './shared';

const N = 4;

const game: GameDef = {
  id: '2048',
  icon: '🧮',
  category: 'numbers',
  mode: 'score',
  strings: {
    en: { name: '2048', desc: 'Slide and merge tiles to reach 2048', help: 'Swipe (or use the arrow keys) to slide all tiles. Two tiles with the same number merge into one.\nA new tile appears after every move. Reach 2048 and keep going for a high score!', reached: '2048! Keep going!' },
    es: { name: '2048', desc: 'Desliza y une fichas hasta llegar a 2048', help: 'Desliza (o usa las flechas) para mover todas las fichas. Dos fichas con el mismo número se unen en una.\nTras cada movimiento aparece una ficha nueva. ¡Llega a 2048 y sigue para lograr un récord!', reached: '¡2048! ¡Sigue así!' },
    fr: { name: '2048', desc: 'Glissez et fusionnez les tuiles pour atteindre 2048', help: 'Balayez (ou utilisez les flèches) pour faire glisser toutes les tuiles. Deux tuiles avec le même nombre fusionnent.\nUne nouvelle tuile apparaît après chaque coup. Atteignez 2048 et continuez pour un record !', reached: '2048 ! Continuez !' },
    pt: { name: '2048', desc: 'Deslize e junte peças até chegar a 2048', help: 'Deslize (ou use as setas) para mover todas as peças. Duas peças com o mesmo número se juntam.\nUma nova peça aparece após cada jogada. Chegue a 2048 e continue para bater o recorde!', reached: '2048! Continue!' },
  },
  start(ctx) {
    let grid = new Array(N * N).fill(0);
    let score = 0;
    let reached = false;
    const fresh = new Set<number>();
    const merged = new Set<number>();

    const cs = cellSize(ctx.root, N, N, 8, 0, 96);
    const board = h('div', { class: 'board g2048' });
    board.style.cssText = `grid-template-columns:repeat(${N},${cs}px);grid-template-rows:repeat(${N},${cs}px);--gap:8px;padding:8px;width:auto;height:auto;border-radius:14px;background:var(--panel2)`;
    const cells = grid.map(() => {
      const c = h('div', { class: 'cell' });
      c.style.fontSize = cs * 0.38 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(board);

    const spawn = () => {
      const empty = grid.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (!empty.length) return;
      const i = ctx.rng.pick(empty);
      grid[i] = ctx.rng.chance(0.9) ? 2 : 4;
      fresh.add(i);
    };

    const lineIdx = (dir: Dir, k: number) =>
      Array.from({ length: N }, (_, j) => {
        switch (dir) {
          case 'left': return k * N + j;
          case 'right': return k * N + (N - 1 - j);
          case 'up': return j * N + k;
          case 'down': return (N - 1 - j) * N + k;
        }
      });

    const move = (dir: Dir) => {
      const next = grid.slice();
      fresh.clear();
      merged.clear();
      for (let k = 0; k < N; k++) {
        const idx = lineIdx(dir, k);
        const vals = idx.map((i) => grid[i]).filter(Boolean);
        const out: number[] = [];
        for (let j = 0; j < vals.length; j++) {
          if (vals[j] === vals[j + 1]) {
            out.push(vals[j] * 2);
            score += vals[j] * 2;
            merged.add(idx[out.length - 1]);
            j++;
          } else out.push(vals[j]);
        }
        idx.forEach((i, j) => (next[i] = out[j] ?? 0));
      }
      if (next.every((v, i) => v === grid[i])) return;
      grid = next;
      spawn();
      ctx.sfx(merged.size ? 'pop' : 'move');
      render();
      if (!reached && grid.includes(2048)) {
        reached = true;
        toast(ctx.t('reached'));
      }
      if (!canMove()) ctx.gameOver({ score });
    };

    const canMove = () =>
      grid.some((v, i) => !v || (i % N < N - 1 && grid[i + 1] === v) || (i + N < N * N && grid[i + N] === v));

    function render() {
      cells.forEach((c, i) => {
        const v = grid[i];
        c.textContent = v ? String(v) : '';
        c.dataset.v = String(Math.min(v, 4096));
        c.classList.remove('pop', 'appear');
        if (merged.has(i)) { void c.offsetWidth; c.classList.add('pop'); }
        if (fresh.has(i)) { void c.offsetWidth; c.classList.add('appear'); }
        if (v >= 1024) c.style.fontSize = cs * 0.3 + 'px';
      });
      ctx.setInfo(ctx.t('score', { n: score }));
    }

    ctx.onDirection(ctx.root, move);
    const saved = ctx.saved<{ grid: number[]; score: number; reached: boolean }>();
    if (saved?.grid.length === grid.length) ({ grid, score, reached } = saved);
    else { spawn(); spawn(); }
    ctx.autosave(() => (score ? { grid, score, reached } : undefined));
    render();
  },
};

export default game;

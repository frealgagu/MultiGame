import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { getWords, keyboardRows, type WordEntry } from '../data/words';
import { COLORS, makeBoard } from './shared';

/** Right, down, the two downward diagonals, then their reverses. */
const DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [-1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1]];

interface Placed { entry: WordEntry; cells: number[] }

const game: GameDef = {
  id: 'word-search',
  icon: '📝',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Word Search', desc: 'Find the hidden words in the letter grid', help: 'Find every word of the list hidden in the grid. Drag your finger from the first letter to the last one to mark a word.\nEasy levels only hide words left to right and top to bottom; then they also go diagonally, and on hard levels backwards too.', status: 'Words: {a}/{b}' },
    es: { name: 'Sopa de letras', desc: 'Encuentra las palabras escondidas en la cuadrícula', help: 'Encuentra todas las palabras de la lista escondidas en la cuadrícula. Arrastra el dedo desde la primera letra hasta la última para marcar una palabra.\nEn los niveles fáciles las palabras solo van de izquierda a derecha y de arriba abajo; luego también en diagonal, y en los difíciles incluso al revés.', status: 'Palabras: {a}/{b}' },
    fr: { name: 'Mots mêlés', desc: 'Trouvez les mots cachés dans la grille', help: 'Trouvez tous les mots de la liste cachés dans la grille. Faites glisser le doigt de la première à la dernière lettre pour marquer un mot.\nAux niveaux faciles, les mots vont seulement de gauche à droite et de haut en bas ; ensuite aussi en diagonale, et aux niveaux difficiles même à l’envers.', status: 'Mots : {a}/{b}' },
    pt: { name: 'Caça-palavras', desc: 'Encontre as palavras escondidas na grade', help: 'Encontre todas as palavras da lista escondidas na grade. Arraste o dedo da primeira até a última letra para marcar uma palavra.\nNos níveis fáceis as palavras só vão da esquerda para a direita e de cima para baixo; depois também na diagonal, e nos difíceis até de trás para frente.', status: 'Palavras: {a}/{b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = ctx.scale(6, 11);
    const want = ctx.scale(4, 10);
    const dirs = DIRS.slice(0, d < 0.35 ? 2 : d < 0.65 ? 4 : 8);
    const grid: string[] = new Array(n * n).fill('');
    const placed: Placed[] = [];
    const seen = new Set<string>();
    for (const entry of ctx.rng.shuffle(getWords(ctx.lang).filter((w) => w.word.length >= 3 && w.word.length <= n))) {
      if (placed.length >= want) break;
      if (seen.has(entry.word)) continue;
      const letters = [...entry.word];
      for (let tries = 0; tries < 150; tries++) {
        const [dx, dy] = ctx.rng.pick(dirs);
        const x0 = ctx.rng.int(0, n - 1), y0 = ctx.rng.int(0, n - 1);
        const x1 = x0 + dx * (letters.length - 1), y1 = y0 + dy * (letters.length - 1);
        if (x1 < 0 || y1 < 0 || x1 >= n || y1 >= n) continue;
        const cells = letters.map((_, k) => (y0 + dy * k) * n + x0 + dx * k);
        if (!cells.every((c, k) => !grid[c] || grid[c] === letters[k])) continue;
        cells.forEach((c, k) => (grid[c] = letters[k]));
        placed.push({ entry, cells });
        seen.add(entry.word);
        break;
      }
    }
    const alphabet = keyboardRows(ctx.lang).join('');
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = ctx.rng.pick([...alphabet]);

    const found = new Set<number>();
    const saved = ctx.saved<number[]>();
    saved?.forEach((k) => { if (k < placed.length) found.add(k); });
    ctx.autosave(() => (found.size ? [...found] : undefined));

    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 2, reserveH: 130, max: 46 });
    board.classList.add('ws-board');
    const cells = grid.map((ch, i) => {
      const c = h('div', { class: 'cell ws-cell', 'data-i': i }, ch);
      c.style.fontSize = cs * 0.55 + 'px';
      board.append(c);
      return c;
    });
    const list = h('div', { class: 'ws-list' });
    const items = placed.map((p) => {
      const el = h('span', { class: 'ws-word' }, p.entry.display.toUpperCase());
      list.append(el);
      return el;
    });
    ctx.root.append(h('div', { class: 'stack' }, board, list));

    let from = -1;
    let line: number[] = [];
    const cellAt = (ev: PointerEvent) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const i = el?.dataset.i;
      return i === undefined ? -1 : Number(i);
    };
    /** Straight line (horizontal, vertical or diagonal) from `from` towards `to`. */
    const lineTo = (to: number) => {
      const x0 = from % n, y0 = Math.floor(from / n), x1 = to % n, y1 = Math.floor(to / n);
      const dx = x1 - x0, dy = y1 - y0;
      if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return line;
      const len = Math.max(Math.abs(dx), Math.abs(dy));
      return Array.from({ length: len + 1 }, (_, k) => (y0 + Math.sign(dy) * k) * n + x0 + Math.sign(dx) * k);
    };
    board.style.touchAction = 'none';
    ctx.listen(board, 'pointerdown', (ev: PointerEvent) => {
      from = cellAt(ev);
      if (from < 0) return;
      line = [from];
      ctx.sfx('tap');
      render();
    });
    ctx.listen(board, 'pointermove', (ev: PointerEvent) => {
      if (from < 0) return;
      const to = cellAt(ev);
      if (to >= 0) { line = lineTo(to); render(); }
    });
    ctx.listen(window, 'pointerup', () => {
      if (from < 0) return;
      from = -1;
      const k = placed.findIndex((p, k) => !found.has(k) && p.cells.length === line.length &&
        (p.cells.every((c, j) => c === line[j]) || p.cells.every((c, j) => c === line[line.length - 1 - j])));
      if (k >= 0) {
        found.add(k);
        ctx.sfx('good');
      } else if (line.length > 1) ctx.sfx('bad');
      line = [];
      render();
      if (found.size === placed.length) ctx.win();
    });

    function render() {
      const color = new Map<number, string>();
      found.forEach((k) => placed[k].cells.forEach((c) => color.set(c, COLORS[k % COLORS.length])));
      cells.forEach((c, i) => {
        const col = color.get(i);
        c.style.background = col ? `color-mix(in srgb, ${col} 55%, var(--panel))` : '';
        c.classList.toggle('sel', line.includes(i));
      });
      items.forEach((el, k) => el.classList.toggle('done', found.has(k)));
      ctx.setInfo(ctx.t('status', { a: found.size, b: placed.length }));
    }
    render();
  },
};

export default game;

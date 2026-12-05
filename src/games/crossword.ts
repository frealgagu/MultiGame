import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { getWords, type WordEntry } from '../data/words';
import { letterKeyboard, makeBoard } from './shared';

export interface Placed<T extends { word: string } = WordEntry> {
  entry: T;
  x: number;
  y: number;
  across: boolean;
  num: number;
}

/**
 * Greedy crossword builder: every new word must cross an existing one. With `keepFirst`, the first word of the list
 * is always the starting word and the others keep their order.
 */
export function build<T extends { word: string }>(words: T[], rng: Rng, target: number, maxSize: number, keepFirst = false): Placed<T>[] {
  let best: Placed<T>[] = [];
  for (let attempt = 0; attempt < 30 && best.length < target; attempt++) {
    const fit = words.filter((w) => w.word.length >= 3 && w.word.length <= maxSize);
    const pool = keepFirst ? (attempt ? [fit[0], ...rng.shuffle(fit.slice(1))] : fit.slice()) : rng.shuffle(fit);
    const grid = new Map<string, string>();
    const key = (x: number, y: number) => `${x},${y}`;
    const placed: Placed<T>[] = [];
    let minX = 0, minY = 0, maxX = 0, maxY = 0;

    const put = (p: Placed<T>) => {
      const w = p.entry.word;
      for (let i = 0; i < w.length; i++) {
        const x = p.x + (p.across ? i : 0), y = p.y + (p.across ? 0 : i);
        grid.set(key(x, y), w[i]);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      placed.push(p);
    };

    const fits = (w: string, sx: number, sy: number, across: boolean): number => {
      const dx = across ? 1 : 0, dy = across ? 0 : 1;
      if (grid.has(key(sx - dx, sy - dy)) || grid.has(key(sx + dx * w.length, sy + dy * w.length))) return -1;
      let crossings = 0;
      let nx0 = minX, nx1 = maxX, ny0 = minY, ny1 = maxY;
      for (let i = 0; i < w.length; i++) {
        const x = sx + dx * i, y = sy + dy * i;
        const cur = grid.get(key(x, y));
        if (cur !== undefined) {
          if (cur !== w[i]) return -1;
          crossings++;
        } else if (grid.has(key(x + dy, y + dx)) || grid.has(key(x - dy, y - dx))) {
          return -1;
        }
        nx0 = Math.min(nx0, x); nx1 = Math.max(nx1, x); ny0 = Math.min(ny0, y); ny1 = Math.max(ny1, y);
      }
      if (nx1 - nx0 + 1 > maxSize || ny1 - ny0 + 1 > maxSize) return -1;
      return crossings;
    };

    const first = pool.shift()!;
    put({ entry: first, x: 0, y: 0, across: true, num: 0 });
    for (const entry of pool) {
      if (placed.length >= target) break;
      if (placed.some((p) => p.entry.word === entry.word)) continue;
      const w = entry.word;
      const options: { x: number; y: number; across: boolean; score: number }[] = [];
      for (const p of placed) {
        for (let i = 0; i < p.entry.word.length; i++) {
          const cx = p.x + (p.across ? i : 0), cy = p.y + (p.across ? 0 : i);
          for (let j = 0; j < w.length; j++) {
            if (w[j] !== p.entry.word[i]) continue;
            const across = !p.across;
            const sx = across ? cx - j : cx, sy = across ? cy : cy - j;
            const s = fits(w, sx, sy, across);
            if (s > 0) options.push({ x: sx, y: sy, across, score: s + rng.next() });
          }
        }
      }
      if (!options.length) continue;
      options.sort((a, b) => b.score - a.score);
      const o = options[0];
      put({ entry, x: o.x, y: o.y, across: o.across, num: 0 });
    }
    if (placed.length > best.length) {
      best = placed.map((p) => ({ ...p, x: p.x - minX, y: p.y - minY }));
    }
  }
  // Number the words by starting cell (reading order), sharing numbers on the same cell.
  const starts = [...new Set(best.map((p) => `${p.y},${p.x}`))]
    .map((s) => s.split(',').map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  best.forEach((p) => { p.num = starts.findIndex(([y, x]) => y === p.y && x === p.x) + 1; });
  best.sort((a, b) => Number(b.across) - Number(a.across) || a.num - b.num);
  return best;
}

const game: GameDef = {
  id: 'crossword',
  icon: '📰',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Mini Crossword', desc: 'Small crosswords with simple clues', help: 'Tap a square to select a word and read its clue at the top. Type with the keyboard; tap the same square again to switch between across and down.\nUse the arrows next to the clue to jump between words. Fill the whole grid correctly to win.', across: 'Across', down: 'Down', wrong: 'Some letters are wrong' },
    es: { name: 'Minicrucigrama', desc: 'Crucigramas pequeños con pistas sencillas', help: 'Toca una casilla para seleccionar una palabra y leer su pista arriba. Escribe con el teclado; toca otra vez la misma casilla para cambiar entre horizontal y vertical.\nUsa las flechas junto a la pista para saltar entre palabras. Completa toda la cuadrícula correctamente para ganar.', across: 'Horizontal', down: 'Vertical', wrong: 'Hay letras incorrectas' },
    fr: { name: 'Mini mots croisés', desc: 'Petites grilles avec des indices simples', help: "Touchez une case pour sélectionner un mot et lire sa définition en haut. Tapez avec le clavier ; touchez à nouveau la même case pour passer d'horizontal à vertical.\nUtilisez les flèches à côté de la définition pour changer de mot. Remplissez toute la grille correctement pour gagner.", across: 'Horizontal', down: 'Vertical', wrong: 'Certaines lettres sont fausses' },
    pt: { name: 'Minicruzadinha', desc: 'Palavras cruzadas pequenas com dicas simples', help: 'Toque em uma casa para selecionar uma palavra e ler a dica no topo. Digite com o teclado; toque de novo na mesma casa para alternar entre horizontal e vertical.\nUse as setas ao lado da dica para pular entre palavras. Preencha toda a grade corretamente para vencer.', across: 'Horizontal', down: 'Vertical', wrong: 'Há letras erradas' },
  },
  start(ctx) {
    const target = ctx.scale(3, 8);
    const maxSize = ctx.scale(6, 9);
    const words = build(getWords(ctx.lang), ctx.rng, target, maxSize);
    const cols = Math.max(...words.map((p) => p.x + (p.across ? p.entry.word.length : 1)));
    const rows = Math.max(...words.map((p) => p.y + (p.across ? 1 : p.entry.word.length)));

    const solution: (string | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null));
    const typed: string[][] = Array.from({ length: rows }, () => Array(cols).fill(''));
    const cellsOf = (p: Placed) => [...p.entry.word].map((_, i) => [p.x + (p.across ? i : 0), p.y + (p.across ? 0 : i)] as [number, number]);
    words.forEach((p) => cellsOf(p).forEach(([x, y], i) => { solution[y][x] = p.entry.word[i]; }));

    let active = 0;
    let cursor: [number, number] = [words[0].x, words[0].y];
    ctx.saved<string[][]>()?.forEach((row, y) => row.forEach((ch, x) => { if (typed[y]?.[x] !== undefined) typed[y][x] = ch; }));
    ctx.autosave(() => typed);

    const clueEl = h('div', { class: 'cw-clue-text' });
    const banner = h('div', { class: 'cw-clue' },
      h('button', { class: 'icon-btn small', onclick: () => selectWord(active - 1) }, '◀'),
      clueEl,
      h('button', { class: 'icon-btn small', onclick: () => selectWord(active + 1) }, '▶'),
    );
    const kb = letterKeyboard(ctx.lang, (k) => (k === '⌫' ? backspace() : type(k)), ['⌫']);
    const wrap = h('div', { class: 'stack' });
    ctx.root.append(wrap);
    const { board, cs } = makeBoard(ctx.root, cols, rows, { reserveH: 230, max: 56, gap: 2 });
    wrap.append(banner, board, kb.el);

    const cellEls: (HTMLButtonElement | null)[][] = solution.map((row, y) =>
      row.map((ch, x) => {
        if (ch === null) {
          board.append(h('div', {}));
          return null;
        }
        const starts = words.filter((p) => p.x === x && p.y === y);
        const b = h('button', { class: 'cell cw-cell', onclick: () => tapCell(x, y) },
          starts.length ? h('span', { class: 'cw-num' }, starts[0].num) : null,
          h('span', { class: 'cw-letter' }),
        );
        b.style.fontSize = cs * 0.55 + 'px';
        board.append(b);
        return b;
      }),
    );

    function wordsAt(x: number, y: number) {
      return words.map((p, i) => ({ p, i })).filter(({ p }) => cellsOf(p).some(([cx, cy]) => cx === x && cy === y));
    }

    function tapCell(x: number, y: number) {
      const list = wordsAt(x, y);
      if (cursor[0] === x && cursor[1] === y && list.length > 1) {
        active = list.find(({ i }) => i !== active)?.i ?? active;
      } else if (!list.some(({ i }) => i === active)) {
        active = list[0].i;
      }
      cursor = [x, y];
      ctx.sfx('tap');
      render();
    }

    function selectWord(i: number) {
      active = (i + words.length) % words.length;
      const cells = cellsOf(words[active]);
      cursor = cells.find(([x, y]) => !typed[y][x]) ?? cells[0];
      render();
    }

    function type(k: string) {
      const [x, y] = cursor;
      typed[y][x] = k;
      ctx.sfx('tap');
      const cells = cellsOf(words[active]);
      const idx = cells.findIndex(([cx, cy]) => cx === x && cy === y);
      if (idx < cells.length - 1) cursor = cells[idx + 1];
      render();
      checkDone();
    }

    function backspace() {
      const [x, y] = cursor;
      if (typed[y][x]) typed[y][x] = '';
      else {
        const cells = cellsOf(words[active]);
        const idx = cells.findIndex(([cx, cy]) => cx === x && cy === y);
        if (idx > 0) {
          cursor = cells[idx - 1];
          typed[cursor[1]][cursor[0]] = '';
        }
      }
      render();
    }

    function checkDone(force = false) {
      let full = true, ok = true;
      solution.forEach((row, y) => row.forEach((ch, x) => {
        if (ch === null) return;
        if (!typed[y][x]) full = false;
        else if (typed[y][x] !== ch) ok = false;
      }));
      if (full && ok) ctx.win();
      else if ((full || force) && !ok) {
        ctx.sfx('bad');
        solution.forEach((row, y) => row.forEach((ch, x) => {
          if (ch !== null && typed[y][x] && typed[y][x] !== ch) cellEls[y][x]?.classList.add('wrong');
        }));
        ctx.setInfo(ctx.t('wrong'));
      }
    }

    function render() {
      const p = words[active];
      const activeCells = new Set(cellsOf(p).map(([x, y]) => `${x},${y}`));
      clueEl.replaceChildren(h('span', {}, h('b', {}, `${p.num} ${p.across ? ctx.t('across') : ctx.t('down')}:`), ' ' + p.entry.clue));
      cellEls.forEach((row, y) => row.forEach((el, x) => {
        if (!el) return;
        el.classList.remove('wrong');
        el.classList.toggle('in-word', activeCells.has(`${x},${y}`));
        el.classList.toggle('cursor', cursor[0] === x && cursor[1] === y);
        el.querySelector('.cw-letter')!.textContent = typed[y][x];
      }));
      ctx.setInfo('');
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (e.key === 'Backspace') backspace();
      else if (k.length === 1 && kb.keys.has(k)) type(k);
    });

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const [x, y] = cursor;
      typed[y][x] = solution[y][x]!;
      render();
      checkDone();
    });
    ctx.addTool('✔ ' + ctx.t('check'), () => checkDone(true));
    render();
  },
};

export default game;

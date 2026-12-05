import { h } from '../core/dom';
import type { GameDef, Lang, Rng } from '../core/types';
import { wheelWords } from '../data/wheel-words';
import { makeBoard } from './shared';

const neighbours = (i: number, n: number) => {
  const out: number[] = [];
  const x = i % n, y = Math.floor(i / n);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n) out.push((y + dy) * n + x + dx);
  }
  return out;
};

/** Every listed word that can be traced through touching squares, each square used once per word. */
export function wordsInGrid(grid: string[], n: number, words: string[]): string[] {
  const prefixes = new Set<string>();
  for (const w of words) for (let k = 1; k <= w.length; k++) prefixes.add(w.slice(0, k));
  const all = new Set(words);
  const found = new Set<string>();
  const used = new Array(n * n).fill(false);
  const rec = (i: number, s: string) => {
    s += grid[i];
    if (!prefixes.has(s)) return;
    if (s.length >= 3 && all.has(s)) found.add(s);
    used[i] = true;
    for (const j of neighbours(i, n)) if (!used[j]) rec(j, s);
    used[i] = false;
  };
  for (let i = 0; i < n * n; i++) rec(i, '');
  return [...found];
}

export function makeGrid(rng: Rng, lang: Lang, n: number, want: number): { grid: string[]; words: string[] } {
  const words = wheelWords(lang);
  // Letters drawn as often as they appear in the word list.
  const pool = words.join('');
  let best = { grid: [] as string[], words: [] as string[] };
  for (let attempt = 0; attempt < 120; attempt++) {
    const grid = Array.from({ length: n * n }, () => pool[rng.int(0, pool.length - 1)]);
    // Plant a long word along a random path.
    const long = rng.pick(words.filter((w) => w.length >= n + 1 && w.length <= n * 2));
    let path: number[] = [rng.int(0, n * n - 1)];
    for (let k = 1; k < long.length; k++) {
      const opts = neighbours(path[k - 1], n).filter((j) => !path.includes(j));
      if (!opts.length) { path = []; break; }
      path.push(rng.pick(opts));
    }
    path.forEach((i, k) => (grid[i] = long[k]));
    const found = wordsInGrid(grid, n, words);
    if (found.length > best.words.length) best = { grid, words: found };
    if (found.length >= want + 4) break;
  }
  return best;
}

const game: GameDef = {
  id: 'letter-grid',
  icon: '🔠',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Letter Grid', desc: 'Trace words through touching letters', help: 'Slide your finger over letters that touch (also diagonally) to spell words of three or more letters; lift it to try the word. Each square counts once per word.\nFind the number of words the level asks for. 💡 lights up the first letter of a word you have not found.', status: 'Words: {a}/{b}', unknown: 'Not in the list', again: 'Already found' },
    es: { name: 'Sopa encadenada', desc: 'Traza palabras con letras que se tocan', help: 'Desliza el dedo por letras que se tocan (también en diagonal) para formar palabras de tres o más letras; suelta para probar la palabra. Cada casilla cuenta una vez por palabra.\nEncuentra las palabras que pide el nivel. 💡 ilumina la primera letra de una palabra que no has encontrado.', status: 'Palabras: {a}/{b}', unknown: 'No está en la lista', again: 'Ya la encontraste' },
    fr: { name: 'Grille de lettres', desc: 'Tracez des mots avec des lettres qui se touchent', help: 'Faites glisser le doigt sur des lettres qui se touchent (aussi en diagonale) pour former des mots de trois lettres ou plus ; relâchez pour essayer le mot. Chaque case compte une fois par mot.\nTrouvez le nombre de mots demandé par le niveau. 💡 éclaire la première lettre d’un mot pas encore trouvé.', status: 'Mots : {a}/{b}', unknown: 'Pas dans la liste', again: 'Déjà trouvé' },
    pt: { name: 'Grade de letras', desc: 'Trace palavras com letras que se tocam', help: 'Deslize o dedo por letras que se tocam (também na diagonal) para formar palavras de três letras ou mais; solte para testar a palavra. Cada casa conta uma vez por palavra.\nEncontre as palavras que o nível pede. 💡 acende a primeira letra de uma palavra que você não encontrou.', status: 'Palavras: {a}/{b}', unknown: 'Não está na lista', again: 'Já encontrada' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const n = d < 0.55 ? 4 : 5;
    const wantMax = ctx.scale(3, 14);
    const { grid, words } = makeGrid(ctx.rng, ctx.lang, n, wantMax);
    const target = Math.max(2, Math.min(wantMax, Math.floor(words.length * 0.7)));
    let found: string[] = [];
    const saved = ctx.saved<string[]>();
    if (saved) found = saved.filter((w) => words.includes(w));
    ctx.autosave(() => (found.length ? found : undefined));
    let path: number[] = [];
    let hintCell = -1;

    const preview = h('div', { class: 'wh-preview' });
    const msg = h('div', { class: 'lb-msg' });
    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 8, reserveH: 170, max: 76 });
    board.classList.add('lg-board');
    const cells = grid.map((ch, i) => {
      const c = h('div', { class: 'cell lg-cell', 'data-i': i }, ch);
      c.style.fontSize = cs * 0.5 + 'px';
      board.append(c);
      return c;
    });
    const list = h('div', { class: 'lb-found' });
    ctx.root.append(h('div', { class: 'stack' }, preview, msg, board, list));

    function render() {
      cells.forEach((c, i) => { c.classList.toggle('on', path.includes(i)); c.classList.toggle('hint', i === hintCell); });
      preview.textContent = path.map((i) => grid[i]).join('');
      list.replaceChildren(...found.slice().sort().map((w) => h('span', { class: 'lb-word' }, w)));
      ctx.setInfo(ctx.t('status', { a: found.length, b: target }));
    }
    const say = (text: string) => {
      msg.textContent = text;
      msg.className = 'lb-msg bad';
      ctx.timeout(900, () => { if (msg.textContent === text) msg.textContent = ''; });
    };

    const cellAt = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.lg-cell') as HTMLElement | null;
      if (!el) return -1;
      // Only count the middle of a square, so diagonals are easy to follow.
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      return Math.hypot(dx, dy) < r.width * 0.42 ? Number(el.dataset.i) : -1;
    };
    board.style.touchAction = 'none';
    ctx.listen(board, 'pointerdown', (e: PointerEvent) => {
      const i = cellAt(e);
      if (i < 0) return;
      board.setPointerCapture(e.pointerId);
      path = [i];
      ctx.sfx('tap');
      render();
    });
    ctx.listen(board, 'pointermove', (e: PointerEvent) => {
      if (!path.length) return;
      const i = cellAt(e);
      if (i < 0) return;
      const last = path[path.length - 1];
      if (path.length > 1 && path[path.length - 2] === i) { path.pop(); render(); return; }
      if (!path.includes(i) && neighbours(last, n).includes(i)) { path.push(i); ctx.sfx('tap'); render(); }
    });
    const finish = () => {
      if (!path.length) return;
      const w = path.map((i) => grid[i]).join('');
      path = [];
      if (w.length >= 3) {
        if (found.includes(w)) say(ctx.t('again'));
        else if (!words.includes(w)) { say(ctx.t('unknown')); ctx.sfx('bad'); }
        else {
          found.push(w);
          hintCell = -1;
          ctx.sfx('good');
          if (found.length >= target) ctx.timeout(400, () => ctx.win({ text: ctx.t('status', { a: found.length, b: target }) }));
        }
      }
      render();
    };
    ctx.listen(board, 'pointerup', finish);
    ctx.listen(board, 'pointercancel', finish);

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const w = words.filter((x) => !found.includes(x)).sort((a, b) => a.length - b.length)[0];
      if (!w) return;
      // Find where that word starts.
      hintCell = grid.findIndex((_, i) => wordsFrom(i, w));
      render();
    });
    function wordsFrom(start: number, w: string): boolean {
      const used = new Set<number>();
      const rec = (i: number, k: number): boolean => {
        if (grid[i] !== w[k]) return false;
        if (k === w.length - 1) return true;
        used.add(i);
        const ok = neighbours(i, n).some((j) => !used.has(j) && rec(j, k + 1));
        used.delete(i);
        return ok;
      };
      return rec(start, 0);
    }
    render();
  },
};

export default game;

import { h, svg } from '../core/dom';
import type { GameDef, Lang, Rng } from '../core/types';
import { wheelWords } from '../data/wheel-words';
import { build, type Placed } from './crossword';
import { makeBoard } from './shared';

const count = (w: string) => {
  const m = new Map<string, number>();
  for (const ch of w) m.set(ch, (m.get(ch) ?? 0) + 1);
  return m;
};
/** Whether `word` can be spelled with the letters of `pool` (each letter used at most as often as it appears). */
export const spellable = (word: string, pool: Map<string, number>) => [...count(word)].every(([ch, n]) => (pool.get(ch) ?? 0) >= n);

/** Picks a base word and the shorter words hidden in its letters, laid out as a small crossword. */
export function makePuzzle(rng: Rng, lang: Lang, wheel: number, target: number) {
  const words = wheelWords(lang);
  const seeds = rng.shuffle(words.filter((w) => w.length === wheel));
  let best: { letters: string[]; placed: Placed<{ word: string }>[] } | null = null;
  for (const seed of seeds.slice(0, 60)) {
    const pool = count(seed);
    const subs = words.filter((w) => w !== seed && spellable(w, pool));
    if (subs.length + 1 < Math.min(target, 3)) continue;
    // Longer words first: they give the grid its shape and are the most satisfying to find.
    const list = [seed, ...rng.shuffle(subs).sort((a, b) => b.length - a.length)].map((word) => ({ word }));
    const placed = build(list, rng, target, 9, true);
    if (!best || placed.length > best.placed.length) best = { letters: rng.shuffle([...seed]), placed };
    if (placed.length >= target) break;
  }
  return best!;
}

const game: GameDef = {
  id: 'word-wheel',
  icon: '🎡',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Word Wheel', desc: 'Join the letters of the wheel to fill the crossword', help: 'Slide your finger over the letters of the wheel to spell a word, and lift it to try it. Words that belong in the crossword appear in their place.\nEach letter of the wheel can be used once per word. Find every word to complete the level. 🔀 mixes up the letters and 💡 shows one letter.', status: 'Words: {a}/{b}' },
    es: { name: 'Rueda de letras', desc: 'Une las letras de la rueda para llenar el crucigrama', help: 'Desliza el dedo sobre las letras de la rueda para formar una palabra y suéltalo para probarla. Las palabras que están en el crucigrama aparecen en su lugar.\nCada letra de la rueda se usa una vez por palabra. Encuentra todas las palabras para completar el nivel. 🔀 mezcla las letras y 💡 muestra una letra.', status: 'Palabras: {a}/{b}' },
    fr: { name: 'Roue de lettres', desc: 'Reliez les lettres de la roue pour remplir la grille', help: 'Faites glisser le doigt sur les lettres de la roue pour former un mot, puis relâchez pour l’essayer. Les mots de la grille apparaissent à leur place.\nChaque lettre de la roue ne sert qu’une fois par mot. Trouvez tous les mots pour finir le niveau. 🔀 mélange les lettres et 💡 montre une lettre.', status: 'Mots : {a}/{b}' },
    pt: { name: 'Roda de letras', desc: 'Ligue as letras da roda para preencher as palavras cruzadas', help: 'Deslize o dedo sobre as letras da roda para formar uma palavra e solte para testá-la. As palavras que estão na grade aparecem no lugar.\nCada letra da roda é usada uma vez por palavra. Encontre todas as palavras para completar o nível. 🔀 embaralha as letras e 💡 mostra uma letra.', status: 'Palavras: {a}/{b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const wheel = d < 0.3 ? 5 : d < 0.65 ? 6 : 7;
    const target = ctx.scale(3, 8);
    const { letters, placed } = makePuzzle(ctx.rng, ctx.lang, wheel, target);
    let order = letters.map((_, i) => i);
    const found = new Set<string>();
    const revealed = new Set<string>();
    const saved = ctx.saved<{ found: string[]; revealed: string[] }>();
    saved?.found.forEach((w) => { if (placed.some((p) => p.entry.word === w)) found.add(w); });
    saved?.revealed.forEach((k) => revealed.add(k));
    ctx.autosave(() => (found.size || revealed.size ? { found: [...found], revealed: [...revealed] } : undefined));

    const cellsOf = (p: Placed<{ word: string }>) => [...p.entry.word].map((ch, i) => ({ x: p.x + (p.across ? i : 0), y: p.y + (p.across ? 0 : i), ch }));
    const cols = Math.max(...placed.flatMap((p) => cellsOf(p).map((c) => c.x))) + 1;
    const rows = Math.max(...placed.flatMap((p) => cellsOf(p).map((c) => c.y))) + 1;
    const letterAt = new Map<string, string>();
    placed.forEach((p) => cellsOf(p).forEach((c) => letterAt.set(`${c.x},${c.y}`, c.ch)));

    const wheelSize = Math.min((ctx.root.clientWidth || 360) - 40, 280, (ctx.root.clientHeight || 560) * 0.42);
    const { board, cs } = makeBoard(ctx.root, cols, rows, { gap: 3, reserveH: wheelSize + 60, max: 46 });
    const cellEls = new Map<string, HTMLElement>();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const key = `${x},${y}`;
      if (!letterAt.has(key)) { board.append(h('div')); continue; }
      const c = h('div', { class: 'cell wh-cell' });
      c.style.fontSize = cs * 0.6 + 'px';
      cellEls.set(key, c);
      board.append(c);
    }

    const preview = h('div', { class: 'wh-preview' });
    const R = wheelSize / 2;
    const lineEl = svg('polyline', { fill: 'none', stroke: 'var(--c)', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.7 });
    const overlay = svg('svg', { class: 'wh-lines', viewBox: `0 0 ${wheelSize} ${wheelSize}` }, lineEl);
    const wheelEl = h('div', { class: 'wh-wheel' }, overlay);
    wheelEl.style.cssText = `width:${wheelSize}px;height:${wheelSize}px`;
    const btnSize = Math.min(58, wheelSize * 0.26);
    const pos = (slot: number) => {
      const a = -Math.PI / 2 + (slot * 2 * Math.PI) / letters.length;
      return { x: R + Math.cos(a) * (R - btnSize * 0.65), y: R + Math.sin(a) * (R - btnSize * 0.65) };
    };
    const btns = letters.map((ch, i) => {
      const b = h('div', { class: 'wh-letter', 'data-i': i }, ch);
      b.style.cssText = `width:${btnSize}px;height:${btnSize}px;font-size:${btnSize * 0.5}px`;
      wheelEl.append(b);
      return b;
    });
    ctx.root.append(h('div', { class: 'stack wh-stack' }, board, preview, wheelEl));

    let path: number[] = [];
    const placeLetters = () => btns.forEach((b, i) => {
      const p = pos(order.indexOf(i));
      b.style.transform = `translate(${p.x - btnSize / 2}px,${p.y - btnSize / 2}px)`;
    });
    const letterFrom = (e: PointerEvent) => {
      const r = wheelEl.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      let best = -1;
      btns.forEach((_, i) => {
        const p = pos(order.indexOf(i));
        if (Math.hypot(p.x - x, p.y - y) < btnSize * 0.55) best = i;
      });
      return best;
    };
    const drawPath = (pointer?: { x: number; y: number }) => {
      const pts = path.map((i) => pos(order.indexOf(i)));
      if (pointer && pts.length) pts.push(pointer);
      lineEl.setAttribute('points', pts.map((p) => `${p.x},${p.y}`).join(' '));
      btns.forEach((b, i) => b.classList.toggle('on', path.includes(i)));
      preview.textContent = path.map((i) => letters[i]).join('');
    };

    wheelEl.style.touchAction = 'none';
    ctx.listen(wheelEl, 'pointerdown', (e: PointerEvent) => {
      const i = letterFrom(e);
      if (i < 0) return;
      wheelEl.setPointerCapture(e.pointerId);
      path = [i];
      ctx.sfx('tap');
      drawPath();
    });
    ctx.listen(wheelEl, 'pointermove', (e: PointerEvent) => {
      if (!path.length) return;
      const r = wheelEl.getBoundingClientRect();
      const i = letterFrom(e);
      if (i >= 0 && !path.includes(i)) { path.push(i); ctx.sfx('tap'); }
      else if (i >= 0 && path.length > 1 && path[path.length - 2] === i) path.pop();
      drawPath({ x: e.clientX - r.left, y: e.clientY - r.top });
    });
    const finish = () => {
      if (!path.length) return;
      const word = path.map((i) => letters[i]).join('');
      path = [];
      drawPath();
      const p = placed.find((q) => q.entry.word === word);
      if (p && !found.has(word)) {
        found.add(word);
        ctx.sfx('good');
        render(word);
        if (found.size === placed.length) ctx.timeout(400, () => ctx.win());
      } else if (word.length >= 3) {
        // A real word that is not in the grid (or one already found) is not a mistake.
        const known = !!p || wheelWords(ctx.lang).includes(word);
        ctx.sfx(known ? 'tap' : 'bad');
        preview.textContent = word;
        preview.classList.add(known ? 'flash-good' : 'flash-bad');
        ctx.timeout(400, () => { preview.classList.remove('flash-good', 'flash-bad'); if (!path.length) preview.textContent = ''; });
      }
    };
    ctx.listen(wheelEl, 'pointerup', finish);
    ctx.listen(wheelEl, 'pointercancel', finish);

    function render(fresh?: string) {
      const shown = new Set(revealed);
      placed.forEach((p) => { if (found.has(p.entry.word)) cellsOf(p).forEach((c) => shown.add(`${c.x},${c.y}`)); });
      const freshKeys = new Set(fresh ? cellsOf(placed.find((p) => p.entry.word === fresh)!).map((c) => `${c.x},${c.y}`) : []);
      cellEls.forEach((el, key) => {
        el.textContent = shown.has(key) ? letterAt.get(key)! : '';
        el.classList.toggle('on', shown.has(key));
        if (freshKeys.has(key)) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      });
      ctx.setInfo(ctx.t('status', { a: found.size, b: placed.length }));
    }

    ctx.addTool('🔀', () => { order = ctx.rng.shuffle(order.slice()); placeLetters(); drawPath(); });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const hidden = placed.filter((p) => !found.has(p.entry.word)).flatMap(cellsOf).map((c) => `${c.x},${c.y}`).filter((k) => !revealed.has(k));
      if (!hidden.length) return;
      revealed.add(hidden[0]);
      ctx.sfx('pop');
      // A word whose letters are all shown counts as found.
      placed.forEach((p) => { if (!found.has(p.entry.word) && cellsOf(p).every((c) => revealed.has(`${c.x},${c.y}`))) found.add(p.entry.word); });
      render();
      if (found.size === placed.length) ctx.timeout(400, () => ctx.win());
    });
    placeLetters();
    render();
  },
};

export default game;

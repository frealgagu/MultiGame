import { difficultyFor } from '../core/difficulty';
import { createRng } from '../core/rng';
import { occurrence } from '../core/sequence';
import { h } from '../core/dom';
import type { GameDef, Lang } from '../core/types';
import { getWords, WORD_CATEGORY_NAMES } from '../data/words';
import { letterKeyboard } from './shared';

const TRIES = 6;
const ENTER = '✔', BACK = '⌫';

type Mark = 'hit' | 'near' | 'miss';

/** Marks each letter of a guess: right place, in the word elsewhere, or not in the word. */
export function marks(guess: string[], word: string[]): Mark[] {
  const out: Mark[] = guess.map(() => 'miss');
  const left = new Map<string, number>();
  word.forEach((ch, i) => { if (guess[i] === ch) out[i] = 'hit'; else left.set(ch, (left.get(ch) ?? 0) + 1); });
  guess.forEach((ch, i) => {
    if (out[i] === 'hit' || !left.get(ch)) return;
    out[i] = 'near';
    left.set(ch, left.get(ch)! - 1);
  });
  return out;
}

/** Word length of a level: easy levels alternate 4 and 5 letters, extreme ones 6 and 7. */
function lengthOf(level: number): number {
  const { d, tier } = difficultyFor(level);
  if (d < 0.35) return level % 2 ? 4 : 5;
  return tier === 'medium' ? 5 : tier === 'hard' ? 6 : level % 2 ? 6 : 7;
}

/** The word of a level: each length walks its own shuffled list, without repeats until it is used up. */
export function guessWordEntry(lang: Lang, level: number) {
  const len = lengthOf(level);
  const pool = createRng(`guess-word-order-${lang}`).shuffle([...getWords(lang)]).filter((w) => w.word.length === len);
  return pool[occurrence(level, lengthOf) % pool.length];
}

const game: GameDef = {
  id: 'guess-word',
  icon: '🟩',
  category: 'words',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Guess the Word', desc: 'Find the hidden word in six tries', help: 'Guess the hidden word in six tries. Type a word of the right length and press ✔.\nGreen: the letter is in the right place. Yellow: it is in the word, somewhere else. Grey: it is not in the word.\nAny combination of letters is accepted. Easy levels show the category of the word; hard ones use longer words and no category.', cat: 'Category: {c}', lost: 'The word was: {w}', status: 'Try {a}/{b}' },
    es: { name: 'Adivina la palabra', desc: 'Encuentra la palabra oculta en seis intentos', help: 'Adivina la palabra oculta en seis intentos. Escribe una palabra del largo correcto y pulsa ✔.\nVerde: la letra está en su sitio. Amarilla: está en la palabra, en otro sitio. Gris: no está en la palabra.\nSe acepta cualquier combinación de letras. Los niveles fáciles muestran la categoría de la palabra; los difíciles usan palabras más largas y sin categoría.', cat: 'Categoría: {c}', lost: 'La palabra era: {w}', status: 'Intento {a}/{b}' },
    fr: { name: 'Devine le mot', desc: 'Trouvez le mot caché en six essais', help: 'Devinez le mot caché en six essais. Tapez un mot de la bonne longueur et appuyez sur ✔.\nVert : la lettre est à la bonne place. Jaune : elle est dans le mot, ailleurs. Gris : elle n’est pas dans le mot.\nToute combinaison de lettres est acceptée. Les niveaux faciles montrent la catégorie du mot ; les difficiles utilisent des mots plus longs, sans catégorie.', cat: 'Catégorie : {c}', lost: 'Le mot était : {w}', status: 'Essai {a}/{b}' },
    pt: { name: 'Adivinhe a palavra', desc: 'Descubra a palavra oculta em seis tentativas', help: 'Adivinhe a palavra oculta em seis tentativas. Digite uma palavra do tamanho certo e toque em ✔.\nVerde: a letra está no lugar certo. Amarela: está na palavra, em outro lugar. Cinza: não está na palavra.\nQualquer combinação de letras é aceita. Os níveis fáceis mostram a categoria da palavra; os difíceis usam palavras mais longas e sem categoria.', cat: 'Categoria: {c}', lost: 'A palavra era: {w}', status: 'Tentativa {a}/{b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const entry = guessWordEntry(ctx.lang, ctx.level);
    const word = [...entry.word];
    const L = word.length;
    const guesses: string[][] = [];
    let typed: string[] = [];
    let over = false;

    const rows = Array.from({ length: TRIES }, () => {
      const r = h('div', { class: 'gw-row' });
      for (let i = 0; i < L; i++) r.append(h('div', { class: 'gw-cell' }));
      return r;
    });
    const gridEl = h('div', { class: 'gw-grid' }, rows);
    gridEl.style.setProperty('--gw', String(L));
    const kb = letterKeyboard(ctx.lang, (k) => key(k), [BACK, ENTER]);
    ctx.root.append(h('div', { class: 'stack' },
      d < 0.65 ? h('div', { class: 'pill' }, ctx.t('cat', { c: WORD_CATEGORY_NAMES[ctx.lang][entry.category] })) : null,
      gridEl, kb.el));

    function key(k: string) {
      if (over) return;
      if (k === BACK) typed.pop();
      else if (k === ENTER) return submit();
      else if (typed.length < L) typed.push(k);
      ctx.sfx('tap');
      render();
    }

    function submit(quiet = false) {
      if (typed.length < L) {
        if (!quiet) { ctx.sfx('bad'); rows[guesses.length].classList.add('flash-bad'); ctx.timeout(400, () => rows[guesses.length]?.classList.remove('flash-bad')); }
        return;
      }
      guesses.push(typed);
      typed = [];
      render();
      if (quiet) return;
      if (guesses[guesses.length - 1].join('') === entry.word) {
        over = true;
        ctx.win({ text: entry.display });
      } else if (guesses.length >= TRIES) {
        over = true;
        ctx.gameOver({ text: ctx.t('lost', { w: entry.display }) });
      } else ctx.sfx('move');
    }

    function render() {
      const keyState = new Map<string, Mark>();
      rows.forEach((r, y) => {
        const g = guesses[y];
        const m = g ? marks(g, word) : null;
        [...r.children].forEach((c, x) => {
          const el = c as HTMLElement;
          el.textContent = g ? g[x] : y === guesses.length ? (typed[x] ?? '') : '';
          el.className = 'gw-cell' + (m ? ' ' + m[x] : el.textContent ? ' typed' : '');
          if (g && m) {
            const prev = keyState.get(g[x]);
            if (m[x] === 'hit' || (m[x] === 'near' && prev !== 'hit') || !prev) keyState.set(g[x], m[x]);
          }
        });
      });
      kb.keys.forEach((b, ch) => {
        b.classList.remove('hit', 'near', 'miss');
        const s = keyState.get(ch);
        if (s) b.classList.add(s);
      });
      ctx.setInfo(ctx.t('status', { a: Math.min(TRIES, guesses.length + 1), b: TRIES }));
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') key(ENTER);
      else if (e.key === 'Backspace') key(BACK);
      else {
        const k = e.key.toUpperCase();
        if (k.length === 1 && kb.keys.has(k)) key(k);
      }
    });

    const saved = ctx.saved<{ guesses: string[][]; typed: string[] }>();
    if (saved) {
      for (const g of saved.guesses) { if (guesses.length >= TRIES - 1) break; typed = g.slice(0, L); submit(true); }
      typed = saved.typed.slice(0, L);
    }
    ctx.autosave(() => (guesses.length || typed.length ? { guesses, typed } : undefined));
    render();
  },
};

export default game;

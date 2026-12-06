import { h, svg } from '../core/dom';
import { difficultyFor } from '../core/difficulty';
import { createRng } from '../core/rng';
import { occurrence } from '../core/sequence';
import type { GameDef, Lang } from '../core/types';
import { getWords, WORD_CATEGORY_NAMES } from '../data/words';
import { letterKeyboard } from './shared';

/** The drawing has 6 parts: harder levels start with some already drawn. */
const PARTS = 6;
const MISSES = { easy: 6, medium: 6, hard: 5, extreme: 4 } as const;
/** Which part of the word list, from shortest to longest, each difficulty draws from. */
// Disjoint slices of the words sorted by length, so each tier has its own list.
const LENGTHS = { easy: [0, 0.4], medium: [0.4, 0.65], hard: [0.65, 0.85], extreme: [0.85, 1] } as const;

/** The word of a level: each tier walks its own shuffled list, without repeats until it is used up. */
export function hangmanEntry(lang: Lang, level: number) {
  const tier = difficultyFor(level).tier;
  const all = createRng(`hangman-order-${lang}`).shuffle([...getWords(lang)]);
  const [from, to] = LENGTHS[tier];
  const byLength = [...all].sort((a, b) => a.word.length - b.word.length);
  const words = byLength.slice(Math.floor(from * all.length), Math.floor(to * all.length));
  return words[occurrence(level, (lv) => difficultyFor(lv).tier) % words.length];
}

const game: GameDef = {
  id: 'hangman',
  icon: '🪢',
  category: 'words',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Hangman', desc: 'Guess the word letter by letter', help: 'Guess the hidden word one letter at a time. The category is your hint.\nEvery wrong letter adds a part to the drawing: 6 mistakes and you lose.\nOn hard levels you can make 5 mistakes, and 4 on extreme ones.', cat: 'Category: {c}', lost: 'The word was: {w}', misses: 'Mistakes: {n}/{m}' },
    es: { name: 'Ahorcado', desc: 'Adivina la palabra letra a letra', help: 'Adivina la palabra oculta letra a letra. La categoría es tu pista.\nCada letra equivocada añade una parte al dibujo: con 6 fallos pierdes.\nEn los niveles difíciles puedes fallar 5 veces, y 4 en los extremos.', cat: 'Categoría: {c}', lost: 'La palabra era: {w}', misses: 'Fallos: {n}/{m}' },
    fr: { name: 'Le Pendu', desc: 'Devinez le mot lettre par lettre', help: 'Devinez le mot caché une lettre à la fois. La catégorie est votre indice.\nChaque mauvaise lettre ajoute une partie au dessin : 6 erreurs et vous perdez.\nAux niveaux difficiles, vous avez droit à 5 erreurs, et 4 aux niveaux extrêmes.', cat: 'Catégorie : {c}', lost: 'Le mot était : {w}', misses: 'Erreurs : {n}/{m}' },
    pt: { name: 'Forca', desc: 'Adivinhe a palavra letra por letra', help: 'Adivinhe a palavra oculta uma letra de cada vez. A categoria é a sua dica.\nCada letra errada adiciona uma parte ao desenho: com 6 erros você perde.\nNos níveis difíceis você pode errar 5 vezes, e 4 nos extremos.', cat: 'Categoria: {c}', lost: 'A palavra era: {w}', misses: 'Erros: {n}/{m}' },
  },
  start(ctx) {
    const { tier } = ctx.difficulty;
    const MAX_MISSES = MISSES[tier];
    const entry = hangmanEntry(ctx.lang, ctx.level);
    const word = entry.word;
    const guessed = new Set<string>();
    let misses = 0;
    const startParts = PARTS - MAX_MISSES;

    const parts = [
      svg('circle', { cx: 70, cy: 38, r: 12 }),
      svg('line', { x1: 70, y1: 50, x2: 70, y2: 88 }),
      svg('line', { x1: 70, y1: 60, x2: 54, y2: 76 }),
      svg('line', { x1: 70, y1: 60, x2: 86, y2: 76 }),
      svg('line', { x1: 70, y1: 88, x2: 56, y2: 110 }),
      svg('line', { x1: 70, y1: 88, x2: 84, y2: 110 }),
    ];
    parts.forEach((p, i) => p.setAttribute('visibility', i < startParts ? 'visible' : 'hidden'));
    const drawing = svg('svg', { viewBox: '0 0 120 125', class: 'hangman-svg', stroke: 'currentColor', 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' },
      svg('line', { x1: 10, y1: 120, x2: 110, y2: 120 }),
      svg('line', { x1: 30, y1: 120, x2: 30, y2: 8 }),
      svg('line', { x1: 30, y1: 8, x2: 70, y2: 8 }),
      svg('line', { x1: 70, y1: 8, x2: 70, y2: 26 }),
      ...parts,
    );
    drawing.style.cssText = 'width:min(42vw,170px);height:auto;color:var(--text)';

    const slots = h('div', { class: 'hm-word' });
    const draw = () => {
      slots.replaceChildren(...[...word].map((ch) => h('span', { class: 'hm-slot' }, guessed.has(ch) || misses >= MAX_MISSES ? ch : '')));
      ctx.setInfo(ctx.t('misses', { n: misses, m: MAX_MISSES }));
    };

    const kb = letterKeyboard(ctx.lang, (ch) => guess(ch));
    function guess(ch: string, quiet = false) {
      if (guessed.has(ch) || misses >= MAX_MISSES) return;
      guessed.add(ch);
      const key = kb.keys.get(ch);
      if (word.includes(ch)) {
        key?.classList.add('hit');
        if (!quiet) ctx.sfx('good');
      } else {
        key?.classList.add('miss');
        parts[startParts + misses].setAttribute('visibility', 'visible');
        misses++;
        if (!quiet) {
          ctx.sfx('bad');
          ctx.vibrate();
        }
      }
      draw();
      if (quiet) return;
      if ([...word].every((c) => guessed.has(c))) ctx.win({ text: entry.display });
      else if (misses >= MAX_MISSES) ctx.gameOver({ text: ctx.t('lost', { w: entry.display }) });
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (k.length === 1 && kb.keys.has(k)) guess(k);
    });

    ctx.root.append(
      h('div', { class: 'stack' },
        h('div', { class: 'pill' }, ctx.t('cat', { c: WORD_CATEGORY_NAMES[ctx.lang][entry.category] })),
        drawing,
        slots,
        kb.el,
      ),
    );
    ctx.saved<string[]>()?.forEach((ch) => guess(ch, true));
    ctx.autosave(() => [...guessed]);
    draw();
  },
};

export default game;

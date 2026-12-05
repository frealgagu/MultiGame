import { h, svg } from '../core/dom';
import { createRng } from '../core/rng';
import type { GameDef } from '../core/types';
import { getWords, WORD_CATEGORY_NAMES } from '../data/words';
import { letterKeyboard } from './shared';

const MAX_MISSES = 6;

const game: GameDef = {
  id: 'hangman',
  icon: '🪢',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Hangman', desc: 'Guess the word letter by letter', help: 'Guess the hidden word one letter at a time. The category is your hint.\nEvery wrong letter adds a part to the drawing: 6 mistakes and you lose.', cat: 'Category: {c}', lost: 'The word was: {w}', misses: 'Mistakes: {n}/{m}' },
    es: { name: 'Ahorcado', desc: 'Adivina la palabra letra a letra', help: 'Adivina la palabra oculta letra a letra. La categoría es tu pista.\nCada letra equivocada añade una parte al dibujo: con 6 fallos pierdes.', cat: 'Categoría: {c}', lost: 'La palabra era: {w}', misses: 'Fallos: {n}/{m}' },
    fr: { name: 'Le Pendu', desc: 'Devinez le mot lettre par lettre', help: 'Devinez le mot caché une lettre à la fois. La catégorie est votre indice.\nChaque mauvaise lettre ajoute une partie au dessin : 6 erreurs et vous perdez.', cat: 'Catégorie : {c}', lost: 'Le mot était : {w}', misses: 'Erreurs : {n}/{m}' },
    pt: { name: 'Forca', desc: 'Adivinhe a palavra letra por letra', help: 'Adivinhe a palavra oculta uma letra de cada vez. A categoria é a sua dica.\nCada letra errada adiciona uma parte ao desenho: com 6 erros você perde.', cat: 'Categoria: {c}', lost: 'A palavra era: {w}', misses: 'Erros: {n}/{m}' },
  },
  start(ctx) {
    const words = createRng(`hangman-order-${ctx.lang}`).shuffle([...getWords(ctx.lang)]);
    const entry = words[(ctx.level - 1) % words.length];
    const word = entry.word;
    const guessed = new Set<string>();
    let misses = 0;

    const parts = [
      svg('circle', { cx: 70, cy: 38, r: 12 }),
      svg('line', { x1: 70, y1: 50, x2: 70, y2: 88 }),
      svg('line', { x1: 70, y1: 60, x2: 54, y2: 76 }),
      svg('line', { x1: 70, y1: 60, x2: 86, y2: 76 }),
      svg('line', { x1: 70, y1: 88, x2: 56, y2: 110 }),
      svg('line', { x1: 70, y1: 88, x2: 84, y2: 110 }),
    ];
    parts.forEach((p) => p.setAttribute('visibility', 'hidden'));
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
    function guess(ch: string) {
      if (guessed.has(ch) || misses >= MAX_MISSES) return;
      guessed.add(ch);
      const key = kb.keys.get(ch);
      if (word.includes(ch)) {
        key?.classList.add('hit');
        ctx.sfx('good');
      } else {
        key?.classList.add('miss');
        parts[misses].setAttribute('visibility', 'visible');
        misses++;
        ctx.sfx('bad');
        ctx.vibrate();
      }
      draw();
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
    draw();
  },
};

export default game;

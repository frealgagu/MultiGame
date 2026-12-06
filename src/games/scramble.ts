import { difficultyFor, scale } from '../core/difficulty';
import { createRng } from '../core/rng';
import { h } from '../core/dom';
import type { GameDef, Lang } from '../core/types';
import { getWords, WORD_CATEGORY_NAMES } from '../data/words';

const RANGES = [[3, 5], [6, 6], [7, 8], [9, 12]] as const;
const rangeOf = (level: number): number => {
  const { d } = difficultyFor(level);
  return d < 0.3 ? 0 : d < 0.6 ? 1 : d < 0.85 ? 2 : 3;
};

/** The words of a level: each length range walks its own shuffled list, without repeats until it is used up. */
export function scrambleEntries(lang: Lang, level: number) {
  const count = scale(difficultyFor(level).d, 3, 6);
  const [minLen, maxLen] = RANGES[rangeOf(level)];
  const pool = createRng(`scramble-order-${lang}`).shuffle(getWords(lang).filter((w) => w.word.length >= minLen && w.word.length <= maxLen));
  let start = 0;
  for (let lv = 1; lv < level; lv++) if (rangeOf(lv) === rangeOf(level)) start += scale(difficultyFor(lv).d, 3, 6);
  return Array.from({ length: Math.min(count, pool.length) }, (_, k) => pool[(start + k) % pool.length]);
}

const game: GameDef = {
  id: 'scramble',
  icon: '🔤',
  category: 'words',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Scrambled Words', desc: 'Put the letters back in order', help: 'The letters of each word are mixed up. Tap them in the right order to rebuild the word; tap a placed letter to take it back.\nThe clue helps you on easy levels. Hard levels use longer words and only show the category.', status: 'Word {a}/{b}', cat: 'Category: {c}' },
    es: { name: 'Letras revueltas', desc: 'Ordena las letras para formar la palabra', help: 'Las letras de cada palabra están mezcladas. Tócalas en el orden correcto para formar la palabra; toca una letra colocada para devolverla.\nEn los niveles fáciles te ayuda la pista. Los difíciles usan palabras más largas y solo muestran la categoría.', status: 'Palabra {a}/{b}', cat: 'Categoría: {c}' },
    fr: { name: 'Lettres mélangées', desc: 'Remettez les lettres dans l’ordre', help: 'Les lettres de chaque mot sont mélangées. Touchez-les dans le bon ordre pour reformer le mot ; touchez une lettre placée pour la reprendre.\nL’indice vous aide aux niveaux faciles. Les niveaux difficiles utilisent des mots plus longs et ne montrent que la catégorie.', status: 'Mot {a}/{b}', cat: 'Catégorie : {c}' },
    pt: { name: 'Letras embaralhadas', desc: 'Coloque as letras na ordem certa', help: 'As letras de cada palavra estão misturadas. Toque nelas na ordem certa para formar a palavra; toque em uma letra colocada para devolvê-la.\nNos níveis fáceis a dica ajuda. Os difíceis usam palavras mais longas e só mostram a categoria.', status: 'Palavra {a}/{b}', cat: 'Categoria: {c}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const entries = scrambleEntries(ctx.lang, ctx.level);
    const showClue = d < 0.65;

    let index = ctx.saved<number>() ?? 0;
    if (index >= entries.length) index = 0;
    ctx.autosave(() => (index ? index : undefined));

    let letters: string[] = [];
    let used: boolean[] = [];
    let picked: number[] = [];
    let busy = false;

    const hint = h('div', { class: 'pill sc-hint' });
    const slots = h('div', { class: 'sc-slots' });
    const tiles = h('div', { class: 'sc-tiles' });
    ctx.root.append(h('div', { class: 'stack sc-stack' }, hint, slots, tiles));

    function load() {
      const word = [...entries[index].word];
      letters = word.slice();
      for (let tries = 0; tries < 20 && letters.join('') === word.join(''); tries++) ctx.rng.shuffle(letters);
      used = letters.map(() => false);
      picked = [];
      const e = entries[index];
      hint.textContent = showClue ? e.clue : ctx.t('cat', { c: WORD_CATEGORY_NAMES[ctx.lang][e.category] });
      render();
    }

    function render() {
      const word = entries[index].word;
      slots.replaceChildren(...[...word].map((_, i) => h('button', {
        class: 'sc-slot' + (picked[i] !== undefined ? ' full' : ''),
        onclick: () => { if (!busy && i < picked.length) { picked.splice(i).forEach((p) => (used[p] = false)); ctx.sfx('tap'); render(); } },
      }, picked[i] !== undefined ? letters[picked[i]] : '')));
      tiles.replaceChildren(...letters.map((ch, i) => h('button', {
        class: 'sc-tile' + (used[i] ? ' used' : ''),
        onclick: () => tap(i),
      }, ch)));
      ctx.setInfo(ctx.t('status', { a: index + 1, b: entries.length }));
    }

    function tap(i: number) {
      if (busy || used[i]) return;
      used[i] = true;
      picked.push(i);
      ctx.sfx('tap');
      render();
      const word = entries[index].word;
      if (picked.length < word.length) return;
      if (picked.map((p) => letters[p]).join('') === word) {
        ctx.sfx('good');
        slots.classList.add('flash-good');
        busy = true;
        ctx.timeout(450, () => {
          busy = false;
          slots.classList.remove('flash-good');
          index++;
          if (index >= entries.length) { index = entries.length - 1; ctx.win({ text: entries.map((e) => e.display).join(' · ') }); }
          else load();
        });
      } else {
        ctx.sfx('bad');
        ctx.vibrate();
        slots.classList.add('flash-bad');
        busy = true;
        ctx.timeout(450, () => {
          busy = false;
          slots.classList.remove('flash-bad');
          picked = [];
          used = letters.map(() => false);
          render();
        });
      }
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (busy) return;
      // Keeps the correct beginning and adds the next right letter.
      const word = entries[index].word;
      let ok = 0;
      while (ok < picked.length && letters[picked[ok]] === word[ok]) ok++;
      picked.splice(ok).forEach((p) => (used[p] = false));
      const next = letters.findIndex((ch, i) => !used[i] && ch === word[ok]);
      if (next >= 0) tap(next);
    });
    load();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef, Lang, Rng } from '../core/types';
import { wheelWords } from '../data/wheel-words';
import { letterKeyboard } from './shared';

export const oneApart = (a: string, b: string) => a.length === b.length && [...a].filter((ch, i) => ch !== b[i]).length === 1;

/** Shortest chain of words from `a` to `b` (both included), or null. */
export function shortestPath(words: string[], a: string, b: string): string[] | null {
  const prev = new Map<string, string>([[a, '']]);
  const queue = [a];
  while (queue.length) {
    const w = queue.shift()!;
    if (w === b) {
      const path = [b];
      while (prev.get(path[0])) path.unshift(prev.get(path[0])!);
      return path;
    }
    for (const x of words) if (!prev.has(x) && oneApart(w, x)) { prev.set(x, w); queue.push(x); }
  }
  return null;
}

/** A start and an end word whose shortest ladder has between `min` and `max` steps. */
export function makeLadder(rng: Rng, lang: Lang, len: number, min: number, max: number): { words: string[]; path: string[] } | null {
  const words = wheelWords(lang).filter((w) => w.length === len);
  let best: string[] | null = null;
  for (const start of rng.shuffle(words.slice()).slice(0, 60)) {
    // Breadth-first from the start, keeping each word's distance.
    const dist = new Map<string, number>([[start, 0]]);
    const queue = [start];
    while (queue.length) {
      const w = queue.shift()!;
      for (const x of words) if (!dist.has(x) && oneApart(w, x)) { dist.set(x, dist.get(w)! + 1); queue.push(x); }
    }
    const far = [...dist].filter(([, d]) => d >= min && d <= max);
    if (far.length) {
      const [end] = rng.pick(far);
      return { words, path: shortestPath(words, start, end)! };
    }
    const longest = [...dist].sort((a, b) => b[1] - a[1])[0];
    if (longest[1] >= 2 && (!best || longest[1] > best.length - 1)) best = shortestPath(words, start, longest[0]);
  }
  return best ? { words, path: best } : null;
}

const game: GameDef = {
  id: 'word-ladder',
  icon: '🪜',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Word Ladder', desc: 'Change one letter at a time to reach the last word', help: 'Go from the top word to the bottom one by changing one letter at a time. Every step must be a real word with the same letters in the same places except one.\nType the next word and tap ✔. ↶ takes back a step and 💡 shows the next one.', status: 'Steps: {a} · Fewest: {b}', notWord: 'Not in the list', oneLetter: 'Change exactly one letter' },
    es: { name: 'Escalera de palabras', desc: 'Cambia una letra a la vez hasta llegar a la última palabra', help: 'Ve de la palabra de arriba a la de abajo cambiando una sola letra cada vez. Cada paso debe ser una palabra real con las mismas letras en el mismo lugar menos una.\nEscribe la siguiente palabra y toca ✔. ↶ deshace un paso y 💡 muestra el siguiente.', status: 'Pasos: {a} · Mínimo: {b}', notWord: 'No está en la lista', oneLetter: 'Cambia exactamente una letra' },
    fr: { name: 'Échelle de mots', desc: 'Changez une lettre à la fois pour arriver au dernier mot', help: 'Passez du mot du haut à celui du bas en changeant une seule lettre à chaque fois. Chaque étape doit être un vrai mot, avec les mêmes lettres aux mêmes places sauf une.\nTapez le mot suivant puis touchez ✔. ↶ annule une étape et 💡 montre la suivante.', status: 'Étapes : {a} · Minimum : {b}', notWord: 'Pas dans la liste', oneLetter: 'Changez une seule lettre' },
    pt: { name: 'Escada de palavras', desc: 'Troque uma letra por vez até chegar à última palavra', help: 'Vá da palavra de cima até a de baixo trocando uma letra por vez. Cada passo deve ser uma palavra real com as mesmas letras no mesmo lugar, menos uma.\nDigite a próxima palavra e toque em ✔. ↶ desfaz um passo e 💡 mostra o próximo.', status: 'Passos: {a} · Mínimo: {b}', notWord: 'Não está na lista', oneLetter: 'Troque exatamente uma letra' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const len = d < 0.5 ? 3 : 4;
    const min = d < 0.25 ? 2 : d < 0.6 ? 3 : 4;
    const ladder = makeLadder(ctx.rng, ctx.lang, len, min, min + 2) ?? makeLadder(ctx.rng, ctx.lang, 4, 2, 6)!;
    const { words, path } = ladder;
    const startWord = path[0], endWord = path[path.length - 1];
    let steps: string[] = [startWord];
    const saved = ctx.saved<string[]>();
    if (saved?.[0] === startWord) steps = saved;
    ctx.autosave(() => (steps.length > 1 ? steps : undefined));
    let typed = '';
    const L = startWord.length;

    const ladderEl = h('div', { class: 'wl-ladder' });
    const msg = h('div', { class: 'lb-msg' });
    const kb = letterKeyboard(ctx.lang, (k) => key(k), ['⌫', '✔']);
    ctx.root.append(h('div', { class: 'stack wl-stack' }, ladderEl, msg, kb.el));

    const row = (w: string, cls: string, compare?: string) => h('div', { class: 'wl-row ' + cls },
      ...Array.from({ length: L }, (_, i) => h('span', { class: 'wl-cell' + (compare && w[i] && w[i] === compare[i] ? ' same' : '') }, w[i] ?? '')));

    function render() {
      const last = steps[steps.length - 1];
      const rows = steps.map((w, k) => row(w, k === 0 ? 'start' : '', endWord));
      if (last !== endWord) rows.push(row(typed, 'typing'), row(endWord, 'end'));
      ladderEl.replaceChildren(...rows);
      ctx.setInfo(ctx.t('status', { a: steps.length - 1, b: path.length - 1 }));
    }

    const say = (text: string) => {
      msg.textContent = text;
      msg.className = 'lb-msg bad';
      ctx.sfx('bad');
      ctx.timeout(1000, () => { if (msg.textContent === text) msg.textContent = ''; });
    };

    function key(k: string) {
      if (steps[steps.length - 1] === endWord) return;
      if (k === '⌫') typed = typed.slice(0, -1);
      else if (k === '✔') {
        if (typed.length < L) return;
        const last = steps[steps.length - 1];
        if (!oneApart(last, typed)) say(ctx.t('oneLetter'));
        else if (!words.includes(typed)) say(ctx.t('notWord'));
        else {
          steps.push(typed);
          ctx.sfx(typed === endWord ? 'win' : 'good');
          if (typed === endWord) ctx.timeout(400, () => ctx.win({ text: ctx.t('status', { a: steps.length - 1, b: path.length - 1 }) }));
        }
        typed = '';
      } else if (typed.length < L) { typed += k; ctx.sfx('tap'); }
      render();
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      if (steps.length > 1 && steps[steps.length - 1] !== endWord) { steps.pop(); typed = ''; render(); }
    });
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // From a dead end, step back to the last word that still leads to the end.
      let rest = shortestPath(words, steps[steps.length - 1], endWord);
      while (!rest && steps.length > 1) { steps.pop(); rest = shortestPath(words, steps[steps.length - 1], endWord); }
      if (!rest || rest.length < 2) return;
      typed = rest[1];
      ctx.sfx('pop');
      render();
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') key('✔');
      else if (e.key === 'Backspace') key('⌫');
      else if (/^[a-zñ]$/i.test(e.key)) key(e.key.toUpperCase());
    });
    render();
  },
};

export default game;

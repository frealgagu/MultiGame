import { h } from '../core/dom';
import type { GameDef, Lang, Rng } from '../core/types';
import { wheelWords } from '../data/wheel-words';

const COMMON = 'EARIOSTNLCUDMP';

/** Words of 3+ letters made only from `letters` (repeats allowed) that use `center`. */
export function beeWords(lang: Lang, letters: string[], center: string): string[] {
  const set = new Set(letters);
  return wheelWords(lang).filter((w) => w.length >= 3 && w.includes(center) && [...w].every((ch) => set.has(ch)));
}

export function makeBee(rng: Rng, lang: Lang, want: number): { letters: string[]; center: string; words: string[] } {
  const words = wheelWords(lang);
  const seeds = rng.shuffle(words.filter((w) => { const n = new Set(w).size; return n >= 5 && n <= 7; }));
  let best = { letters: [] as string[], center: '', words: [] as string[] };
  for (const seed of seeds.slice(0, 80)) {
    const letters = [...new Set(seed)];
    for (const ch of rng.shuffle([...COMMON])) if (letters.length < 7 && !letters.includes(ch)) letters.push(ch);
    for (const center of letters) {
      const found = beeWords(lang, letters, center);
      if (found.length > best.words.length) best = { letters, center, words: found };
    }
    if (best.words.length >= want + 3) break;
  }
  return { ...best, letters: rng.shuffle(best.letters.filter((ch) => ch !== best.center)) };
}

const game: GameDef = {
  id: 'letter-bee',
  icon: '🐝',
  category: 'words',
  mode: 'levels',
  strings: {
    en: { name: 'Letter Bee', desc: 'Make words with seven letters, always using the middle one', help: 'Tap the letters to spell words of three or more letters, then tap ✔. Every word must use the letter in the middle; letters can be used more than once.\nFind the number of words the level asks for. 💡 shows the start of a word you have not found yet.', status: 'Words: {a}/{b}', short: 'Too short', missing: 'Use the middle letter', unknown: 'Not in the list', again: 'Already found' },
    es: { name: 'Abeja de letras', desc: 'Forma palabras con siete letras usando siempre la del centro', help: 'Toca las letras para formar palabras de tres o más letras y luego toca ✔. Toda palabra debe usar la letra del centro; las letras se pueden repetir.\nEncuentra las palabras que pide el nivel. 💡 muestra el comienzo de una palabra que aún no has encontrado.', status: 'Palabras: {a}/{b}', short: 'Muy corta', missing: 'Usa la letra del centro', unknown: 'No está en la lista', again: 'Ya la encontraste' },
    fr: { name: 'Abeille de lettres', desc: 'Formez des mots avec sept lettres en utilisant celle du milieu', help: 'Touchez les lettres pour former des mots de trois lettres ou plus, puis touchez ✔. Chaque mot doit utiliser la lettre du milieu ; les lettres peuvent servir plusieurs fois.\nTrouvez le nombre de mots demandé par le niveau. 💡 montre le début d’un mot pas encore trouvé.', status: 'Mots : {a}/{b}', short: 'Trop court', missing: 'Utilisez la lettre du milieu', unknown: 'Pas dans la liste', again: 'Déjà trouvé' },
    pt: { name: 'Abelha de letras', desc: 'Forme palavras com sete letras usando sempre a do centro', help: 'Toque nas letras para formar palavras de três letras ou mais e depois toque em ✔. Toda palavra deve usar a letra do centro; as letras podem se repetir.\nEncontre as palavras que o nível pede. 💡 mostra o começo de uma palavra que você ainda não encontrou.', status: 'Palavras: {a}/{b}', short: 'Muito curta', missing: 'Use a letra do centro', unknown: 'Não está na lista', again: 'Já encontrada' },
  },
  start(ctx) {
    const wantMax = ctx.scale(4, 16);
    const bee = makeBee(ctx.rng, ctx.lang, wantMax);
    let outer = bee.letters;
    const target = Math.max(2, Math.min(wantMax, Math.floor(bee.words.length * 0.75)));
    let found: string[] = [];
    const saved = ctx.saved<string[]>();
    if (saved) found = saved.filter((w) => bee.words.includes(w));
    ctx.autosave(() => (found.length ? found : undefined));
    let typed = '';
    let hintWord = '';

    const input = h('div', { class: 'lb-input' });
    const msg = h('div', { class: 'lb-msg' });
    const comb = h('div', { class: 'lb-comb' });
    const list = h('div', { class: 'lb-found' });
    const actions = h('div', { class: 'lb-actions' },
      h('button', { class: 'btn', onclick: () => { typed = typed.slice(0, -1); render(); } }, '⌫'),
      h('button', { class: 'btn', onclick: () => { outer = ctx.rng.shuffle(outer.slice()); ctx.sfx('move'); render(); } }, '🔀'),
      h('button', { class: 'btn primary', onclick: () => submit() }, '✔'));
    ctx.root.append(h('div', { class: 'stack lb-stack' }, input, msg, comb, actions, list));

    const say = (text: string, good = false) => {
      msg.textContent = text;
      msg.className = 'lb-msg ' + (good ? 'good' : 'bad');
      ctx.timeout(900, () => { if (msg.textContent === text) msg.textContent = ''; });
    };

    function submit() {
      const w = typed;
      typed = '';
      if (w.length < 3) say(ctx.t('short'));
      else if (!w.includes(bee.center)) say(ctx.t('missing'));
      else if (found.includes(w)) say(ctx.t('again'));
      else if (!bee.words.includes(w)) { say(ctx.t('unknown')); ctx.sfx('bad'); }
      else {
        found.push(w);
        if (w === hintWord) hintWord = '';
        say('+' + w.length, true);
        ctx.sfx('good');
        if (found.length >= target) ctx.timeout(500, () => ctx.win({ text: ctx.t('status', { a: found.length, b: target }) }));
      }
      render();
    }

    function render() {
      input.textContent = typed || (hintWord ? hintWord.slice(0, 2) + '·'.repeat(hintWord.length - 2) : '');
      input.classList.toggle('ghost', !typed && !!hintWord);
      const letters = [bee.center, ...outer];
      comb.replaceChildren(...letters.map((ch, k) => h('button', { class: 'lb-cell' + (k === 0 ? ' center' : ''), style: `--k:${k}`, onclick: () => { if (typed.length < 12) typed += ch; ctx.sfx('tap'); render(); } }, ch)));
      list.replaceChildren(...found.slice().sort().map((w) => h('span', { class: 'lb-word' }, w)));
      ctx.setInfo(ctx.t('status', { a: found.length, b: target }));
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const left = bee.words.filter((w) => !found.includes(w)).sort((a, b) => a.length - b.length);
      hintWord = left[0] ?? '';
      typed = '';
      render();
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = e.key.toUpperCase();
      if (e.key === 'Enter') submit();
      else if (e.key === 'Backspace') { typed = typed.slice(0, -1); render(); }
      else if (k.length === 1 && (k === bee.center || outer.includes(k))) { typed += k; render(); }
    });
    render();
  },
};

export default game;

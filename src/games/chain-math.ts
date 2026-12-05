import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const LIVES = 3;

/** A start number and a chain of `steps` operations that keeps the running value between 1 and 99. */
export function makeChain(rng: Rng, steps: number, hard: boolean): { start: number; ops: string[]; result: number } {
  const start = rng.int(2, 9);
  let v = start;
  const ops: string[] = [];
  for (let k = 0; k < steps; k++) {
    const choices: string[] = [];
    if (v < 90) choices.push('+');
    if (v > 3) choices.push('−');
    if (hard && v <= 33) choices.push('×');
    if (hard && v % 2 === 0 && v > 2) choices.push('÷');
    const op = rng.pick(choices);
    if (op === '+') { const n = rng.int(1, Math.min(9, 99 - v)); v += n; ops.push(`+ ${n}`); }
    else if (op === '−') { const n = rng.int(1, Math.min(9, v - 1)); v -= n; ops.push(`− ${n}`); }
    else if (op === '×') { const n = v <= 19 ? rng.int(2, 3) : 2; v *= n; ops.push(`× ${n}`); }
    else { const n = v % 3 === 0 && rng.chance(0.4) ? 3 : 2; v /= n; ops.push(`÷ ${n}`); }
  }
  return { start, ops, result: v };
}

const game: GameDef = {
  id: 'chain-math',
  icon: '🧠',
  category: 'memory',
  mode: 'score',
  strings: {
    en: { name: 'Mental Chain', desc: 'Keep the running result in your head', help: 'A number appears, followed by a series of operations, one at a time. Do them in your head and type the final result.\nEach right answer makes the chain longer; later, × and ÷ join in. You have three lives.', status: 'Score: {s} · {l}', answer: 'Result?' },
    es: { name: 'Cadena mental', desc: 'Lleva el resultado en la cabeza', help: 'Aparece un número y luego una serie de operaciones, una a una. Hazlas de memoria y escribe el resultado final.\nCada acierto alarga la cadena; más adelante aparecen × y ÷. Tienes tres vidas.', status: 'Puntos: {s} · {l}', answer: '¿Resultado?' },
    fr: { name: 'Chaîne mentale', desc: 'Gardez le résultat en tête', help: 'Un nombre apparaît, puis une série d’opérations, une à la fois. Faites-les de tête et tapez le résultat final.\nChaque bonne réponse allonge la chaîne ; plus tard, × et ÷ s’y ajoutent. Vous avez trois vies.', status: 'Score : {s} · {l}', answer: 'Résultat ?' },
    pt: { name: 'Corrente mental', desc: 'Guarde o resultado na cabeça', help: 'Aparece um número e depois uma série de operações, uma de cada vez. Faça as contas de cabeça e digite o resultado final.\nCada acerto aumenta a corrente; mais adiante entram × e ÷. Você tem três vidas.', status: 'Pontos: {s} · {l}', answer: 'Resultado?' },
  },
  start(ctx) {
    let score = 0, lives = LIVES;
    let result = 0;
    let typed = '';
    let answering = false;
    const shown = h('div', { class: 'cm-shown' });
    const input = h('div', { class: 'cm-input' });
    const pad = h('div', { class: 'numpad cm-pad' },
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => h('button', { onclick: () => key(String(n)) }, n)),
      h('button', { onclick: () => key('⌫') }, '⌫'),
      h('button', { onclick: () => key('0') }, 0),
      h('button', { class: 'cm-ok', onclick: () => key('✔') }, '✔'));
    ctx.root.append(h('div', { class: 'stack' }, shown, input, pad));

    const status = () => ctx.setInfo(ctx.t('status', { s: score, l: '❤️'.repeat(lives) + '🤍'.repeat(LIVES - lives) }));

    function round() {
      answering = false;
      typed = '';
      input.textContent = '';
      pad.classList.add('off');
      const chain = makeChain(ctx.rng, 2 + Math.floor(score / 2), score >= 4);
      result = chain.result;
      const items = [String(chain.start), ...chain.ops];
      const speed = Math.max(700, 1300 - score * 40);
      items.forEach((txt, k) => ctx.timeout(400 + k * speed, () => {
        shown.textContent = txt;
        shown.classList.remove('pop');
        void shown.offsetWidth;
        shown.classList.add('pop');
        ctx.sfx('tap');
      }));
      ctx.timeout(400 + items.length * speed, () => {
        shown.textContent = ctx.t('answer');
        shown.classList.remove('pop');
        pad.classList.remove('off');
        answering = true;
      });
    }

    function key(k: string) {
      if (!answering) return;
      if (k === '⌫') typed = typed.slice(0, -1);
      else if (k === '✔') {
        if (!typed) return;
        answering = false;
        if (Number(typed) === result) {
          score++;
          ctx.sfx('good');
          input.classList.add('flash-good');
        } else {
          lives--;
          ctx.sfx('bad');
          ctx.vibrate();
          shown.textContent = `= ${result}`;
          input.classList.add('flash-bad');
        }
        status();
        ctx.timeout(900, () => {
          input.classList.remove('flash-good', 'flash-bad');
          if (lives <= 0) ctx.gameOver({ score });
          else round();
        });
        return;
      } else if (typed.length < 3) typed += k;
      input.textContent = typed;
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) key(e.key);
      else if (e.key === 'Backspace') key('⌫');
      else if (e.key === 'Enter') key('✔');
    });
    status();
    round();
  },
};

export default game;

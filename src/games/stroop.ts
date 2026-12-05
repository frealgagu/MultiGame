import { h } from '../core/dom';
import type { GameDef } from '../core/types';

const DURATION = 45;
const INKS = [
  { key: 'red', css: '#ff4d5e' },
  { key: 'blue', css: '#3d8bff' },
  { key: 'green', css: '#2fcf7a' },
  { key: 'yellow', css: '#ffd23d' },
  { key: 'purple', css: '#a55cff' },
  { key: 'orange', css: '#ff8c2e' },
];

const game: GameDef = {
  id: 'stroop',
  icon: '🎨',
  category: 'memory',
  mode: 'score',
  strings: {
    en: { name: 'Color Clash', desc: 'Tap the color of the ink, not the word', help: 'A color name appears painted in some color. Tap the button for the INK color, ignoring what the word says.\nYou have 45 seconds. Each mistake costs 2 seconds.', status: 'Time: {t}s · Score: {s}', red: 'RED', blue: 'BLUE', green: 'GREEN', yellow: 'YELLOW', purple: 'PURPLE', orange: 'ORANGE', ask: 'What color is the ink?' },
    es: { name: 'Choque de colores', desc: 'Toca el color de la tinta, no la palabra', help: 'Aparece el nombre de un color pintado de algún color. Toca el botón del color de la TINTA, sin hacer caso a lo que dice la palabra.\nTienes 45 segundos. Cada error resta 2 segundos.', status: 'Tiempo: {t}s · Puntos: {s}', red: 'ROJO', blue: 'AZUL', green: 'VERDE', yellow: 'AMARILLO', purple: 'MORADO', orange: 'NARANJA', ask: '¿De qué color es la tinta?' },
    fr: { name: 'Choc des couleurs', desc: "Touchez la couleur de l'encre, pas le mot", help: "Un nom de couleur apparaît écrit dans une certaine couleur. Touchez le bouton de la couleur de l'ENCRE, sans tenir compte du mot.\nVous avez 45 secondes. Chaque erreur coûte 2 secondes.", status: 'Temps : {t} s · Score : {s}', red: 'ROUGE', blue: 'BLEU', green: 'VERT', yellow: 'JAUNE', purple: 'VIOLET', orange: 'ORANGE', ask: "De quelle couleur est l'encre ?" },
    pt: { name: 'Choque de cores', desc: 'Toque na cor da tinta, não na palavra', help: 'Aparece o nome de uma cor pintado de alguma cor. Toque no botão da cor da TINTA, ignorando o que a palavra diz.\nVocê tem 45 segundos. Cada erro custa 2 segundos.', status: 'Tempo: {t}s · Pontos: {s}', red: 'VERMELHO', blue: 'AZUL', green: 'VERDE', yellow: 'AMARELO', purple: 'ROXO', orange: 'LARANJA', ask: 'Qual é a cor da tinta?' },
  },
  start(ctx) {
    const rng = ctx.rng;
    let score = 0, left = DURATION, ink = 0;
    const word = h('div', { class: 'st-word' });
    const choices = h('div', { class: 'choices' });
    const bar = h('div', { class: 'qm-bar' }, h('div'));
    ctx.root.append(h('div', { class: 'stack' }, bar, h('p', { class: 'tagline' }, ctx.t('ask')), word, choices));

    const next = () => {
      const n = score < 6 ? 4 : 6;
      const pool = INKS.slice(0, n);
      ink = rng.int(0, n - 1);
      const label = rng.chance(0.2) ? ink : rng.pick([...pool.keys()].filter((k) => k !== ink));
      word.textContent = ctx.t(pool[label].key);
      word.style.color = pool[ink].css;
      // Buttons show color names in neutral text, in random order.
      choices.replaceChildren(...rng.shuffle([...pool.keys()]).map((k) =>
        h('button', { class: 'st-btn', onclick: (e: Event) => pick(k, e.currentTarget as HTMLElement) }, ctx.t(pool[k].key))));
    };
    const pick = (k: number, el: HTMLElement) => {
      if (left <= 0) return;
      if (k === ink) { score++; ctx.sfx('good'); next(); }
      else { left = Math.max(0, left - 2); ctx.sfx('bad'); ctx.vibrate(); el.classList.add('flash-bad'); }
      draw();
    };
    const draw = () => {
      ctx.setInfo(ctx.t('status', { t: Math.ceil(left), s: score }));
      (bar.firstChild as HTMLElement).style.width = `${(left / DURATION) * 100}%`;
      if (left <= 0) ctx.gameOver({ score });
    };
    ctx.loop((dt) => {
      if (left <= 0) return;
      left = Math.max(0, left - dt);
      draw();
    });
    next();
    draw();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef } from '../core/types';

const DURATION = 60;

const game: GameDef = {
  id: 'quick-math',
  icon: '⚡',
  category: 'numbers',
  mode: 'score',
  strings: {
    en: { name: 'Quick Math', desc: 'Solve as many sums as you can in 60 seconds', help: 'Pick the right answer as fast as you can. Every correct answer scores a point and the questions get harder.\nA wrong answer costs you 3 seconds.', status: 'Time: {t}s · Score: {s}' },
    es: { name: 'Cálculo rápido', desc: 'Resuelve todas las cuentas que puedas en 60 segundos', help: 'Elige la respuesta correcta lo más rápido que puedas. Cada acierto suma un punto y las preguntas se vuelven más difíciles.\nUn fallo te cuesta 3 segundos.', status: 'Tiempo: {t}s · Puntos: {s}' },
    fr: { name: 'Calcul rapide', desc: 'Résolvez un maximum de calculs en 60 secondes', help: 'Choisissez la bonne réponse le plus vite possible. Chaque bonne réponse rapporte un point et les questions deviennent plus difficiles.\nUne erreur vous coûte 3 secondes.', status: 'Temps : {t} s · Score : {s}' },
    pt: { name: 'Cálculo rápido', desc: 'Resolva o máximo de contas em 60 segundos', help: 'Escolha a resposta certa o mais rápido possível. Cada acerto vale um ponto e as perguntas ficam mais difíceis.\nUm erro custa 3 segundos.', status: 'Tempo: {t}s · Pontos: {s}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    let score = 0;
    let left = DURATION;
    let answer = 0;
    const question = h('div', { class: 'qm-question' });
    const choices = h('div', { class: 'choices' });
    const bar = h('div', { class: 'qm-bar' }, h('div'));
    ctx.root.append(h('div', { class: 'stack' }, bar, question, choices));

    const next = () => {
      const lvl = Math.min(6, Math.floor(score / 4));
      const ops = lvl < 1 ? ['+'] : lvl < 2 ? ['+', '−'] : lvl < 4 ? ['+', '−', '×'] : ['+', '−', '×', '÷'];
      const op = rng.pick(ops);
      const big = 9 + lvl * 8;
      let a = rng.int(1, big), b = rng.int(1, big);
      if (op === '×') { a = rng.int(2, 5 + lvl * 2); b = rng.int(2, 10); }
      if (op === '÷') { b = rng.int(2, 9); answer = rng.int(2, 9 + lvl); a = answer * b; }
      if (op === '−' && b > a) [a, b] = [b, a];
      answer = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
      question.textContent = `${a} ${op} ${b} = ?`;
      const opts = new Set([answer]);
      while (opts.size < 4) {
        const delta = rng.int(1, Math.max(3, Math.round(Math.abs(answer) * 0.2)));
        const v = answer + (rng.chance(0.5) ? delta : -delta);
        if (v >= 0) opts.add(v);
      }
      choices.replaceChildren(...rng.shuffle([...opts]).map((v) => h('button', { onclick: (e: Event) => choose(v, e.currentTarget as HTMLElement) }, v)));
    };

    const choose = (v: number, el: HTMLElement) => {
      if (left <= 0) return;
      if (v === answer) {
        score++;
        ctx.sfx('good');
        next();
      } else {
        left = Math.max(0, left - 3);
        ctx.sfx('bad');
        ctx.vibrate();
        el.classList.add('flash-bad');
      }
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

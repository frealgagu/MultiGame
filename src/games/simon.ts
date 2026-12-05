import { h } from '../core/dom';
import type { GameDef, SfxName } from '../core/types';

const PADS = ['#ff5c6c', '#3ddc97', '#48b5ff', '#ffc857'];
const SOUNDS: SfxName[] = ['tap', 'pop', 'move', 'good'];

const game: GameDef = {
  id: 'simon',
  icon: '🚦',
  category: 'memory',
  mode: 'score',
  strings: {
    en: { name: 'Simon', desc: 'Repeat the growing sequence of colors', help: 'Watch the buttons light up, then tap them in the same order.\nEach round adds one more step, and the sequence plays a little faster. One mistake ends the game.', watch: 'Watch…', go: 'Your turn', status: 'Score: {n}' },
    es: { name: 'Simón', desc: 'Repite la secuencia de colores, cada vez más larga', help: 'Mira cómo se iluminan los botones y luego tócalos en el mismo orden.\nCada ronda añade un paso más y la secuencia va un poco más rápido. Un error termina la partida.', watch: 'Observa…', go: 'Tu turno', status: 'Puntos: {n}' },
    fr: { name: 'Simon', desc: 'Répétez la séquence de couleurs qui s’allonge', help: 'Regardez les boutons s’allumer, puis touchez-les dans le même ordre.\nChaque manche ajoute une étape et la séquence va un peu plus vite. Une erreur termine la partie.', watch: 'Regardez…', go: 'À vous', status: 'Score : {n}' },
    pt: { name: 'Simão', desc: 'Repita a sequência de cores, cada vez maior', help: 'Veja os botões acenderem e depois toque neles na mesma ordem.\nCada rodada acrescenta um passo e a sequência fica um pouco mais rápida. Um erro termina o jogo.', watch: 'Observe…', go: 'Sua vez', status: 'Pontos: {n}' },
  },
  start(ctx) {
    const seq: number[] = [];
    let step = 0;
    let listening = false;
    let over = false;
    const label = h('div', { class: 'pill' });
    const pads = PADS.map((color, i) => {
      const b = h('button', { class: 'sm-pad', onclick: () => press(i) });
      b.style.setProperty('--pad', color);
      return b;
    });
    ctx.root.append(h('div', { class: 'stack' }, label, h('div', { class: 'sm-board' }, pads)));

    const flash = (i: number, ms: number) => {
      pads[i].classList.add('lit');
      ctx.sfx(SOUNDS[i]);
      ctx.timeout(ms, () => pads[i].classList.remove('lit'));
    };

    function play() {
      listening = false;
      label.textContent = ctx.t('watch');
      seq.push(ctx.rng.int(0, 3));
      const speed = Math.max(260, 650 - seq.length * 25);
      seq.forEach((p, k) => ctx.timeout(600 + k * speed, () => flash(p, speed * 0.6)));
      ctx.timeout(600 + seq.length * speed, () => {
        step = 0;
        listening = true;
        label.textContent = ctx.t('go');
      });
      ctx.setInfo(ctx.t('status', { n: seq.length - 1 }));
    }

    function press(i: number) {
      if (!listening || over) return;
      flash(i, 220);
      if (seq[step] !== i) {
        over = true;
        listening = false;
        ctx.sfx('lose');
        ctx.vibrate();
        pads[seq[step]].classList.add('hint');
        ctx.timeout(700, () => ctx.gameOver({ score: seq.length - 1 }));
        return;
      }
      step++;
      if (step === seq.length) {
        listening = false;
        ctx.setInfo(ctx.t('status', { n: seq.length }));
        ctx.timeout(450, play);
      }
    }

    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = ['1', '2', '3', '4'].indexOf(e.key);
      if (k >= 0) press(k);
    });
    play();
  },
};

export default game;

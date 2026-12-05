import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS } from './shared';

const CAP = 4;

const game: GameDef = {
  id: 'color-sort',
  icon: '🧪',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Color Sort', desc: 'Sort the balls so each tube holds one color', help: 'Tap a tube to pick up its top ball(s), then tap another tube to drop them.\nYou can only drop onto an empty tube or onto a ball of the same color, and each tube holds 4 balls.\nWin when every tube contains a single color. Stuck? Use Undo or add an extra tube.', moves: 'Moves: {n}', extra: '+ Tube' },
    es: { name: 'Ordena colores', desc: 'Ordena las bolas para que cada tubo tenga un color', help: 'Toca un tubo para coger su bola (o bolas) de arriba y luego toca otro tubo para soltarlas.\nSolo puedes soltar en un tubo vacío o sobre una bola del mismo color, y cada tubo admite 4 bolas.\nGanas cuando cada tubo tiene un solo color. ¿Atascado? Usa Deshacer o añade un tubo extra.', moves: 'Movimientos: {n}', extra: '+ Tubo' },
    fr: { name: 'Tri des couleurs', desc: 'Triez les billes pour un tube par couleur', help: "Touchez un tube pour prendre sa ou ses billes du dessus, puis touchez un autre tube pour les déposer.\nOn ne peut déposer que dans un tube vide ou sur une bille de même couleur, et chaque tube contient 4 billes.\nGagnez quand chaque tube n'a qu'une couleur. Bloqué ? Annulez ou ajoutez un tube.", moves: 'Coups : {n}', extra: '+ Tube' },
    pt: { name: 'Separe as cores', desc: 'Separe as bolas para cada tubo ter uma cor', help: 'Toque em um tubo para pegar a(s) bola(s) do topo e depois toque em outro tubo para soltá-las.\nSó dá para soltar em um tubo vazio ou sobre uma bola da mesma cor, e cada tubo comporta 4 bolas.\nVença quando cada tubo tiver uma só cor. Travou? Use Desfazer ou adicione um tubo extra.', moves: 'Movimentos: {n}', extra: '+ Tubo' },
  },
  start(ctx) {
    const colors = ctx.scale(3, 11);
    let tubes: number[][] = [];
    do {
      const balls = ctx.rng.shuffle(Array.from({ length: colors * CAP }, (_, i) => i % colors));
      tubes = Array.from({ length: colors }, (_, t) => balls.slice(t * CAP, t * CAP + CAP));
    } while (tubes.some((t) => t.every((b) => b === t[0])));
    tubes.push([], []);
    let sel = -1, moves = 0, extraUsed = false;
    const history: number[][][] = [];
    const saved = ctx.saved<{ tubes: number[][]; moves: number; extraUsed: boolean }>();
    if (saved) ({ tubes, moves, extraUsed } = saved);
    ctx.autosave(() => ({ tubes, moves, extraUsed }));

    const wrap = h('div', { class: 'cs-wrap' });
    ctx.root.append(wrap);

    const solved = () => tubes.every((t) => !t.length || (t.length === CAP && t.every((b) => b === t[0])));
    const topRun = (t: number[]) => {
      let k = 1;
      while (k < t.length && t[t.length - 1 - k] === t[t.length - 1]) k++;
      return k;
    };

    function tap(i: number) {
      if (sel < 0) {
        if (tubes[i].length) { sel = i; ctx.sfx('tap'); }
      } else if (sel === i) sel = -1;
      else {
        const from = tubes[sel], to = tubes[i];
        const color = from[from.length - 1];
        if (to.length < CAP && (!to.length || to[to.length - 1] === color)) {
          history.push(tubes.map((t) => t.slice()));
          const count = Math.min(topRun(from), CAP - to.length);
          for (let k = 0; k < count; k++) to.push(from.pop()!);
          moves++;
          ctx.sfx('pop');
          sel = -1;
          render();
          if (solved()) ctx.win({ text: ctx.t('moves', { n: moves }) });
          return;
        }
        ctx.sfx('bad');
        sel = tubes[i].length ? i : -1;
      }
      render();
    }

    function render() {
      const perRow = tubes.length > 7 ? Math.ceil(tubes.length / 2) : tubes.length;
      const rows = Math.ceil(tubes.length / perRow);
      const fitW = Math.floor(((ctx.root.clientWidth || 360) - 20) / perRow) - 10;
      const fitH = Math.floor((((ctx.root.clientHeight || 520) - 24 - (rows - 1) * 14) / rows - 14) / CAP);
      const w = Math.max(24, Math.min(64, fitW, fitH));
      wrap.style.gridTemplateColumns = `repeat(${perRow}, ${w}px)`;
      wrap.replaceChildren(...tubes.map((t, i) => {
        const tube = h('button', { class: 'cs-tube' + (i === sel ? ' sel' : ''), onclick: () => tap(i) });
        tube.style.cssText = `width:${w}px;height:${w * CAP + 14}px`;
        t.forEach((b) => tube.append(h('div', { class: 'cs-ball', style: `width:${w - 10}px;height:${w - 10}px;background:${COLORS[b]}` })));
        return tube;
      }));
      ctx.setInfo(ctx.t('moves', { n: moves }));
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => { if (history.length) {
        const count = tubes.length;
        tubes = history.pop()!;
        while (tubes.length < count) tubes.push([]);
        sel = -1;
        render();
      } });
    const extraBtn = ctx.addTool(ctx.t('extra'), (b) => {
      if (extraUsed) return;
      extraUsed = true;
      tubes.push([]);
      b.disabled = true;
      render();
    });
    extraBtn.disabled = extraUsed;
    render();
  },
};

export default game;

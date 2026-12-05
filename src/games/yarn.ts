import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { COLORS } from './shared';

const PER_SPOOL = 3;

export interface YarnState {
  /** Columns of yarn, last item on top. Values are color indices. */
  cols: number[][];
  tray: number[];
  /** Spools being filled: color and how many pieces it has (-1 = empty place, the queue ran out). */
  spools: { color: number; filled: number }[];
  /** Colors of the spools still to come. */
  queue: number[];
}

/** Applies taking the top of column `c`; returns false when it cannot be done (empty column or full tray). */
export function take(s: YarnState, c: number, traySize: number): boolean {
  const col = s.cols[c];
  if (!col.length) return false;
  const color = col[col.length - 1];
  const spool = s.spools.find((sp) => sp.color === color && sp.filled < PER_SPOOL);
  if (!spool && s.tray.length >= traySize) return false;
  col.pop();
  if (spool) spool.filled++;
  else s.tray.push(color);
  settle(s);
  return true;
}

/** Full spools leave and the next ones come in; pieces waiting on the tray jump onto matching spools. */
export function settle(s: YarnState): void {
  for (let changed = true; changed; ) {
    changed = false;
    s.spools.forEach((sp, k) => {
      if (sp.color >= 0 && sp.filled >= PER_SPOOL) {
        s.spools[k] = s.queue.length ? { color: s.queue.shift()!, filled: 0 } : { color: -1, filled: 0 };
        changed = true;
      }
    });
    for (let i = 0; i < s.tray.length; i++) {
      const sp = s.spools.find((x) => x.color === s.tray[i] && x.filled < PER_SPOOL);
      if (!sp) continue;
      sp.filled++;
      s.tray.splice(i, 1);
      changed = true;
      break;
    }
  }
}

export const solved = (s: YarnState) => s.cols.every((c) => !c.length) && !s.tray.length;
const clone = (s: YarnState): YarnState => ({ cols: s.cols.map((c) => c.slice()), tray: s.tray.slice(), spools: s.spools.map((x) => ({ ...x })), queue: s.queue.slice() });

/** Depth-first search for a way to clear the board, within a budget of states. */
export function solvable(start: YarnState, traySize: number, budget = 20000): boolean {
  const seen = new Set<string>();
  const rec = (s: YarnState): boolean => {
    if (solved(s)) return true;
    if (seen.size > budget) return false;
    const key = JSON.stringify([s.cols, [...s.tray].sort(), s.spools, s.queue.length]);
    if (seen.has(key)) return false;
    seen.add(key);
    const tops = s.cols.map((c) => c[c.length - 1]);
    const matching = tops.flatMap((t, c) => (t !== undefined && s.spools.some((sp) => sp.color === t && sp.filled < PER_SPOOL) ? [c] : []));
    const options = matching.length ? matching : tops.flatMap((t, c) => (t !== undefined ? [c] : []));
    for (const c of options) {
      const next = clone(s);
      if (take(next, c, traySize) && rec(next)) return true;
    }
    return false;
  };
  return rec(clone(start));
}

export function generate(rng: Rng, colors: number, spoolsPerColor: number, columns: number, visible: number, traySize: number): YarnState {
  let last: YarnState | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const queue = rng.shuffle(Array.from({ length: colors * spoolsPerColor }, (_, k) => k % colors));
    const pieces = rng.shuffle(queue.flatMap((c) => Array(PER_SPOOL).fill(c) as number[]));
    const cols: number[][] = Array.from({ length: columns }, () => []);
    pieces.forEach((p) => cols[rng.int(0, columns - 1)].push(p));
    const s: YarnState = { cols, tray: [], spools: [], queue };
    for (let k = 0; k < visible; k++) s.spools.push(s.queue.length ? { color: s.queue.shift()!, filled: 0 } : { color: -1, filled: 0 });
    last = s;
    if (solvable(s, traySize)) return s;
  }
  return last!;
}

const game: GameDef = {
  id: 'yarn',
  icon: '🧶',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Yarn Sort', desc: 'Wind the threads onto spools of the same color', help: 'Tap a pile to take its top thread. It goes to a spool of the same color; if there is none, it waits on the tray.\nEach spool takes three threads and then leaves, and the next one comes in. Threads on the tray jump onto matching spools by themselves.\nIf the tray fills up and nothing fits, you lose. On hard levels the lower threads are hidden.', status: 'Spools left: {n}', stuck: 'The tray is full' },
    es: { name: 'Ovillos', desc: 'Enrolla los hilos en carretes del mismo color', help: 'Toca un montón para tomar el hilo de arriba. Va a un carrete de su color; si no hay ninguno, espera en la bandeja.\nCada carrete lleva tres hilos y luego se va, y entra el siguiente. Los hilos de la bandeja saltan solos a los carretes de su color.\nSi la bandeja se llena y nada encaja, pierdes. En los niveles difíciles los hilos de abajo están ocultos.', status: 'Carretes: {n}', stuck: 'La bandeja está llena' },
    fr: { name: 'Pelotes', desc: 'Enroulez les fils sur les bobines de même couleur', help: 'Touchez un tas pour prendre le fil du dessus. Il va sur une bobine de sa couleur ; s’il n’y en a pas, il attend sur le plateau.\nChaque bobine prend trois fils puis s’en va, et la suivante arrive. Les fils du plateau sautent tout seuls sur les bobines de leur couleur.\nSi le plateau est plein et que rien ne va, vous perdez. Aux niveaux difficiles, les fils du dessous sont cachés.', status: 'Bobines : {n}', stuck: 'Le plateau est plein' },
    pt: { name: 'Novelos', desc: 'Enrole os fios nos carretéis da mesma cor', help: 'Toque em uma pilha para pegar o fio de cima. Ele vai para um carretel da mesma cor; se não houver, espera na bandeja.\nCada carretel leva três fios e depois sai, e entra o próximo. Os fios da bandeja pulam sozinhos para os carretéis da sua cor.\nSe a bandeja encher e nada couber, você perde. Nos níveis difíceis os fios de baixo ficam escondidos.', status: 'Carretéis: {n}', stuck: 'A bandeja está cheia' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const colors = ctx.scale(3, 8);
    const perColor = d < 0.45 ? 1 : 2;
    const columns = ctx.scale(4, 7);
    const visible = d < 0.3 ? 2 : 3;
    const traySize = d < 0.35 ? 6 : d < 0.85 ? 5 : 4;
    const hide = d >= 0.65;
    let s = generate(ctx.rng, colors, perColor, columns, visible, traySize);
    const saved = ctx.saved<YarnState>();
    if (saved?.cols.length === columns) s = saved;
    const total = colors * perColor;
    let over = false;
    ctx.autosave(() => s);
    const palette = COLORS.slice(0, 9).concat(['#ff9f43']).slice(0, Math.max(colors, 1));

    const spoolsEl = h('div', { class: 'yn-spools' });
    const trayEl = h('div', { class: 'yn-tray' });
    const field = h('div', { class: 'yn-field' });
    ctx.root.append(h('div', { class: 'stack yn-stack' }, spoolsEl, trayEl, field));

    const ball = (color: number, hidden = false) => {
      const b = h('div', { class: 'yn-ball' + (hidden ? ' hidden' : '') });
      if (!hidden) b.style.setProperty('--y', palette[color]);
      return b;
    };

    function render() {
      spoolsEl.replaceChildren(...s.spools.map((sp) => h('div', { class: 'yn-spool' + (sp.color < 0 ? ' empty' : '') },
        Array.from({ length: PER_SPOOL }, (_, k) => {
          const seg = h('div', { class: 'yn-seg' + (k < sp.filled ? ' full' : '') });
          if (sp.color >= 0) seg.style.setProperty('--y', palette[sp.color]);
          return seg;
        }))),
      h('div', { class: 'yn-queue' }, s.queue.length ? `+${s.queue.length}` : ''));
      trayEl.replaceChildren(...Array.from({ length: traySize }, (_, k) => h('div', { class: 'yn-slot' }, k < s.tray.length ? ball(s.tray[k]) : null)));
      field.replaceChildren(...s.cols.map((col, c) => h('button', { class: 'yn-col', onclick: () => tap(c) },
        col.map((color, k) => ball(color, hide && k < col.length - 2)))));
      const left = s.queue.length + s.spools.filter((sp) => sp.color >= 0).length;
      ctx.setInfo(ctx.t('status', { n: `${left}/${total}` }));
    }

    function tap(c: number) {
      if (over || !s.cols[c].length) return;
      const before = s.spools.map((sp) => sp.color).join();
      if (!take(s, c, traySize)) {
        ctx.sfx('bad');
        ctx.vibrate();
        trayEl.classList.add('flash-bad');
        ctx.timeout(350, () => trayEl.classList.remove('flash-bad'));
        return;
      }
      ctx.sfx(s.spools.map((sp) => sp.color).join() !== before ? 'good' : 'pop');
      render();
      if (solved(s)) { over = true; ctx.win(); return; }
      const fits = s.cols.some((col) => col.length && s.spools.some((sp) => sp.color === col[col.length - 1] && sp.filled < PER_SPOOL));
      if (s.tray.length >= traySize && !fits) { over = true; ctx.timeout(400, () => ctx.gameOver({ text: ctx.t('stuck') })); }
    }
    render();
  },
};

export default game;

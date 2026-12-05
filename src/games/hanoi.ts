import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS } from './shared';

const PEGS = 3;

const game: GameDef = {
  id: 'hanoi',
  icon: '🗼',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Tower of Hanoi', desc: 'Move the tower one disk at a time', help: 'Move the whole tower to the peg with the flag.\nTap a peg to lift its top disk and tap another peg to put it down. You can only move one disk at a time, and a disk can never go on top of a smaller one.\nEach level adds disks: the fewest moves possible is shown as the best.', status: 'Moves: {m} · Best: {b}' },
    es: { name: 'Torres de Hanói', desc: 'Mueve la torre disco a disco', help: 'Lleva toda la torre a la varilla de la bandera.\nToca una varilla para levantar su disco de arriba y toca otra para soltarlo. Solo puedes mover un disco a la vez, y nunca puede ir sobre uno más pequeño.\nLos niveles añaden discos: el mínimo de movimientos posible aparece como mejor marca.', status: 'Movimientos: {m} · Mínimo: {b}' },
    fr: { name: 'Tours de Hanoï', desc: 'Déplacez la tour un disque à la fois', help: 'Déplacez toute la tour sur la tige au drapeau.\nTouchez une tige pour soulever son disque du haut, puis une autre pour le poser. On ne déplace qu’un disque à la fois, et jamais sur un disque plus petit.\nLes niveaux ajoutent des disques : le nombre minimal de coups est indiqué.', status: 'Coups : {m} · Minimum : {b}' },
    pt: { name: 'Torre de Hanói', desc: 'Mova a torre um disco de cada vez', help: 'Leve a torre inteira para o pino da bandeira.\nToque em um pino para levantar o disco de cima e toque em outro para soltá-lo. Só se move um disco por vez, e ele nunca pode ficar sobre um menor.\nOs níveis acrescentam discos: o mínimo de jogadas possível aparece como melhor marca.', status: 'Jogadas: {m} · Mínimo: {b}' },
  },
  start(ctx) {
    const n = ctx.scale(3, 8);
    const best = 2 ** n - 1;
    const goal = PEGS - 1;
    let pegs: number[][] = [Array.from({ length: n }, (_, k) => n - k), [], []];
    let moves = 0;
    let held = -1;
    const saved = ctx.saved<{ pegs: number[][]; moves: number }>();
    if (saved?.pegs.length === PEGS && saved.pegs.flat().length === n) ({ pegs, moves } = saved);
    ctx.autosave(() => (moves ? { pegs, moves } : undefined));
    const colors = ctx.rng.shuffle(COLORS.slice(0, 9));
    const history: number[][][] = [];

    const W = Math.min((ctx.root.clientWidth || 360) - 10, 560);
    const pegW = W / PEGS;
    const diskH = Math.min(34, Math.max(18, ((ctx.root.clientHeight || 560) * 0.5) / (n + 2)));
    const board = h('div', { class: 'hn-board' });
    board.style.cssText = `width:${W}px;height:${diskH * (n + 3)}px`;
    const pegEls = pegs.map((_, p) => {
      const el = h('button', { class: 'hn-peg', onclick: () => tap(p) }, h('div', { class: 'hn-rod' }), p === goal ? h('div', { class: 'hn-flag' }, '🏁') : null);
      el.style.cssText = `left:${p * pegW}px;width:${pegW}px`;
      board.append(el);
      return el;
    });
    const diskEls = Array.from({ length: n }, (_, k) => {
      const size = k + 1;
      const el = h('div', { class: 'hn-disk' });
      el.style.cssText = `width:${(pegW - 16) * (0.3 + (0.7 * size) / n)}px;height:${diskH - 4}px;background:${colors[k % colors.length]}`;
      board.append(el);
      return el;
    });
    ctx.root.append(board);

    function render() {
      const H = diskH * (n + 3);
      pegs.forEach((stack, p) => stack.forEach((size, k) => {
        const el = diskEls[size - 1];
        const w = parseFloat(el.style.width);
        const lifted = held === p && k === stack.length - 1;
        const y = lifted ? diskH * 0.2 : H - diskH * (k + 1) - 6;
        el.style.transform = `translate(${p * pegW + (pegW - w) / 2}px,${y}px)`;
        el.classList.toggle('lifted', lifted);
      }));
      pegEls.forEach((el, p) => el.classList.toggle('sel', p === held));
      ctx.setInfo(ctx.t('status', { m: moves, b: best }));
    }

    function tap(p: number) {
      if (held < 0) {
        if (!pegs[p].length) return;
        held = p;
        ctx.sfx('tap');
      } else if (held === p) {
        held = -1;
      } else {
        const disk = pegs[held][pegs[held].length - 1];
        const top = pegs[p][pegs[p].length - 1];
        if (top !== undefined && top < disk) { ctx.sfx('bad'); ctx.vibrate(); held = -1; render(); return; }
        history.push(pegs.map((s) => s.slice()));
        pegs[p].push(pegs[held].pop()!);
        held = -1;
        moves++;
        ctx.sfx('move');
      }
      render();
      if (pegs[goal].length === n) ctx.win({ text: ctx.t('status', { m: moves, b: best }) });
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const last = history.pop();
      if (!last) return;
      pegs = last;
      held = -1;
      moves++;
      render();
    });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      const k = ['1', '2', '3'].indexOf(e.key);
      if (k >= 0) tap(k);
    });
    render();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { DIRS4, makeBoard } from './shared';

const game: GameDef = {
  id: 'target-sum',
  icon: '➕',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Target Sum', desc: 'Select connected numbers that add up to the target', help: 'Tap numbers to select a group of touching squares. When the group adds up exactly to the target, it disappears.\nClear the whole board to win. Careful: choosing the wrong groups can leave numbers that no longer fit, so plan ahead.', target: 'Target', sum: 'Sum: {n}' },
    es: { name: 'Suma objetivo', desc: 'Elige números conectados que sumen el objetivo', help: 'Toca números para seleccionar un grupo de casillas que se toquen. Cuando el grupo suma exactamente el objetivo, desaparece.\nVacía el tablero para ganar. Cuidado: elegir grupos equivocados puede dejar números que ya no encajan, así que planifica.', target: 'Objetivo', sum: 'Suma: {n}' },
    fr: { name: 'Somme cible', desc: 'Sélectionnez des nombres voisins qui font la cible', help: 'Touchez des nombres pour sélectionner un groupe de cases qui se touchent. Quand le groupe fait exactement la cible, il disparaît.\nVidez toute la grille pour gagner. Attention : de mauvais groupes peuvent laisser des nombres impossibles à placer, alors réfléchissez.', target: 'Cible', sum: 'Somme : {n}' },
    pt: { name: 'Soma alvo', desc: 'Escolha números vizinhos que somem o alvo', help: 'Toque em números para selecionar um grupo de casas que se tocam. Quando o grupo soma exatamente o alvo, ele desaparece.\nEsvazie o tabuleiro para vencer. Cuidado: grupos errados podem deixar números que não encaixam mais, então planeje.', target: 'Alvo', sum: 'Soma: {n}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    const n = ctx.scale(4, 7);
    // Max 18 so that even a 2-cell group (9 + 9) can reach it.
    const target = rng.int(10, ctx.scale(12, 18));
    // Partition the board into connected groups of 2-4 cells.
    const group = new Array(n * n).fill(-1);
    const groups: number[][] = [];
    const nb = (c: number) => DIRS4.map(([dx, dy]) => {
      const x = (c % n) + dx, y = Math.floor(c / n) + dy;
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    }).filter((x) => x >= 0);
    for (const start of rng.shuffle([...Array(n * n).keys()])) {
      if (group[start] >= 0) continue;
      const size = rng.int(2, 4);
      const g = [start];
      group[start] = groups.length;
      while (g.length < size) {
        const opts = g.flatMap(nb).filter((c) => group[c] < 0);
        if (!opts.length) break;
        const c = rng.pick(opts);
        group[c] = groups.length;
        g.push(c);
      }
      if (g.length === 1) {
        const host = nb(start).map((c) => group[c]).find((k) => k >= 0 && k !== groups.length)!;
        group[start] = host;
        groups[host].push(start);
      } else groups.push(g);
    }
    // Split the target among each group's cells (each 1..9).
    const value = new Array(n * n).fill(0);
    for (const g of groups) {
      const parts = g.map(() => 1);
      let rest = target - g.length;
      while (rest > 0) {
        const i = rng.int(0, g.length - 1);
        if (parts[i] < 9) { parts[i]++; rest--; }
      }
      g.forEach((c, i) => (value[c] = parts[i]));
    }
    const goal = target;

    const removed = new Array(n * n).fill(false);
    const saved = ctx.saved<boolean[]>();
    if (saved?.length === removed.length) saved.forEach((v, i) => (removed[i] = v));
    ctx.autosave(() => (removed.some(Boolean) ? removed : undefined));
    let selected: number[] = [];
    const sumEl = h('div', { class: 'pill' });
    const { board, cs } = makeBoard(ctx.root, n, n, { gap: 6, reserveH: 120, max: 70 });
    const cells = value.map((v, i) => {
      const c = h('button', { class: 'cell ts-cell', onclick: () => tap(i) }, v);
      c.style.fontSize = cs * 0.45 + 'px';
      board.append(c);
      return c;
    });
    ctx.root.append(h('div', { class: 'stack' }, h('div', { class: 'big-text' }, `🎯 ${goal}`), sumEl, board));

    const sum = () => selected.reduce((s, c) => s + value[c], 0);

    function tap(i: number) {
      if (removed[i]) return;
      const at = selected.indexOf(i);
      if (at >= 0) {
        selected.splice(at, 1);
        // Keep the selection connected: drop cells no longer touching the rest.
        const keep = new Set<number>();
        if (selected.length) {
          const stack = [selected[0]];
          keep.add(selected[0]);
          while (stack.length) for (const x of nb(stack.pop()!)) if (selected.includes(x) && !keep.has(x)) { keep.add(x); stack.push(x); }
        }
        selected = selected.filter((x) => keep.has(x));
      } else {
        if (selected.length && !nb(i).some((x) => selected.includes(x))) selected = [];
        selected.push(i);
      }
      ctx.sfx('tap');
      const s = sum();
      if (s === goal) {
        selected.forEach((c) => (removed[c] = true));
        selected = [];
        ctx.sfx('good');
      } else if (s > goal) {
        ctx.sfx('bad');
        ctx.vibrate();
        board.classList.add('flash-bad');
        setTimeout(() => board.classList.remove('flash-bad'), 350);
        selected = [];
      }
      render();
      if (removed.every(Boolean)) ctx.win();
    }

    function render() {
      cells.forEach((c, i) => {
        c.classList.toggle('gone', removed[i]);
        c.classList.toggle('sel', selected.includes(i));
      });
      sumEl.textContent = ctx.t('sum', { n: sum() });
    }
    render();
  },
};

export default game;

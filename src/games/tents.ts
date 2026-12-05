import { h } from '../core/dom';
import type { GameDef } from '../core/types';
import { DIRS4, makeBoard } from './shared';

const EMPTY = 0, GRASS = 1, TENT = 2;

/** Whether every tent can be paired with its own tree next to it (bipartite matching). */
export function tentsMatch(tents: number[], trees: number[], adjacent: (a: number, b: number) => boolean): boolean {
  if (tents.length !== trees.length) return false;
  const owner = new Map<number, number>();
  const tryTent = (t: number, seen: Set<number>): boolean => {
    for (const tr of trees) {
      if (!adjacent(t, tr) || seen.has(tr)) continue;
      seen.add(tr);
      const o = owner.get(tr);
      if (o === undefined || tryTent(o, seen)) { owner.set(tr, t); return true; }
    }
    return false;
  };
  return tents.every((t) => tryTent(t, new Set()));
}

const game: GameDef = {
  id: 'tents',
  icon: '⛺',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Tents & Trees', desc: 'Pitch one tent next to every tree', help: 'Put a tent next to each tree (above, below, left or right), one tent per tree.\nTents never touch each other, not even diagonally. The numbers say how many tents go in each row and column.\nTap a square to put a tent, tap again to mark it as grass, and again to clear it.', status: 'Tents: {a}/{b}' },
    es: { name: 'Tiendas y árboles', desc: 'Planta una tienda junto a cada árbol', help: 'Pon una tienda junto a cada árbol (arriba, abajo, a la izquierda o a la derecha), una tienda por árbol.\nLas tiendas nunca se tocan, ni siquiera en diagonal. Los números indican cuántas tiendas hay en cada fila y columna.\nToca una casilla para poner una tienda, otra vez para marcarla como césped y otra más para vaciarla.', status: 'Tiendas: {a}/{b}' },
    fr: { name: 'Tentes et arbres', desc: 'Plantez une tente à côté de chaque arbre', help: 'Placez une tente à côté de chaque arbre (au-dessus, en dessous, à gauche ou à droite), une tente par arbre.\nLes tentes ne se touchent jamais, même en diagonale. Les nombres indiquent combien de tentes il y a dans chaque ligne et colonne.\nTouchez une case pour poser une tente, encore pour la marquer comme herbe, et encore pour la vider.', status: 'Tentes : {a}/{b}' },
    pt: { name: 'Barracas e árvores', desc: 'Monte uma barraca ao lado de cada árvore', help: 'Coloque uma barraca ao lado de cada árvore (acima, abaixo, à esquerda ou à direita), uma barraca por árvore.\nAs barracas nunca se tocam, nem na diagonal. Os números dizem quantas barracas há em cada linha e coluna.\nToque em uma casa para colocar uma barraca, de novo para marcá-la como grama e mais uma vez para esvaziá-la.', status: 'Barracas: {a}/{b}' },
  },
  start(ctx) {
    const rng = ctx.rng;
    const n = ctx.scale(5, 11);
    const tree = new Array(n * n).fill(false);
    const tent = new Array(n * n).fill(false);
    const nb4 = (c: number) => DIRS4.map(([dx, dy]) => {
      const x = (c % n) + dx, y = Math.floor(c / n) + dy;
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
    }).filter((x) => x >= 0);
    const touching = (a: number, b: number) => a !== b && Math.abs((a % n) - (b % n)) <= 1 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1;
    const want = Math.round(n * n * 0.18);
    let count = 0;
    for (const c of rng.shuffle([...Array(n * n).keys()])) {
      if (count >= want) break;
      if (tree[c] || tent[c]) continue;
      if ([...Array(n * n).keys()].some((o) => tent[o] && touching(o, c))) continue;
      const spots = nb4(c).filter((o) => !tree[o] && !tent[o]);
      if (!spots.length) continue;
      tent[c] = true;
      tree[rng.pick(spots)] = true;
      count++;
    }
    const tentList = tent.flatMap((t, i) => (t ? [i] : []));
    const rowCount = Array.from({ length: n }, (_, y) => tentList.filter((t) => Math.floor(t / n) === y).length);
    const colCount = Array.from({ length: n }, (_, x) => tentList.filter((t) => t % n === x).length);
    const trees = tree.flatMap((t, i) => (t ? [i] : []));

    const state = new Array(n * n).fill(EMPTY);
    const saved = ctx.saved<number[]>();
    if (saved?.length === state.length) saved.forEach((v, i) => { if (!tree[i]) state[i] = v; });
    ctx.autosave(() => (state.some(Boolean) ? state : undefined));

    const W = n + 1;
    const { board, cs } = makeBoard(ctx.root, W, W, { gap: 2, max: 54 });
    const cells: HTMLElement[] = [];
    const rowEls: HTMLElement[] = [], colEls: HTMLElement[] = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (y === 0 && x === 0) { board.append(h('div')); continue; }
      if (y === 0) { const el = h('div', { class: 'tn-count' }, colCount[x - 1]); el.style.fontSize = cs * 0.45 + 'px'; colEls.push(el); board.append(el); continue; }
      if (x === 0) { const el = h('div', { class: 'tn-count' }, rowCount[y - 1]); el.style.fontSize = cs * 0.45 + 'px'; rowEls.push(el); board.append(el); continue; }
      const i = (y - 1) * n + x - 1;
      const c = h('button', { class: 'cell tn-cell' + (tree[i] ? ' tree' : ''), onclick: () => tap(i) }, tree[i] ? '🌳' : '');
      c.style.fontSize = cs * 0.6 + 'px';
      cells.push(c);
      board.append(c);
    }
    ctx.root.append(board);

    function tap(i: number) {
      if (tree[i]) return;
      state[i] = state[i] === EMPTY ? TENT : state[i] === TENT ? GRASS : EMPTY;
      ctx.sfx('tap');
      render();
      check();
    }
    function check() {
      const tents = state.flatMap((s, k) => (s === TENT ? [k] : []));
      const okLines = rowCount.every((v, y) => tents.filter((t) => Math.floor(t / n) === y).length === v) &&
        colCount.every((v, x) => tents.filter((t) => t % n === x).length === v);
      if (okLines && !tents.some((a) => tents.some((b) => touching(a, b))) && tentsMatch(tents, trees, (a, b) => nb4(a).includes(b))) ctx.win();
    }

    function render() {
      const tents = state.flatMap((s, k) => (s === TENT ? [k] : []));
      cells.forEach((c, i) => {
        if (tree[i]) return;
        c.textContent = state[i] === TENT ? '⛺' : '';
        c.classList.toggle('grass', state[i] === GRASS);
        c.classList.toggle('bad', state[i] === TENT && (tents.some((o) => touching(o, i)) || !nb4(i).some((o) => tree[o])));
      });
      const mark = (el: HTMLElement, have: number, want: number) => {
        el.classList.toggle('ok', have === want);
        el.classList.toggle('bad', have > want);
      };
      rowEls.forEach((el, y) => mark(el, tents.filter((t) => Math.floor(t / n) === y).length, rowCount[y]));
      colEls.forEach((el, x) => mark(el, tents.filter((t) => t % n === x).length, colCount[x]));
      ctx.setInfo(ctx.t('status', { a: tents.length, b: trees.length }));
    }
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Remove a wrong tent, otherwise place one that belongs.
      const wrong = state.findIndex((s, i) => s === TENT && !tent[i]);
      const i = wrong >= 0 ? wrong : tent.findIndex((t, k) => t && state[k] !== TENT);
      if (i < 0) return;
      state[i] = wrong >= 0 ? GRASS : TENT;
      ctx.sfx('pop');
      render();
      check();
    });
    render();
  },
};

export default game;

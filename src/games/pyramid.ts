import type { GameDef } from '../core/types';
import { cardId, deck, Table, type Card, type Pile } from './cards';

// Piles: 0–27 the pyramid (row by row), 28 the stock, 29 the waste.
const STOCK = 28, WASTE = 29;
const ROWS = 7;
const RECYCLES = 2;
const rowOf = (i: number) => Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
/** The two cards that cover pyramid card `i` (in the row below), or none for the bottom row. */
const covers = (i: number): number[] => {
  const r = rowOf(i);
  if (r === ROWS - 1) return [];
  const k = i - (r * (r + 1)) / 2;
  const below = ((r + 1) * (r + 2)) / 2 + k;
  return [below, below + 1];
};

const game: GameDef = {
  id: 'pyramid',
  icon: '🔺',
  category: 'cards',
  mode: 'score',
  strings: {
    en: { name: 'Pyramid', desc: 'Remove pairs of cards that add up to 13', help: 'Remove pairs of uncovered cards that add up to 13: J is 11, Q is 12, and a King (13) goes away on its own. A card is uncovered when no card lies on top of it.\nTap the stock to turn up a card; the top card of the waste pile can also be paired. You can go through the stock three times.\nClear the whole pyramid to win.', status: 'Removed: {n} · Passes left: {p}' },
    es: { name: 'Pirámide', desc: 'Quita parejas de cartas que sumen 13', help: 'Quita parejas de cartas descubiertas que sumen 13: la J vale 11, la Q 12 y el Rey (13) se va solo. Una carta está descubierta si ninguna carta la tapa.\nToca el mazo para destapar una carta; la carta de arriba del descarte también se puede emparejar. Puedes recorrer el mazo tres veces.\nVacía toda la pirámide para ganar.', status: 'Quitadas: {n} · Vueltas: {p}' },
    fr: { name: 'Pyramide', desc: 'Retirez les paires de cartes qui font 13', help: 'Retirez les paires de cartes découvertes dont la somme fait 13 : le Valet vaut 11, la Dame 12 et le Roi (13) part tout seul. Une carte est découverte quand aucune carte ne la recouvre.\nTouchez la pioche pour retourner une carte ; la carte du dessus de la défausse peut aussi former une paire. Vous pouvez parcourir la pioche trois fois.\nVidez toute la pyramide pour gagner.', status: 'Retirées : {n} · Tours restants : {p}' },
    pt: { name: 'Pirâmide', desc: 'Tire pares de cartas que somem 13', help: 'Tire pares de cartas descobertas que somem 13: o Valete vale 11, a Dama 12 e o Rei (13) sai sozinho. Uma carta está descoberta quando nenhuma carta está em cima dela.\nToque no monte para virar uma carta; a carta de cima do descarte também pode formar par. Você pode passar pelo monte três vezes.\nEsvazie a pirâmide inteira para vencer.', status: 'Retiradas: {n} · Voltas: {p}' },
  },
  start(ctx) {
    const cards = deck(ctx.rng);
    cards.forEach((c) => (c.up = true));
    const piles: Card[][] = Array.from({ length: 30 }, () => []);
    for (let i = 0; i < 28; i++) piles[i].push(cards.pop()!);
    piles[STOCK] = cards.map((c) => ({ ...c, up: false }));
    let recycles = RECYCLES;
    let removed = 0;
    let sel = -1; // pile of the selected card
    let over = false;
    const byId = new Map([...piles.flat()].map((c) => [cardId(c), c]));

    const saved = ctx.saved<{ piles: number[][]; recycles: number; removed: number }>();
    if (saved?.piles.length === piles.length) {
      saved.piles.forEach((ids, p) => { piles[p] = ids.map((id) => ({ ...byId.get(id)!, up: p !== STOCK })); });
      recycles = saved.recycles;
      removed = saved.removed;
    }
    ctx.autosave(() => (removed || piles[WASTE].length ? { piles: piles.map((p) => p.map(cardId)), recycles, removed } : undefined));

    const free = (p: number) => (p === WASTE ? piles[WASTE].length > 0 : p < 28 && piles[p].length > 0 && covers(p).every((c) => !piles[c].length));
    const value = (p: number) => piles[p][piles[p].length - 1].rank;
    const available = () => [...Array(28).keys(), WASTE].filter(free);

    function remove(...ps: number[]) {
      ps.forEach((p) => piles[p].pop());
      removed += ps.length;
      sel = -1;
      ctx.sfx('good');
      render();
      if (piles.slice(0, 28).every((p) => !p.length)) {
        over = true;
        ctx.gameOver({ score: removed, won: true });
      } else checkStuck();
    }

    function checkStuck() {
      if (piles[STOCK].length || recycles > 0) return;
      const vals = available().map(value);
      const canPlay = vals.includes(13) || vals.some((v, k) => vals.some((w, j) => j !== k && v + w === 13));
      if (!canPlay) { over = true; ctx.timeout(500, () => ctx.gameOver({ score: removed })); }
    }

    function draw() {
      sel = -1;
      if (piles[STOCK].length) {
        const c = piles[STOCK].pop()!;
        c.up = true;
        piles[WASTE].push(c);
        ctx.sfx('move');
      } else if (recycles > 0 && piles[WASTE].length) {
        recycles--;
        piles[STOCK] = piles[WASTE].reverse().map((c) => ({ ...c, up: false }));
        piles[WASTE] = [];
        ctx.sfx('move');
      } else return;
      render();
      checkStuck();
    }

    function tap(p: number) {
      if (over) return;
      if (p === STOCK) return draw();
      if (!free(p)) { if (p < 28 && piles[p].length) ctx.sfx('bad'); return; }
      if (value(p) === 13) return remove(p);
      if (sel < 0 || sel === p) { sel = sel === p ? -1 : p; ctx.sfx('tap'); render(); return; }
      if (value(sel) + value(p) === 13) return remove(sel, p);
      sel = p;
      ctx.sfx('tap');
      render();
    }

    const table = new Table(ctx, 7, {
      canDrag: () => false,
      drop: () => false,
      tap: (p) => tap(p),
    });

    function render() {
      const g = table.gap, step = table.ch * 0.42;
      const layout: Pile[] = piles.slice(0, 28).map((cs, i) => {
        const r = rowOf(i), k = i - (r * (r + 1)) / 2;
        return { cards: cs, x: table.col(k) + ((ROWS - 1 - r) * (table.cw + g)) / 2, y: g + r * step, fan: false };
      });
      const yBottom = g * 3 + (ROWS - 1) * step + table.ch;
      layout.push({ cards: piles[STOCK], x: table.col(2), y: yBottom, fan: false, label: recycles > 0 ? '↻' : '' });
      layout.push({ cards: piles[WASTE], x: table.col(4), y: yBottom, fan: false });
      table.render(layout);
      // Empty pyramid places stay invisible; mark the selected card.
      table.el.querySelectorAll<HTMLElement>('.slot').forEach((s, i) => (s.style.visibility = i < 28 ? 'hidden' : ''));
      table.el.querySelectorAll('.pcard.sel').forEach((e) => e.classList.remove('sel'));
      if (sel >= 0) table.el.querySelector(`.pcard[data-pile="${sel}"][data-index="${piles[sel].length - 1}"]`)?.classList.add('sel');
      ctx.setInfo(ctx.t('status', { n: removed, p: recycles }));
    }

    ctx.timeout(0, render);
  },
};

export default game;

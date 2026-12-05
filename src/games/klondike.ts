import type { GameDef } from '../core/types';
import { deck, isRed, Table, type Card, type Pile } from './cards';

// Pile indices.
const STOCK = 0, WASTE = 1, FOUND = 2, TAB = 6;

const game: GameDef = {
  id: 'klondike',
  icon: '🂡',
  category: 'cards',
  mode: 'score',
  lowerIsBetter: true,
  strings: {
    en: { name: 'Solitaire', desc: 'Classic Klondike solitaire', help: 'Build the four foundations up by suit, from Ace to King.\nOn the table, stack cards in descending order with alternating colors; only a King can go on an empty column. Tap the deck to draw a card.\nTap a card to move it automatically, or drag it. Your record is the fewest moves to win.', status: 'Moves: {m} · Foundations: {f}/52' },
    es: { name: 'Solitario', desc: 'El clásico solitario Klondike', help: 'Construye las cuatro bases por palo, del As al Rey.\nEn la mesa, apila cartas en orden descendente alternando colores; solo un Rey puede ir en una columna vacía. Toca el mazo para robar una carta.\nToca una carta para moverla automáticamente, o arrástrala. Tu récord es ganar con el menor número de movimientos.', status: 'Movimientos: {m} · Bases: {f}/52' },
    fr: { name: 'Solitaire', desc: 'Le solitaire Klondike classique', help: "Montez les quatre fondations par couleur, de l'As au Roi.\nSur le tableau, empilez les cartes en ordre décroissant en alternant rouge et noir ; seul un Roi peut aller sur une colonne vide. Touchez la pioche pour tirer une carte.\nTouchez une carte pour la déplacer automatiquement, ou faites-la glisser. Votre record est le moins de coups pour gagner.", status: 'Coups : {m} · Fondations : {f}/52' },
    pt: { name: 'Paciência', desc: 'A clássica paciência Klondike', help: 'Monte as quatro fundações por naipe, do Ás ao Rei.\nNa mesa, empilhe cartas em ordem decrescente alternando cores; só um Rei pode ir para uma coluna vazia. Toque no monte para comprar uma carta.\nToque em uma carta para movê-la automaticamente, ou arraste-a. Seu recorde é vencer com o menor número de jogadas.', status: 'Jogadas: {m} · Fundações: {f}/52' },
  },
  start(ctx) {
    const cards = deck(ctx.rng);
    const piles: Card[][] = Array.from({ length: 13 }, () => []);
    for (let c = 0; c < 7; c++) {
      for (let k = 0; k <= c; k++) piles[TAB + c].push(cards.pop()!);
      piles[TAB + c][c].up = true;
    }
    piles[STOCK] = cards;
    let moves = 0;
    let autoRunning = false;
    const history: { piles: Card[][]; moves: number }[] = [];

    const snapshot = () => history.push({ piles: piles.map((p) => p.map((c) => ({ ...c }))), moves });
    const top = (p: number) => piles[p][piles[p].length - 1];
    const isFound = (p: number) => p >= FOUND && p < TAB;
    const isTab = (p: number) => p >= TAB;

    const fitsFoundation = (c: Card, p: number) => {
      const t = top(p);
      return t ? t.suit === c.suit && t.rank === c.rank - 1 : c.rank === 1;
    };
    const fitsTableau = (c: Card, p: number) => {
      const t = top(p);
      return t ? t.up && isRed(t) !== isRed(c) && t.rank === c.rank + 1 : c.rank === 13;
    };

    const table = new Table(ctx, 7, {
      canDrag: (p, i) => (p === WASTE || isFound(p)) ? i === piles[p].length - 1 : isTab(p) && piles[p][i].up,
      drop: (from, i, to) => move(from, i, to),
      tap: (p, i) => {
        if (p === STOCK) return draw();
        if (i < 0) return;
        if (!(p === WASTE || isFound(p) ? i === piles[p].length - 1 : isTab(p) && piles[p][i].up)) return;
        const card = piles[p][i];
        const single = i === piles[p].length - 1;
        const targets = [
          ...(single && !isFound(p) ? [2, 3, 4, 5] : []),
          ...[6, 7, 8, 9, 10, 11, 12].filter((t) => piles[t].length),
          ...[6, 7, 8, 9, 10, 11, 12].filter((t) => !piles[t].length && !(isTab(p) && i === 0)),
        ];
        for (const t of targets) if (t !== p && (isFound(t) ? fitsFoundation(card, t) : fitsTableau(card, t)) && move(p, i, t)) return;
        ctx.sfx('bad');
      },
    });

    function draw() {
      snapshot();
      if (piles[STOCK].length) {
        const c = piles[STOCK].pop()!;
        c.up = true;
        piles[WASTE].push(c);
      } else {
        piles[STOCK] = piles[WASTE].reverse().map((c) => ({ ...c, up: false }));
        piles[WASTE] = [];
      }
      moves++;
      ctx.sfx('tap');
      render();
    }

    function move(from: number, i: number, to: number): boolean {
      const moving = piles[from].slice(i);
      const first = moving[0];
      if (isFound(to)) { if (moving.length !== 1 || !fitsFoundation(first, to)) return false; }
      else if (isTab(to)) { if (!fitsTableau(first, to)) return false; }
      else return false;
      snapshot();
      piles[from] = piles[from].slice(0, i);
      piles[to].push(...moving);
      const t = top(from);
      if (isTab(from) && t && !t.up) t.up = true;
      moves++;
      ctx.sfx(isFound(to) ? 'good' : 'move');
      render();
      checkEnd();
      return true;
    }

    function checkEnd() {
      const done = [2, 3, 4, 5].reduce((s, p) => s + piles[p].length, 0);
      if (done === 52) { ctx.gameOver({ score: moves, won: true }); return; }
      // Auto-finish once everything is face up and the deck is empty.
      if (!autoRunning && !piles[STOCK].length && !piles[WASTE].length && piles.slice(TAB).every((p) => p.every((c) => c.up))) {
        autoRunning = true;
        const step = () => {
          for (let p = TAB; p < TAB + 7; p++) {
            const c = top(p);
            if (!c) continue;
            const f = [2, 3, 4, 5].find((x) => fitsFoundation(c, x));
            if (f !== undefined) { move(p, piles[p].length - 1, f); ctx.timeout(110, step); return; }
          }
          autoRunning = false;
        };
        ctx.timeout(200, step);
      }
    }

    function render() {
      const g = table.gap, y2 = g * 2 + table.ch;
      const layout: Pile[] = [
        { cards: piles[STOCK], x: table.col(0), y: g, fan: false, label: '↻' },
        { cards: piles[WASTE], x: table.col(1), y: g, fan: false },
        ...[0, 1, 2, 3].map((k) => ({ cards: piles[FOUND + k], x: table.col(3 + k), y: g, fan: false, label: 'A' })),
        ...[0, 1, 2, 3, 4, 5, 6].map((k) => ({ cards: piles[TAB + k], x: table.col(k), y: y2, fan: true, label: 'K' })),
      ];
      table.render(layout);
      ctx.setInfo(ctx.t('status', { m: moves, f: [2, 3, 4, 5].reduce((s, p) => s + piles[p].length, 0) }));
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const last = history.pop();
      if (!last) return;
      last.piles.forEach((p, k) => (piles[k] = p));
      moves = last.moves;
      render();
    });
    const saved = ctx.saved<{ piles: Card[][]; moves: number }>();
    if (saved?.piles.length === piles.length) { saved.piles.forEach((p, k) => (piles[k] = p)); moves = saved.moves; }
    ctx.autosave(() => (moves ? { piles, moves } : undefined));
    ctx.timeout(0, render);
  },
};

export default game;

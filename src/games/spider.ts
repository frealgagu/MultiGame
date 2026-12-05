import type { GameDef } from '../core/types';
import { cardId, Table, type Card, type Pile } from './cards';

// Piles: 0–9 the columns, 10 the stock, 11–18 the completed suits.
const COLS = 10, STOCK = 10, DONE = 11;

/** Cards from `i` to the end of the pile form a run that can move: face up, same suit, descending. */
export function isRun(cards: Card[], i: number): boolean {
  for (let k = i; k < cards.length; k++) {
    if (!cards[k].up) return false;
    if (k > i && (cards[k].suit !== cards[k - 1].suit || cards[k].rank !== cards[k - 1].rank - 1)) return false;
  }
  return i < cards.length;
}

const game: GameDef = {
  id: 'spider',
  icon: '🕷️',
  category: 'cards',
  mode: 'levels',
  strings: {
    en: { name: 'Spider', desc: 'Build full suits from King to Ace', help: 'Build runs from King down to Ace of the same suit: each complete run leaves the table. Clear all eight to win.\nAny card can go on a card one rank higher, but only runs of the same suit move together. Any card or run can go to an empty column.\nTap the stock to deal one card on every column (no column may be empty). Easy levels use one suit; hard levels use two.', status: 'Moves: {m} · Suits: {s}/8' },
    es: { name: 'Spider', desc: 'Forma palos completos del Rey al As', help: 'Forma escaleras del Rey al As del mismo palo: cada escalera completa sale de la mesa. Retira las ocho para ganar.\nCualquier carta puede ir sobre otra un punto más alta, pero solo las escaleras del mismo palo se mueven juntas. Cualquier carta o escalera puede ir a una columna vacía.\nToca el mazo para repartir una carta en cada columna (ninguna puede estar vacía). Los niveles fáciles usan un palo; los difíciles, dos.', status: 'Movimientos: {m} · Palos: {s}/8' },
    fr: { name: 'Spider', desc: 'Formez des suites complètes du Roi à l’As', help: 'Formez des suites du Roi à l’As de la même couleur : chaque suite complète quitte la table. Retirez les huit pour gagner.\nN’importe quelle carte peut aller sur une carte d’un rang supérieur, mais seules les suites de la même couleur se déplacent ensemble. N’importe quelle carte ou suite peut aller sur une colonne vide.\nTouchez la pioche pour distribuer une carte sur chaque colonne (aucune ne doit être vide). Les niveaux faciles utilisent une couleur ; les difficiles, deux.', status: 'Coups : {m} · Suites : {s}/8' },
    pt: { name: 'Spider', desc: 'Forme naipes completos do Rei ao Ás', help: 'Forme sequências do Rei ao Ás do mesmo naipe: cada sequência completa sai da mesa. Retire as oito para vencer.\nQualquer carta pode ir sobre outra um ponto maior, mas só sequências do mesmo naipe se movem juntas. Qualquer carta ou sequência pode ir para uma coluna vazia.\nToque no monte para dar uma carta em cada coluna (nenhuma pode estar vazia). Os níveis fáceis usam um naipe; os difíceis, dois.', status: 'Jogadas: {m} · Naipes: {s}/8' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const suits = d < 0.5 ? [0] : [0, 1];
    // Two decks' worth of cards: 104, spread over the chosen suits.
    const all: Card[] = [];
    for (let k = 0; k < 8; k++) for (let r = 1; r <= 13; r++) all.push({ suit: suits[k % suits.length], rank: r, up: false, id: all.length });
    ctx.rng.shuffle(all);
    const byId = new Map(all.map((c) => [cardId(c), c]));
    let piles: Card[][] = Array.from({ length: DONE + 8 }, () => []);
    for (let k = 0; k < 54; k++) piles[k % COLS].push(all.pop()!);
    for (let c = 0; c < COLS; c++) piles[c][piles[c].length - 1].up = true;
    piles[STOCK] = all;
    let moves = 0;
    const strict = d >= 0.35;

    const saved = ctx.saved<{ piles: number[][]; moves: number }>();
    if (saved?.piles.length === piles.length) {
      piles = saved.piles.map((code) => code.map((x) => ({ ...byId.get(x >> 1)!, up: !!(x & 1) })));
      moves = saved.moves;
    }
    ctx.autosave(() => (moves ? { piles: piles.map((p) => p.map((c) => (cardId(c) << 1) | (c.up ? 1 : 0))), moves } : undefined));

    const history: { piles: Card[][]; moves: number }[] = [];
    const snapshot = () => history.push({ piles: piles.map((p) => p.map((c) => ({ ...c }))), moves });
    const top = (p: number) => piles[p][piles[p].length - 1];
    const done = () => piles.slice(DONE).filter((p) => p.length).length;

    function settle(col: number) {
      const p = piles[col];
      // A complete King-to-Ace run of one suit leaves the table.
      if (p.length >= 13 && isRun(p, p.length - 13) && p[p.length - 13].rank === 13) {
        const slot = piles.findIndex((q, k) => k >= DONE && !q.length);
        piles[slot] = p.splice(p.length - 13);
        ctx.sfx('win');
      }
      if (p.length && !top(col).up) top(col).up = true;
    }

    function legal(from: number, i: number, to: number) {
      if (from === to || to >= COLS || !isRun(piles[from], i)) return false;
      const t = top(to);
      return !t || t.rank === piles[from][i].rank + 1;
    }

    function move(from: number, i: number, to: number): boolean {
      if (!legal(from, i, to)) return false;
      snapshot();
      piles[to].push(...piles[from].splice(i));
      moves++;
      settle(from);
      settle(to);
      ctx.sfx('move');
      after();
      return true;
    }

    function deal() {
      if (!piles[STOCK].length) return;
      if (strict && piles.slice(0, COLS).some((p) => !p.length)) { ctx.sfx('bad'); ctx.vibrate(); return; }
      snapshot();
      for (let c = 0; c < COLS && piles[STOCK].length; c++) {
        const card = piles[STOCK].pop()!;
        card.up = true;
        piles[c].push(card);
      }
      for (let c = 0; c < COLS; c++) settle(c);
      moves++;
      ctx.sfx('pop');
      after();
    }

    function after() {
      render();
      if (done() === 8) ctx.win({ text: ctx.t('status', { m: moves, s: 8 }) });
    }

    const table = new Table(ctx, COLS, {
      canDrag: (p, i) => p < COLS && isRun(piles[p], i),
      drop: (from, i, to) => move(from, i, to),
      tap: (p, i) => {
        if (p === STOCK) return deal();
        if (p >= COLS || i < 0 || !isRun(piles[p], i)) return;
        const card = piles[p][i];
        const cols = [...Array(COLS).keys()].filter((c) => c !== p);
        const targets = [
          ...cols.filter((c) => top(c)?.rank === card.rank + 1 && top(c).suit === card.suit),
          ...cols.filter((c) => top(c)?.rank === card.rank + 1),
          ...(i > 0 ? cols.filter((c) => !piles[c].length) : []),
        ];
        for (const t of targets) if (move(p, i, t)) return;
        ctx.sfx('bad');
      },
    });

    function render() {
      const g = table.gap, y2 = g * 2 + table.ch;
      const layout: Pile[] = [
        ...[...Array(COLS).keys()].map((k) => ({ cards: piles[k], x: table.col(k), y: y2, fan: true })),
        { cards: piles[STOCK], x: table.col(COLS - 1), y: g, fan: false },
        ...[...Array(8).keys()].map((k) => ({ cards: piles[DONE + k], x: table.col(k), y: g, fan: false })),
      ];
      table.render(layout);
      ctx.setInfo(ctx.t('status', { m: moves, s: done() }));
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const last = history.pop();
      if (!last) return;
      piles = last.piles;
      moves = last.moves;
      render();
    });
    ctx.timeout(0, render);
  },
};

export default game;

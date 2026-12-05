import type { GameDef } from '../core/types';
import { cardId, deck, isRed, Table, type Card, type Pile } from './cards';

// Pile indices.
const CELL = 0, FOUND = 4, CASC = 8;

const game: GameDef = {
  id: 'freecell',
  icon: '🂮',
  category: 'cards',
  mode: 'levels',
  strings: {
    en: { name: 'FreeCell', desc: 'Solitaire where every card is visible', help: 'Move all cards to the four foundations, by suit from Ace to King.\nIn the columns, stack cards in descending order with alternating colors. The four free cells (top left) can each hold one card. Any card can go to an empty column.\nYou can move several cards at once if you have enough free cells and empty columns. Tap a card to move it automatically, or drag it.\nEasy levels start with the aces on the foundations; on extreme levels one free cell is locked.', status: 'Moves: {m}' },
    es: { name: 'FreeCell', desc: 'Solitario con todas las cartas a la vista', help: 'Lleva todas las cartas a las cuatro bases, por palo del As al Rey.\nEn las columnas, apila cartas en orden descendente alternando colores. Las cuatro celdas libres (arriba a la izquierda) guardan una carta cada una. Cualquier carta puede ir a una columna vacía.\nPuedes mover varias cartas a la vez si tienes suficientes celdas y columnas libres. Toca una carta para moverla automáticamente, o arrástrala.\nEn los niveles fáciles los ases empiezan en las bases; en los extremos una celda libre está bloqueada.', status: 'Movimientos: {m}' },
    fr: { name: 'FreeCell', desc: 'Solitaire où toutes les cartes sont visibles', help: "Placez toutes les cartes sur les quatre fondations, par couleur de l'As au Roi.\nDans les colonnes, empilez en ordre décroissant en alternant rouge et noir. Les quatre cellules libres (en haut à gauche) contiennent chacune une carte. N'importe quelle carte peut aller sur une colonne vide.\nVous pouvez déplacer plusieurs cartes si vous avez assez de cellules et de colonnes libres. Touchez une carte pour la déplacer automatiquement, ou faites-la glisser.\nAux niveaux faciles, les as commencent sur les fondations ; aux niveaux extrêmes, une cellule libre est verrouillée.", status: 'Coups : {m}' },
    pt: { name: 'FreeCell', desc: 'Paciência com todas as cartas à vista', help: 'Leve todas as cartas para as quatro fundações, por naipe do Ás ao Rei.\nNas colunas, empilhe em ordem decrescente alternando cores. As quatro células livres (acima à esquerda) guardam uma carta cada. Qualquer carta pode ir para uma coluna vazia.\nVocê pode mover várias cartas de uma vez se tiver células e colunas livres suficientes. Toque em uma carta para movê-la automaticamente, ou arraste-a.\nNos níveis fáceis os ases começam nas fundações; nos extremos uma célula livre fica bloqueada.', status: 'Jogadas: {m}' },
  },
  start(ctx) {
    const cards = deck(ctx.rng);
    const piles: Card[][] = Array.from({ length: 16 }, () => []);
    const { d, tier } = ctx.difficulty;
    // Easy deals start with the aces on the foundations; extreme ones have a free cell locked.
    const easy = d < 0.35;
    const locked = tier === 'extreme' ? 3 : -1;
    let dealt = 0;
    cards.forEach((c) => {
      c.up = true;
      if (easy && c.rank === 1) piles[FOUND + c.suit].push(c);
      else piles[CASC + (dealt++ % 8)].push(c);
    });
    let moves = 0;
    const byId = new Map(cards.map((c) => [cardId(c), c]));
    const saved = ctx.saved<{ piles: number[][]; moves: number }>();
    if (saved) {
      saved.piles.forEach((ids, p) => { piles[p] = ids.map((id) => byId.get(id)!); });
      moves = saved.moves;
    }
    ctx.autosave(() => ({ piles: piles.map((p) => p.map(cardId)), moves }));
    const history: { piles: Card[][]; moves: number }[] = [];
    const snapshot = () => history.push({ piles: piles.map((p) => p.slice()), moves });
    const top = (p: number) => piles[p][piles[p].length - 1];
    const isCell = (p: number) => p < FOUND;
    const isFound = (p: number) => p >= FOUND && p < CASC;
    const isCasc = (p: number) => p >= CASC;

    const fitsFoundation = (c: Card, p: number) => {
      const t = top(p);
      return t ? t.suit === c.suit && t.rank === c.rank - 1 : c.rank === 1;
    };
    const validRun = (run: Card[]) => run.every((c, k) => !k || (isRed(c) !== isRed(run[k - 1]) && c.rank === run[k - 1].rank - 1));
    const capacity = (toEmpty: boolean) => {
      const cells = [0, 1, 2, 3].filter((p) => p !== locked && !piles[p].length).length;
      const empty = [8, 9, 10, 11, 12, 13, 14, 15].filter((p) => !piles[p].length).length - (toEmpty ? 1 : 0);
      return (cells + 1) * 2 ** Math.max(0, empty);
    };

    const canDrag = (p: number, i: number) => (isCasc(p) ? validRun(piles[p].slice(i)) : isCell(p) && i === 0);

    function legal(from: number, i: number, to: number): boolean {
      const run = piles[from].slice(i);
      const first = run[0];
      if (isCell(to)) return to !== locked && run.length === 1 && !piles[to].length;
      if (isFound(to)) return run.length === 1 && fitsFoundation(first, to);
      const t = top(to);
      if (run.length > capacity(!t)) return false;
      return !t || (isRed(t) !== isRed(first) && t.rank === first.rank + 1);
    }

    function move(from: number, i: number, to: number, auto = false): boolean {
      if (from === to || !legal(from, i, to)) return false;
      if (!auto) snapshot();
      const run = piles[from].splice(i);
      piles[to].push(...run);
      moves++;
      ctx.sfx(isFound(to) ? 'good' : 'move');
      if (!auto) autoPlay();
      render();
      if ([4, 5, 6, 7].every((p) => piles[p].length === 13)) ctx.win({ text: ctx.t('status', { m: moves }) });
      return true;
    }

    /** Moves cards to the foundations when nothing could ever need them on the table. */
    function autoPlay() {
      for (let changed = true; changed; ) {
        changed = false;
        for (const p of [0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15]) {
          const c = top(p);
          if (!c) continue;
          const f = [4, 5, 6, 7].find((x) => fitsFoundation(c, x));
          if (f === undefined) continue;
          const opp = [4, 5, 6, 7].filter((x) => {
            const t = top(x);
            return !t || isRed(t) !== isRed(c);
          }).map((x) => top(x)?.rank ?? 0);
          const minOpp = Math.min(...(opp.length === 2 ? opp : [...opp, 0]));
          if (c.rank <= 2 || minOpp >= c.rank - 1) {
            piles[f].push(piles[p].pop()!);
            changed = true;
          }
        }
      }
    }

    const table = new Table(ctx, 8, {
      canDrag,
      drop: (from, i, to) => move(from, i, to),
      tap: (p, i) => {
        if (i < 0 || !canDrag(p, i)) return;
        const single = i === piles[p].length - 1;
        const targets = [
          ...(single ? [4, 5, 6, 7] : []),
          ...[8, 9, 10, 11, 12, 13, 14, 15].filter((t) => piles[t].length),
          ...(isCasc(p) && i === 0 ? [] : [8, 9, 10, 11, 12, 13, 14, 15].filter((t) => !piles[t].length)),
          ...(single && !isCell(p) ? [0, 1, 2, 3] : []),
        ];
        for (const t of targets) if (move(p, i, t)) return;
        ctx.sfx('bad');
      },
    });

    function render() {
      const g = table.gap, y2 = g * 2 + table.ch;
      const layout: Pile[] = [
        ...[0, 1, 2, 3].map((k) => ({ cards: piles[CELL + k], x: table.col(k), y: g, fan: false, label: CELL + k === locked ? '🔒' : undefined })),
        ...[0, 1, 2, 3].map((k) => ({ cards: piles[FOUND + k], x: table.col(4 + k), y: g, fan: false, label: 'A' })),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ cards: piles[CASC + k], x: table.col(k), y: y2, fan: true })),
      ];
      table.render(layout);
      ctx.setInfo(ctx.t('status', { m: moves }));
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const last = history.pop();
      if (!last) return;
      last.piles.forEach((p, k) => (piles[k] = p));
      moves = last.moves;
      render();
    });
    ctx.timeout(0, render);
  },
};

export default game;

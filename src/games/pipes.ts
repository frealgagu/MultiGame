import { svg } from '../core/dom';
import type { GameDef } from '../core/types';
import { connected, rotate, spanningTree, type Topology } from './netcore';

const game: GameDef = {
  id: 'pipes',
  icon: '🚰',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Pipes', desc: 'Rotate pipes so water reaches everywhere', help: 'Tap a pipe to rotate it. Water flows from the tap in the middle.\nConnect every pipe so that water fills the whole board with no leaks.', status: 'Filled: {a}/{b} · Moves: {m}' },
    es: { name: 'Tuberías', desc: 'Gira las tuberías para que llegue el agua', help: 'Toca una tubería para girarla. El agua sale del grifo del centro.\nConecta todas las tuberías para que el agua llene todo el tablero sin fugas.', status: 'Llenas: {a}/{b} · Movimientos: {m}' },
    fr: { name: 'Tuyaux', desc: "Tournez les tuyaux pour amener l'eau partout", help: "Touchez un tuyau pour le faire pivoter. L'eau sort du robinet au centre.\nConnectez tous les tuyaux pour que l'eau remplisse toute la grille sans fuite.", status: 'Remplis : {a}/{b} · Coups : {m}' },
    pt: { name: 'Canos', desc: 'Gire os canos para a água chegar a todos', help: 'Toque em um cano para girá-lo. A água sai da torneira no centro.\nConecte todos os canos para que a água encha todo o tabuleiro sem vazamentos.', status: 'Cheios: {a}/{b} · Movimentos: {m}' },
  },
  start(ctx) {
    const n = ctx.scale(4, 9);
    const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    const topo: Topology = {
      count: n * n,
      dirs: 4,
      neighbor: (c, d) => {
        const x = (c % n) + DX[d], y = Math.floor(c / n) + DY[d];
        return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
      },
    };
    const root = Math.floor(n / 2) * n + Math.floor(n / 2);
    const solved = spanningTree(topo, ctx.rng, root, 3);
    const turns = solved.map(() => ctx.rng.int(0, 3));
    if (turns.every((t, i) => rotate(solved[i], 4, t) === solved[i])) turns[0] = (turns[0] + 1) % 4;
    let angle = turns.map((t) => t * 90);
    let moves = 0;
    const saved = ctx.saved<{ angle: number[]; moves: number }>();
    if (saved?.angle.length === angle.length) { angle = saved.angle; moves = saved.moves; }
    const masks = solved.map((m, i) => rotate(m, 4, (angle[i] / 90) % 4));
    ctx.autosave(() => (moves ? { angle, moves } : undefined));

    const S = 10;
    const board = svg('svg', { viewBox: `0 0 ${n * S} ${n * S}`, class: 'svg-board' });
    board.style.cssText = 'width:min(100%,560px);max-height:100%;aspect-ratio:1';
    const tiles: SVGGElement[] = [];
    const pipeShape = (m: number) => {
      const g = svg('g');
      for (let d = 0; d < 4; d++) {
        if (m & (1 << d)) g.append(svg('line', { x1: 5, y1: 5, x2: 5 + DX[d] * 5, y2: 5 + DY[d] * 5, 'stroke-width': 2.6, 'stroke-linecap': 'butt' }));
      }
      g.append(svg('circle', { cx: 5, cy: 5, r: 1.3 }));
      return g;
    };
    for (let c = 0; c < n * n; c++) {
      const x = (c % n) * S, y = Math.floor(c / n) * S;
      const cell = svg('g', { transform: `translate(${x},${y})` });
      cell.append(svg('rect', { x: 0.25, y: 0.25, width: S - 0.5, height: S - 0.5, rx: 1.2, fill: 'var(--panel)' }));
      const spin = svg('g', { class: 'spin' });
      spin.append(pipeShape(solved[c]));
      spin.style.transformOrigin = '5px 5px';
      spin.style.transform = `rotate(${angle[c]}deg)`;
      cell.append(spin);
      if (c === root) cell.append(svg('circle', { cx: 5, cy: 5, r: 2.4, fill: '#48b5ff', stroke: '#fff', 'stroke-width': 0.6 }));
      cell.addEventListener('click', () => {
        masks[c] = rotate(masks[c], 4, 1);
        angle[c] += 90;
        spin.style.transform = `rotate(${angle[c]}deg)`;
        moves++;
        ctx.sfx('tap');
        render();
      });
      tiles.push(spin);
      board.append(cell);
    }
    ctx.root.append(board);
    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      // Turn one wrong tile into place, preferring one touching the water.
      const wet = connected(topo, masks, root);
      const wrong = masks.map((m, c) => (m !== solved[c] ? c : -1)).filter((c) => c >= 0);
      const c = wrong.find((k) => [0, 1, 2, 3].some((d) => wet.has(topo.neighbor(k, d)))) ?? wrong[0];
      if (c === undefined) return;
      while (masks[c] !== solved[c]) { masks[c] = rotate(masks[c], 4, 1); angle[c] += 90; }
      tiles[c].style.transform = `rotate(${angle[c]}deg)`;
      moves++;
      ctx.sfx('pop');
      render();
    });

    function render() {
      const wet = connected(topo, masks, root);
      tiles.forEach((t, c) => {
        t.setAttribute('stroke', wet.has(c) ? '#48b5ff' : 'var(--muted)');
        t.setAttribute('fill', wet.has(c) ? '#48b5ff' : 'var(--muted)');
      });
      ctx.setInfo(ctx.t('status', { a: wet.size, b: n * n, m: moves }));
      if (wet.size === n * n) ctx.win();
    }
    render();
  },
};

export default game;

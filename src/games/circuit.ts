import { svg } from '../core/dom';
import type { GameDef } from '../core/types';
import { connected, rotate, spanningTree, type Topology } from './netcore';

// Pointy-top hexagons in axial coordinates, directions clockwise from east.
const DQ = [1, 0, -1, -1, 0, 1];
const DR = [0, 1, 1, 0, -1, -1];

const game: GameDef = {
  id: 'circuit',
  icon: '💡',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Circuit', desc: 'Rotate hexagon wires to light every bulb', help: 'Tap a hexagon to rotate its wires. Power comes from the battery in the middle.\nConnect all the wires so that every bulb lights up.', status: 'Bulbs: {a}/{b} · Moves: {m}' },
    es: { name: 'Circuito', desc: 'Gira los cables hexagonales y enciende las bombillas', help: 'Toca un hexágono para girar sus cables. La energía sale de la pila del centro.\nConecta todos los cables para que se enciendan todas las bombillas.', status: 'Bombillas: {a}/{b} · Movimientos: {m}' },
    fr: { name: 'Circuit', desc: 'Tournez les fils hexagonaux pour allumer les ampoules', help: "Touchez un hexagone pour faire pivoter ses fils. L'énergie vient de la pile au centre.\nConnectez tous les fils pour que toutes les ampoules s'allument.", status: 'Ampoules : {a}/{b} · Coups : {m}' },
    pt: { name: 'Circuito', desc: 'Gire os fios hexagonais e acenda as lâmpadas', help: 'Toque em um hexágono para girar seus fios. A energia sai da pilha no centro.\nConecte todos os fios para que todas as lâmpadas acendam.', status: 'Lâmpadas: {a}/{b} · Movimentos: {m}' },
  },
  start(ctx) {
    const R = ctx.scale(1, 5);
    const cells: [number, number][] = [];
    for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R) cells.push([q, r]);
    const index = new Map(cells.map(([q, r], i) => [`${q},${r}`, i]));
    const topo: Topology = {
      count: cells.length,
      dirs: 6,
      neighbor: (c, d) => index.get(`${cells[c][0] + DQ[d]},${cells[c][1] + DR[d]}`) ?? -1,
    };
    const root = index.get('0,0')!;
    const solved = spanningTree(topo, ctx.rng, root, 3);
    const turns = solved.map(() => ctx.rng.int(0, 5));
    const masks = solved.map((m, i) => rotate(m, 6, turns[i]));
    const angle = turns.map((t) => t * 60);
    const bulbs = solved.map((m, i) => i !== root && (m & (m - 1)) === 0);
    const totalBulbs = bulbs.filter(Boolean).length;
    let moves = 0;
    const saved = ctx.saved<{ angle: number[]; moves: number }>();
    if (saved) {
      saved.angle.forEach((a, i) => { angle[i] = a; masks[i] = rotate(solved[i], 6, (a / 60) % 6); });
      moves = saved.moves;
    }
    ctx.autosave(() => ({ angle, moves }));

    const size = 10;
    const px = (q: number, r: number) => ({ x: size * Math.sqrt(3) * (q + r / 2), y: size * 1.5 * r });
    const w = size * Math.sqrt(3) * (2 * R + 1), hgt = size * (3 * R + 2);
    const board = svg('svg', { viewBox: `${-w / 2} ${-hgt / 2} ${w} ${hgt}`, class: 'svg-board' });
    board.style.cssText = 'width:min(100%,560px);max-height:100%';
    const hexPts = Array.from({ length: 6 }, (_, i) => {
      const a = ((60 * i - 30) * Math.PI) / 180;
      return `${(size - 0.5) * Math.cos(a)},${(size - 0.5) * Math.sin(a)}`;
    }).join(' ');

    const spins: SVGGElement[] = [];
    const icons: SVGElement[] = [];
    cells.forEach(([q, r], c) => {
      const p = px(q, r);
      const g = svg('g', { transform: `translate(${p.x},${p.y})` });
      g.append(svg('polygon', { points: hexPts, fill: 'var(--panel)' }));
      const spin = svg('g');
      for (let d = 0; d < 6; d++) {
        if (!(solved[c] & (1 << d))) continue;
        const a = (d * 60 * Math.PI) / 180;
        spin.append(svg('line', { x1: 0, y1: 0, x2: size * 0.87 * Math.cos(a), y2: size * 0.87 * Math.sin(a), 'stroke-width': 2, 'stroke-linecap': 'round' }));
      }
      spin.classList.add('spin');
      spin.style.transform = `rotate(${angle[c]}deg)`;
      g.append(spin);
      let icon: SVGElement | null = null;
      if (c === root) {
        icon = svg('rect', { x: -3.5, y: -5, width: 7, height: 10, rx: 1.5, fill: '#ffc857', stroke: '#222', 'stroke-width': 0.6 });
      } else if (bulbs[c]) {
        icon = svg('circle', { cx: 0, cy: 0, r: 3.6, stroke: '#222', 'stroke-width': 0.6 });
      }
      if (icon) g.append(icon);
      icons[c] = icon!;
      g.addEventListener('click', () => {
        masks[c] = rotate(masks[c], 6, 1);
        angle[c] += 60;
        spin.style.transform = `rotate(${angle[c]}deg)`;
        moves++;
        ctx.sfx('tap');
        render();
      });
      spins.push(spin);
      board.append(g);
    });
    ctx.root.append(board);

    function render() {
      const on = connected(topo, masks, root);
      let lit = 0;
      spins.forEach((s, c) => s.setAttribute('stroke', on.has(c) ? '#ffc857' : 'var(--muted)'));
      bulbs.forEach((b, c) => {
        if (!b) return;
        const isOn = on.has(c);
        if (isOn) lit++;
        icons[c].setAttribute('fill', isOn ? '#fff3a0' : '#555a70');
        icons[c].setAttribute('filter', isOn ? 'drop-shadow(0 0 2px #ffd84d)' : '');
      });
      ctx.setInfo(ctx.t('status', { a: lit, b: totalBulbs, m: moves }));
      if (on.size === cells.length) ctx.win();
    }
    render();
  },
};

export default game;

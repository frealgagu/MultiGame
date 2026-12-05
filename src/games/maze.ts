import { clock } from '../core/i18n';
import { svg, svgPoint } from '../core/dom';
import type { Dir, GameDef } from '../core/types';

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const DIR_INDEX: Record<Dir, number> = { up: 0, right: 1, down: 2, left: 3 };

const game: GameDef = {
  id: 'maze',
  icon: '🌀',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Maze', desc: 'Find the way out, sometimes in the dark', help: 'Guide the ball to the flag. Swipe (or use the arrow keys) to run along a corridor until the next junction, or drag the ball with your finger.\nIn later levels the maze is dark: you only see what is near you.', status: 'Time: {t}' },
    es: { name: 'Laberinto', desc: 'Encuentra la salida, a veces a oscuras', help: 'Lleva la bola hasta la bandera. Desliza (o usa las flechas) para recorrer un pasillo hasta el siguiente cruce, o arrastra la bola con el dedo.\nEn niveles avanzados el laberinto está a oscuras: solo ves lo que tienes cerca.', status: 'Tiempo: {t}' },
    fr: { name: 'Labyrinthe', desc: 'Trouvez la sortie, parfois dans le noir', help: "Guidez la bille jusqu'au drapeau. Balayez (ou utilisez les flèches) pour suivre un couloir jusqu'au prochain carrefour, ou faites glisser la bille avec le doigt.\nDans les niveaux avancés, le labyrinthe est sombre : vous ne voyez que ce qui est proche.", status: 'Temps : {t}' },
    pt: { name: 'Labirinto', desc: 'Encontre a saída, às vezes no escuro', help: 'Leve a bola até a bandeira. Deslize (ou use as setas) para percorrer um corredor até o próximo cruzamento, ou arraste a bola com o dedo.\nNos níveis avançados o labirinto fica escuro: você só vê o que está perto.', status: 'Tempo: {t}' },
  },
  start(ctx) {
    const W = ctx.scale(6, 18);
    const H = Math.min(26, Math.round(W * 1.4));
    const dark = ctx.difficulty.d >= 0.65;
    const open = new Array(W * H).fill(0);
    const seen = new Array(W * H).fill(false);
    const stack = [0];
    seen[0] = true;
    while (stack.length) {
      const c = stack[stack.length - 1];
      const x = c % W, y = Math.floor(c / W);
      const opts = [0, 1, 2, 3].filter((d) => {
        const nx = x + DX[d], ny = y + DY[d];
        return nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[ny * W + nx];
      });
      if (!opts.length) { stack.pop(); continue; }
      const d = ctx.rng.pick(opts);
      const n = (y + DY[d]) * W + x + DX[d];
      open[c] |= 1 << d;
      open[n] |= 1 << ((d + 2) % 4);
      seen[n] = true;
      stack.push(n);
    }
    const exit = W * H - 1;

    const S = 10;
    const board = svg('svg', { viewBox: `-1 -1 ${W * S + 2} ${H * S + 2}`, class: 'svg-board' });
    board.style.cssText = `width:min(100%,560px);max-height:100%;aspect-ratio:${W}/${H}`;
    let d = '';
    for (let c = 0; c < W * H; c++) {
      const x = (c % W) * S, y = Math.floor(c / W) * S;
      if (!(open[c] & 1)) d += `M${x} ${y}h${S}`;
      if (!(open[c] & 8)) d += `M${x} ${y}v${S}`;
      if (c % W === W - 1) d += `M${x + S} ${y}v${S}`;
      if (Math.floor(c / W) === H - 1) d += `M${x} ${y + S}h${S}`;
    }
    const trailLine = svg('polyline', { fill: 'none', stroke: 'var(--c)', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.45 });
    const flag = svg('text', { x: (exit % W) * S + 5, y: Math.floor(exit / W) * S + 5.5, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 7 });
    flag.textContent = '🏁';
    const ball = svg('circle', { r: 3, fill: 'var(--c)' });
    ball.style.transition = 'cx 0.05s linear, cy 0.05s linear';
    board.append(trailLine, svg('path', { d, stroke: 'var(--text)', 'stroke-width': 1, 'stroke-linecap': 'round', fill: 'none' }), flag, ball);

    let fogHole: SVGCircleElement | null = null;
    if (dark) {
      const mask = svg('mask', { id: 'fog' });
      mask.append(svg('rect', { x: -1, y: -1, width: W * S + 2, height: H * S + 2, fill: 'white' }));
      fogHole = svg('circle', { r: S * 2.6, fill: 'black' });
      mask.append(fogHole);
      board.append(svg('defs', {}, mask), svg('rect', { x: -1, y: -1, width: W * S + 2, height: H * S + 2, fill: 'var(--bg)', mask: 'url(#fog)' }));
    }
    ctx.root.append(board);

    let pos = 0;
    const trail = [0];
    const saved = ctx.saved<number[]>();
    if (saved?.length && saved.every((c) => c >= 0 && c < W * H)) { trail.splice(0, 1, ...saved); pos = trail[trail.length - 1]; }
    ctx.autosave(() => (trail.length > 1 ? trail : undefined));
    let busy = false;
    const t0 = ctx.now();
    const center = (c: number) => ({ x: (c % W) * S + 5, y: Math.floor(c / W) * S + 5 });
    const draw = () => {
      const p = center(pos);
      ball.setAttribute('cx', String(p.x));
      ball.setAttribute('cy', String(p.y));
      fogHole?.setAttribute('cx', String(p.x));
      fogHole?.setAttribute('cy', String(p.y));
      trailLine.setAttribute('points', trail.map((c) => `${center(c).x},${center(c).y}`).join(' '));
    };
    const step = (dir: number) => {
      if (!(open[pos] & (1 << dir))) return false;
      pos += DX[dir] + DY[dir] * W;
      if (trail.length > 1 && trail[trail.length - 2] === pos) trail.pop();
      else trail.push(pos);
      draw();
      if (pos === exit) ctx.win({ text: ctx.t('status', { t: clock((ctx.now() - t0) / 1000) }) });
      return true;
    };
    const degree = (c: number) => [0, 1, 2, 3].filter((k) => open[c] & (1 << k)).length;
    const run = (dir: number) => {
      if (busy || !step(dir)) return;
      ctx.sfx('move');
      busy = true;
      let cur = dir;
      const next = () => {
        if (pos === exit || degree(pos) !== 2) { busy = false; return; }
        cur = [0, 1, 2, 3].find((k) => k !== (cur + 2) % 4 && open[pos] & (1 << k))!;
        step(cur);
        ctx.timeout(45, next);
      };
      ctx.timeout(45, next);
    };
    ctx.onDirection(board, (dir) => { if (!dragging) run(DIR_INDEX[dir]); });

    let dragging = false;
    ctx.listen(board, 'pointerdown', (ev: PointerEvent) => {
      const p = svgPoint(board, ev), c = center(pos);
      dragging = Math.hypot(p.x - c.x, p.y - c.y) < S * 1.2;
    });
    ctx.listen(board, 'pointermove', (ev: PointerEvent) => {
      if (!dragging || busy) return;
      const p = svgPoint(board, ev);
      const cx = Math.floor(p.x / S), cy = Math.floor(p.y / S);
      const px = pos % W, py = Math.floor(pos / W);
      const dir = [0, 1, 2, 3].find((k) => px + DX[k] === cx && py + DY[k] === cy);
      if (dir !== undefined) step(dir);
    });
    ctx.listen(board, 'pointerup', () => { dragging = false; });
    ctx.every(1000, () => ctx.setInfo(ctx.t('status', { t: clock((ctx.now() - t0) / 1000) })));
    ctx.setInfo(ctx.t('status', { t: '0:00' }));
    draw();
  },
};

export default game;

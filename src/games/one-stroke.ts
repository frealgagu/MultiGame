import { svg, svgPoint } from '../core/dom';
import type { GameDef } from '../core/types';

const game: GameDef = {
  id: 'one-stroke',
  icon: '✏️',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'One Stroke', desc: 'Draw the figure without lifting your finger', help: 'Trace every line of the figure in a single stroke, without going over the same line twice.\nStart on any dot and drag along the lines. If you get stuck, use Undo or Restart.\nTip: if a dot has an odd number of lines, start there.', status: 'Lines: {a}/{b}', stuck: 'No way out! Undo or restart.' },
    es: { name: 'Un solo trazo', desc: 'Dibuja la figura sin levantar el dedo', help: 'Recorre todas las líneas de la figura de un solo trazo, sin pasar dos veces por la misma línea.\nEmpieza en cualquier punto y arrastra por las líneas. Si te atascas, usa Deshacer o Reiniciar.\nTruco: si un punto tiene un número impar de líneas, empieza por ahí.', status: 'Líneas: {a}/{b}', stuck: '¡Sin salida! Deshaz o reinicia.' },
    fr: { name: 'Trait unique', desc: 'Dessinez la figure sans lever le doigt', help: "Tracez toutes les lignes de la figure d'un seul trait, sans repasser sur une même ligne.\nCommencez sur n'importe quel point et glissez le long des lignes. Si vous êtes bloqué, utilisez Annuler ou Recommencer.\nAstuce : si un point a un nombre impair de lignes, commencez par lui.", status: 'Lignes : {a}/{b}', stuck: 'Bloqué ! Annulez ou recommencez.' },
    pt: { name: 'Traço único', desc: 'Desenhe a figura sem levantar o dedo', help: 'Percorra todas as linhas da figura com um único traço, sem passar duas vezes pela mesma linha.\nComece em qualquer ponto e arraste pelas linhas. Se travar, use Desfazer ou Reiniciar.\nDica: se um ponto tem um número ímpar de linhas, comece por ele.', status: 'Linhas: {a}/{b}', stuck: 'Sem saída! Desfaça ou reinicie.' },
  },
  start(ctx) {
    const n = ctx.scale(3, 6);
    const target = ctx.scale(7, n * n * 2);
    const id = (x: number, y: number) => y * n + x;
    const ekey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    const edges = new Set<string>();
    let best: string[] = [];

    // Random walk without repeating edges or crossing diagonals: an Euler path by construction.
    for (let attempt = 0; attempt < 40 && best.length < target; attempt++) {
      edges.clear();
      let cur = id(ctx.rng.int(0, n - 1), ctx.rng.int(0, n - 1));
      const walk: string[] = [];
      while (walk.length < target) {
        const x = cur % n, y = Math.floor(cur / n);
        const opts: number[] = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
          const to = id(nx, ny);
          if (edges.has(ekey(cur, to))) continue;
          if (dx && dy && edges.has(ekey(id(x + dx, y), id(x, y + dy)))) continue; // crossing diagonal
          opts.push(to);
        }
        if (!opts.length) break;
        const to = ctx.rng.pick(opts);
        edges.add(ekey(cur, to));
        walk.push(ekey(cur, to));
        cur = to;
      }
      if (walk.length > best.length) best = walk;
    }
    const all = best.map((k) => k.split('-').map(Number) as [number, number]);
    const nodes = [...new Set(all.flat())];

    const S = 10, pad = 6;
    const pos = (c: number) => ({ x: pad + (c % n) * ((S * 6) / (n - 1)), y: pad + Math.floor(c / n) * ((S * 6) / (n - 1)) });
    const size = S * 6 + pad * 2;
    const root = svg('svg', { viewBox: `0 0 ${size} ${size}`, class: 'svg-board' });
    root.style.cssText = 'width:min(100%,520px);max-height:100%;aspect-ratio:1';
    const base = svg('g'), drawn = svg('g'), nodeG = svg('g');
    root.append(base, drawn, nodeG);
    all.forEach(([a, b]) => {
      const p = pos(a), q = pos(b);
      base.append(svg('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: 'var(--line)', 'stroke-width': 2.4, 'stroke-linecap': 'round' }));
    });
    ctx.root.append(root);

    let trail: number[] = [];
    const used = () => {
      const s = new Set<string>();
      for (let i = 1; i < trail.length; i++) s.add(ekey(trail[i - 1], trail[i]));
      return s;
    };
    const exits = (c: number, u: Set<string>) => all.filter(([a, b]) => (a === c || b === c) && !u.has(ekey(a, b))).length;

    const render = () => {
      drawn.replaceChildren();
      nodeG.replaceChildren();
      for (let i = 1; i < trail.length; i++) {
        const p = pos(trail[i - 1]), q = pos(trail[i]);
        drawn.append(svg('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: 'var(--c)', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
      }
      const u = used();
      nodes.forEach((c) => {
        const p = pos(c);
        const isHead = trail[trail.length - 1] === c;
        nodeG.append(svg('circle', { cx: p.x, cy: p.y, r: isHead ? 3 : 2.2, fill: isHead ? 'var(--c)' : 'var(--text)' }));
      });
      const head = trail[trail.length - 1];
      let text = ctx.t('status', { a: u.size, b: all.length });
      if (u.size === all.length) ctx.win();
      else if (head !== undefined && trail.length > 1 && exits(head, u) === 0) text += '\n' + ctx.t('stuck');
      ctx.setInfo(text);
    };

    const nearest = (ev: PointerEvent) => {
      const pt = svgPoint(root, ev);
      let bestNode = -1, bestD = 6;
      nodes.forEach((c) => {
        const p = pos(c);
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < bestD) { bestD = d; bestNode = c; }
      });
      return bestNode;
    };

    let dragging = false;
    ctx.listen(root, 'pointerdown', (ev: PointerEvent) => {
      const c = nearest(ev);
      if (c < 0) return;
      root.setPointerCapture(ev.pointerId);
      dragging = true;
      if (trail.length <= 1) { trail = [c]; ctx.sfx('tap'); render(); }
      else tryMove(c);
    });
    const tryMove = (c: number) => {
      const head = trail[trail.length - 1];
      if (c < 0 || c === head) return;
      if (trail.length >= 2 && trail[trail.length - 2] === c) {
        trail.pop(); // dragging back undoes the last line
        render();
        return;
      }
      const k = ekey(head, c);
      if (!all.some(([a, b]) => ekey(a, b) === k) || used().has(k)) return;
      trail.push(c);
      ctx.sfx('move');
      render();
    };
    ctx.listen(root, 'pointermove', (ev: PointerEvent) => { if (dragging) tryMove(nearest(ev)); });
    ctx.listen(root, 'pointerup', () => { dragging = false; });

    ctx.addTool('↶ ' + ctx.t('undo'), () => { if (trail.length > 1) trail.pop(); else trail = []; render(); });
    const saved = ctx.saved<number[]>();
    if (saved?.every((c) => nodes.includes(c))) trail = saved;
    ctx.autosave(() => (trail.length > 1 ? trail : undefined));
    render();
  },
};

export default game;

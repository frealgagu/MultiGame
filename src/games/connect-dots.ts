import { svg, svgPoint } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { COLORS } from './shared';

/** Random Hamiltonian path over a w x h grid (zig-zag shuffled with backbite moves). */
function hamiltonian(w: number, h: number, rng: Rng): number[] {
  let path: number[] = [];
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) path.push(y * w + (y % 2 ? w - 1 - i : i));
  const nb = (c: number) => {
    const x = c % w, y = Math.floor(c / w), out: number[] = [];
    if (x > 0) out.push(c - 1);
    if (x < w - 1) out.push(c + 1);
    if (y > 0) out.push(c - w);
    if (y < h - 1) out.push(c + w);
    return out;
  };
  for (let k = 0; k < w * h * 30; k++) {
    if (rng.chance(0.5)) path.reverse();
    const e = path[0];
    const n = rng.pick(nb(e).filter((c) => c !== path[1]));
    if (n === undefined) continue;
    const i = path.indexOf(n);
    path = [...path.slice(0, i).reverse(), ...path.slice(i)];
  }
  return path;
}

function generate(w: number, h: number, rng: Rng): number[][] {
  const path = hamiltonian(w, h, rng);
  const maxColors = COLORS.length;
  const minLen = Math.max(3, Math.ceil(path.length / maxColors));
  const segs: number[][] = [];
  let i = 0;
  while (i < path.length) {
    const len = rng.int(minLen, Math.max(minLen, Math.round(w * 1.3)));
    segs.push(path.slice(i, i + len));
    i += len;
  }
  // Merge a too-short tail into the previous segment.
  const last = segs[segs.length - 1];
  if (segs.length > 1 && last.length < 3) segs[segs.length - 2].push(...segs.pop()!);
  return segs;
}

const game: GameDef = {
  id: 'connect-dots',
  icon: '🔴',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Dot Connect', desc: 'Join matching colors and fill the board', help: 'Drag from a dot to draw a line to the other dot of the same color.\nLines cannot cross. Connect every pair and fill every square to win. Drawing over a line cuts it.', status: 'Pairs: {a}/{b} · Filled: {p}%' },
    es: { name: 'Une los puntos', desc: 'Une los colores y llena el tablero', help: 'Arrastra desde un punto para trazar una línea hasta el otro punto del mismo color.\nLas líneas no pueden cruzarse. Une todas las parejas y llena todas las casillas para ganar. Si pasas sobre una línea, la cortas.', status: 'Parejas: {a}/{b} · Lleno: {p}%' },
    fr: { name: 'Relie les points', desc: 'Reliez les couleurs et remplissez la grille', help: "Faites glisser depuis un point pour tracer une ligne jusqu'à l'autre point de la même couleur.\nLes lignes ne peuvent pas se croiser. Reliez toutes les paires et remplissez toutes les cases pour gagner. Passer sur une ligne la coupe.", status: 'Paires : {a}/{b} · Rempli : {p} %' },
    pt: { name: 'Ligue os pontos', desc: 'Ligue as cores e preencha o tabuleiro', help: 'Arraste a partir de um ponto para traçar uma linha até o outro ponto da mesma cor.\nAs linhas não podem se cruzar. Ligue todos os pares e preencha todas as casas para vencer. Passar sobre uma linha a corta.', status: 'Pares: {a}/{b} · Preenchido: {p}%' },
  },
  start(ctx) {
    const n = ctx.scale(5, 10);
    const W = n, H = n;
    const segs = generate(W, H, ctx.rng);
    const dots = new Map<number, number>(); // cell -> color index
    segs.forEach((s, k) => { dots.set(s[0], k); dots.set(s[s.length - 1], k); });
    const paths: number[][] = segs.map(() => []);
    ctx.saved<number[][]>()?.forEach((p, k) => { if (k < paths.length) paths[k] = p; });
    ctx.autosave(() => paths);
    const S = 10;

    const root = svg('svg', { viewBox: `0 0 ${W * S} ${H * S}`, class: 'svg-board' });
    root.style.cssText = 'width:min(100%,560px);max-height:100%;aspect-ratio:1';
    const bg = svg('g'), fills = svg('g'), lines = svg('g'), dotsG = svg('g');
    root.append(bg, fills, lines, dotsG);
    for (let c = 0; c < W * H; c++) {
      bg.append(svg('rect', { x: (c % W) * S + 0.3, y: Math.floor(c / W) * S + 0.3, width: S - 0.6, height: S - 0.6, rx: 1.2, fill: 'var(--panel)' }));
    }
    dots.forEach((k, c) => dotsG.append(svg('circle', { cx: (c % W) * S + S / 2, cy: Math.floor(c / W) * S + S / 2, r: S * 0.32, fill: COLORS[k] })));
    ctx.root.append(root);

    const complete = (k: number) => {
      const p = paths[k];
      return p.length > 1 && dots.get(p[p.length - 1]) === k && p[0] !== p[p.length - 1];
    };
    const ownerOf = (c: number) => paths.findIndex((p) => p.includes(c));
    const adjacent = (a: number, b: number) =>
      (Math.abs(a - b) === 1 && Math.floor(a / W) === Math.floor(b / W)) || Math.abs(a - b) === W;

    const render = () => {
      fills.replaceChildren();
      lines.replaceChildren();
      paths.forEach((p, k) => {
        p.forEach((c) => fills.append(svg('rect', { x: (c % W) * S + 0.3, y: Math.floor(c / W) * S + 0.3, width: S - 0.6, height: S - 0.6, rx: 1.2, fill: COLORS[k], opacity: 0.22 })));
        if (p.length > 1) {
          lines.append(svg('polyline', {
            points: p.map((c) => `${(c % W) * S + S / 2},${Math.floor(c / W) * S + S / 2}`).join(' '),
            fill: 'none', stroke: COLORS[k], 'stroke-width': S * 0.34, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
          }));
        }
      });
      const done = paths.filter((_, k) => complete(k)).length;
      const filled = new Set(paths.flat()).size;
      ctx.setInfo(ctx.t('status', { a: done, b: segs.length, p: Math.round((filled / (W * H)) * 100) }));
      if (done === segs.length && filled === W * H) ctx.win();
    };

    let active = -1;
    const cellAt = (ev: PointerEvent) => {
      const { x, y } = svgPoint(root, ev);
      const cx = Math.floor(x / S), cy = Math.floor(y / S);
      return cx < 0 || cy < 0 || cx >= W || cy >= H ? -1 : cy * W + cx;
    };

    ctx.listen(root, 'pointerdown', (ev: PointerEvent) => {
      const c = cellAt(ev);
      if (c < 0) return;
      root.setPointerCapture(ev.pointerId);
      if (dots.has(c)) {
        active = dots.get(c)!;
        paths[active] = [c];
      } else {
        const k = ownerOf(c);
        if (k < 0) return;
        active = k;
        paths[k] = paths[k].slice(0, paths[k].indexOf(c) + 1);
      }
      ctx.sfx('tap');
      render();
    });

    ctx.listen(root, 'pointermove', (ev: PointerEvent) => {
      if (active < 0) return;
      const c = cellAt(ev);
      const p = paths[active];
      const lastCell = p[p.length - 1];
      if (c < 0 || c === lastCell || !adjacent(c, lastCell)) return;
      const idx = p.indexOf(c);
      if (idx >= 0) {
        paths[active] = p.slice(0, idx + 1);
        render();
        return;
      }
      if (complete(active)) return;
      if (dots.has(c) && dots.get(c) !== active) return;
      const other = ownerOf(c);
      if (other >= 0 && other !== active) paths[other] = paths[other].slice(0, paths[other].indexOf(c));
      p.push(c);
      if (complete(active)) ctx.sfx('good');
      render();
    });

    const end = () => { active = -1; };
    ctx.listen(root, 'pointerup', end);
    ctx.listen(root, 'pointercancel', end);
    render();
  },
};

export default game;

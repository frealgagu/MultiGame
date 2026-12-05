import { svg, svgPoint } from '../core/dom';
import type { GameDef } from '../core/types';

interface Island { x: number; y: number; need: number }

const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

const game: GameDef = {
  id: 'bridges',
  icon: '🌉',
  category: 'connect',
  mode: 'levels',
  strings: {
    en: { name: 'Bridges', desc: 'Link islands with the right number of bridges', help: 'Each island shows how many bridges must touch it.\nDrag from one island to another (or tap both) to add a bridge; repeat for a double bridge and once more to remove it.\nBridges go straight, cannot cross, and all islands must end up connected.', status: 'Islands done: {a}/{b}', cross: 'Bridges cannot cross' },
    es: { name: 'Puentes', desc: 'Une islas con el número justo de puentes', help: 'Cada isla indica cuántos puentes deben tocarla.\nArrastra de una isla a otra (o tócalas ambas) para poner un puente; repite para un puente doble y otra vez para quitarlo.\nLos puentes van en línea recta, no pueden cruzarse y todas las islas deben quedar conectadas.', status: 'Islas completas: {a}/{b}', cross: 'Los puentes no pueden cruzarse' },
    fr: { name: 'Ponts', desc: 'Reliez les îles avec le bon nombre de ponts', help: "Chaque île indique combien de ponts doivent la toucher.\nFaites glisser d'une île à l'autre (ou touchez les deux) pour ajouter un pont ; recommencez pour un pont double et encore une fois pour l'enlever.\nLes ponts sont droits, ne se croisent pas et toutes les îles doivent être reliées.", status: 'Îles terminées : {a}/{b}', cross: 'Les ponts ne peuvent pas se croiser' },
    pt: { name: 'Pontes', desc: 'Ligue as ilhas com o número certo de pontes', help: 'Cada ilha mostra quantas pontes devem tocá-la.\nArraste de uma ilha para outra (ou toque nas duas) para pôr uma ponte; repita para uma ponte dupla e mais uma vez para removê-la.\nAs pontes são retas, não podem se cruzar e todas as ilhas devem ficar conectadas.', status: 'Ilhas completas: {a}/{b}', cross: 'As pontes não podem se cruzar' },
  },
  start(ctx) {
    const rng = ctx.rng;
    const W = ctx.scale(6, 11);
    const H = Math.min(13, W + 1);
    const target = Math.round(((W * H) / 4) * (0.55 + 0.45 * ctx.difficulty.d));
    const occ: string[][] = Array.from({ length: H }, () => Array(W).fill(''));
    const islands: Island[] = [];
    const at = new Map<string, number>();
    const free = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !occ[y][x];
    const addIsland = (x: number, y: number) => {
      occ[y][x] = 'I';
      at.set(`${x},${y}`, islands.length);
      islands.push({ x, y, need: 0 });
      return islands.length - 1;
    };
    const link = (a: number, b: number, count: number) => {
      const A = islands[a], B = islands[b];
      const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
      for (let x = A.x + dx, y = A.y + dy; x !== B.x || y !== B.y; x += dx, y += dy) occ[y][x] = dx ? 'H' : 'V';
      A.need += count;
      B.need += count;
    };
    const noIslandAround = (x: number, y: number) => [0, 1, 2, 3].every((d) => occ[y + DY[d]]?.[x + DX[d]] !== 'I');

    addIsland(rng.int(0, W - 1), rng.int(0, H - 1));
    for (let tries = 0; tries < 3000 && islands.length < target; tries++) {
      const i = rng.int(0, islands.length - 1);
      const d = rng.int(0, 3);
      const len = rng.int(2, Math.max(2, Math.floor(Math.max(W, H) / 2)));
      const { x, y } = islands[i];
      const tx = x + DX[d] * len, ty = y + DY[d] * len;
      if (!free(tx, ty) || !noIslandAround(tx, ty)) continue;
      let ok = true;
      for (let k = 1; k < len; k++) if (!free(x + DX[d] * k, y + DY[d] * k)) ok = false;
      if (!ok) continue;
      const j = addIsland(tx, ty);
      link(i, j, rng.chance(0.4) ? 2 : 1);
      // Sometimes close a loop with another island in sight.
      if (rng.chance(0.35)) {
        for (const d2 of rng.shuffle([0, 1, 2, 3])) {
          let cx = tx + DX[d2], cy = ty + DY[d2], steps = 1;
          while (free(cx, cy)) { cx += DX[d2]; cy += DY[d2]; steps++; }
          const k = at.get(`${cx},${cy}`);
          if (k !== undefined && k !== i && steps > 1) { link(j, k, rng.chance(0.3) ? 2 : 1); break; }
        }
      }
    }

    // Neighbor island in each direction (first island in line of sight).
    const sight = islands.map((isl) => [0, 1, 2, 3].map((d) => {
      for (let x = isl.x + DX[d], y = isl.y + DY[d]; x >= 0 && y >= 0 && x < W && y < H; x += DX[d], y += DY[d]) {
        const k = at.get(`${x},${y}`);
        if (k !== undefined) return k;
      }
      return -1;
    }));

    const bridges = new Map<string, number>();
    const bkey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    for (const [k, n] of ctx.saved<[string, number][]>() ?? []) bridges.set(k, n);
    ctx.autosave(() => [...bridges].filter(([, n]) => n));
    const cellsBetween = (a: number, b: number) => {
      const A = islands[a], B = islands[b], out: string[] = [];
      const dx = Math.sign(B.x - A.x), dy = Math.sign(B.y - A.y);
      for (let x = A.x + dx, y = A.y + dy; x !== B.x || y !== B.y; x += dx, y += dy) out.push(`${x},${y}`);
      return out;
    };
    const crosses = (a: number, b: number) => {
      const mine = new Set(cellsBetween(a, b));
      for (const [k, n] of bridges) {
        if (!n || k === bkey(a, b)) continue;
        const [p, q] = k.split('-').map(Number);
        if (cellsBetween(p, q).some((c) => mine.has(c))) return true;
      }
      return false;
    };

    const S = 10;
    const board = svg('svg', { viewBox: `0 0 ${W * S} ${H * S}`, class: 'svg-board' });
    board.style.cssText = `width:min(100%,560px);max-height:100%;aspect-ratio:${W}/${H}`;
    const bridgeG = svg('g'), islandG = svg('g');
    board.append(bridgeG, islandG);
    ctx.root.append(board);
    let selected = -1;

    const degree = (i: number) => {
      let s = 0;
      for (const [k, n] of bridges) {
        const [p, q] = k.split('-').map(Number);
        if (p === i || q === i) s += n;
      }
      return s;
    };

    function render() {
      bridgeG.replaceChildren();
      for (const [k, n] of bridges) {
        if (!n) continue;
        const [p, q] = k.split('-').map(Number);
        const A = islands[p], B = islands[q];
        const vertical = A.x === B.x;
        const offs = n === 2 ? [-1, 1] : [0];
        offs.forEach((o) => bridgeG.append(svg('line', {
          x1: A.x * S + 5 + (vertical ? o : 0), y1: A.y * S + 5 + (vertical ? 0 : o),
          x2: B.x * S + 5 + (vertical ? o : 0), y2: B.y * S + 5 + (vertical ? 0 : o),
          stroke: 'var(--c)', 'stroke-width': 1,
        })));
      }
      islandG.replaceChildren();
      let done = 0;
      islands.forEach((isl, i) => {
        const d = degree(i);
        if (d === isl.need) done++;
        const fill = i === selected ? 'var(--c)' : d === isl.need ? 'var(--good)' : d > isl.need ? 'var(--bad)' : 'var(--panel2)';
        islandG.append(svg('circle', { cx: isl.x * S + 5, cy: isl.y * S + 5, r: 4, fill, stroke: 'var(--line)', 'stroke-width': 0.5 }));
        const txt = svg('text', { x: isl.x * S + 5, y: isl.y * S + 5.3, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 5, 'font-weight': 700, fill: d === isl.need || i === selected ? '#10131c' : 'var(--text)' });
        txt.textContent = String(isl.need);
        islandG.append(txt);
      });
      ctx.setInfo(ctx.t('status', { a: done, b: islands.length }));
      if (done === islands.length && isConnected()) ctx.win();
    }

    function isConnected() {
      const seen = new Set([0]);
      const stack = [0];
      while (stack.length) {
        const i = stack.pop()!;
        for (const [k, n] of bridges) {
          if (!n) continue;
          const [p, q] = k.split('-').map(Number);
          const o = p === i ? q : q === i ? p : -1;
          if (o >= 0 && !seen.has(o)) { seen.add(o); stack.push(o); }
        }
      }
      return seen.size === islands.length;
    }

    function toggle(a: number, b: number) {
      const k = bkey(a, b);
      const n = bridges.get(k) ?? 0;
      if (n === 0 && crosses(a, b)) {
        ctx.sfx('bad');
        ctx.setInfo(ctx.t('cross'));
        return;
      }
      bridges.set(k, (n + 1) % 3);
      ctx.sfx(n === 2 ? 'move' : 'tap');
      render();
    }

    const islandAt = (ev: PointerEvent) => {
      const p = svgPoint(board, ev);
      let best = -1, bd = 6;
      islands.forEach((isl, i) => {
        const d = Math.hypot(isl.x * S + 5 - p.x, isl.y * S + 5 - p.y);
        if (d < bd) { bd = d; best = i; }
      });
      return best;
    };

    let downIsland = -1;
    let downPt = { x: 0, y: 0 };
    ctx.listen(board, 'pointerdown', (ev: PointerEvent) => {
      downIsland = islandAt(ev);
      downPt = svgPoint(board, ev);
    });
    ctx.listen(board, 'pointerup', (ev: PointerEvent) => {
      if (downIsland < 0) return;
      const a = downIsland;
      downIsland = -1;
      const p = svgPoint(board, ev);
      const dx = p.x - downPt.x, dy = p.y - downPt.y;
      if (Math.hypot(dx, dy) > 6) {
        const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
        const b = sight[a][d];
        selected = -1;
        if (b >= 0) toggle(a, b);
        else render();
        return;
      }
      if (selected >= 0 && selected !== a && sight[selected].includes(a)) {
        const s = selected;
        selected = -1;
        toggle(s, a);
      } else {
        selected = selected === a ? -1 : a;
        render();
      }
    });
    render();
  },
};

export default game;

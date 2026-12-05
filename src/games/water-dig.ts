import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export const EMPTY = 0, DIRT = 1, ROCK = 2, WATER = 3;
export const GW = 30, GH = 44;

export interface WaterLevel {
  grid: Uint8Array;
  /** Bottom squares that swallow water: the drain. */
  drain: boolean[];
  drainX: number;
  drainW: number;
  water: number;
  target: number;
}

/**
 * Whether water could still reach the drain from square `from`, moving only down or sideways through
 * anything but rock (dirt can be dug).
 */
export function reachesDrain(grid: Uint8Array, drain: boolean[], starts: number[]): boolean[] {
  const seen = new Array(GW * GH).fill(false);
  // Search backwards from the drain: a square leads to the drain if the drain is below or beside it.
  const queue: number[] = [];
  drain.forEach((d, i) => { if (d) { seen[i] = true; queue.push(i); } });
  while (queue.length) {
    const i = queue.shift()!;
    const x = i % GW, y = Math.floor(i / GW);
    // Water reaches `i` from above, or from either side.
    for (const [nx, ny] of [[x, y - 1], [x - 1, y], [x + 1, y]]) {
      if (nx < 0 || ny < 0 || nx >= GW) continue;
      const k = ny * GW + nx;
      if (seen[k] || grid[k] === ROCK) continue;
      seen[k] = true;
      queue.push(k);
    }
  }
  return starts.map((s) => seen[s]);
}

/** A level whose water can always be dug through to the drain. */
export function makeLevel(rng: Rng, d: number): WaterLevel {
  for (let attempt = 0; ; attempt++) {
    const grid = new Uint8Array(GW * GH).fill(DIRT);
    const drain = new Array(GW * GH).fill(false);
    const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < GW && y < GH) grid[y * GW + x] = v; };
    // Reservoir near the top.
    const rw = 7 + rng.int(0, 3), rh = 5;
    const rx = rng.int(1, GW - rw - 1), ry = 2;
    // A rock cup holds it on the sides and keeps it from flowing up and around.
    for (let y = ry - 1; y <= ry + rh; y++) { set(rx - 1, y, ROCK); set(rx + rw, y, ROCK); }
    for (let x = rx - 1; x <= rx + rw; x++) set(x, ry - 1, ROCK);
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) set(x, y, WATER);
    // The drain at the bottom, far from the reservoir on harder levels.
    const drainW = 4;
    const far = rng.chance(0.3 + 0.6 * d);
    const centre = rx + rw / 2;
    let drainX = rng.int(1, GW - drainW - 1);
    if (far) drainX = centre < GW / 2 ? rng.int(GW - drainW - 7, GW - drainW - 1) : rng.int(1, 6);
    for (let x = drainX; x < drainX + drainW; x++) {
      set(x, GH - 1, EMPTY); set(x, GH - 2, EMPTY);
      drain[(GH - 1) * GW + x] = true;
    }
    // Rock around the drain so it reads as a pipe.
    for (let y = GH - 4; y < GH; y++) { set(drainX - 1, y, ROCK); set(drainX + drainW, y, ROCK); }
    // Rock ledges in between.
    const ledges = 2 + Math.round(d * 6) + rng.int(0, 1);
    for (let k = 0; k < ledges; k++) {
      const w = rng.int(5, 9 + Math.round(d * 8)), hgt = rng.int(1, 2);
      const x0 = rng.int(-2, GW - w + 2), y0 = rng.int(ry + rh + 3, GH - 7);
      for (let y = y0; y < y0 + hgt; y++) for (let x = x0; x < x0 + w; x++) set(x, y, ROCK);
      // Some ledges get a lip that turns the water back.
      if (rng.chance(0.25 + 0.4 * d)) set(rng.chance(0.5) ? x0 : x0 + w - 1, y0 - 1, ROCK);
    }
    // Pockets of rock scattered in the dirt.
    for (let k = 0; k < 6 + Math.round(d * 10); k++) {
      const x = rng.int(0, GW - 1), y = rng.int(ry + rh + 2, GH - 5);
      set(x, y, ROCK); if (rng.chance(0.5)) set(x + 1, y, ROCK);
    }
    // Re-open the reservoir if a ledge landed on it.
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) set(x, y, WATER);
    const waterCells = [...grid.keys()].filter((i) => grid[i] === WATER);
    const ok = reachesDrain(grid, drain, waterCells);
    if (ok.filter(Boolean).length < waterCells.length * 0.9 && attempt < 60) continue;
    const water = waterCells.length;
    return { grid, drain, drainX, drainW, water, target: Math.ceil(water * (0.45 + 0.25 * d)) };
  }
}

/** One step of the water: falls, slides down diagonally, or spreads sideways. Returns the drops drained. */
export function stepWater(grid: Uint8Array, drain: boolean[], rnd: () => number): number {
  let drained = 0;
  const moved = new Uint8Array(GW * GH);
  for (let y = GH - 1; y >= 0; y--) {
    // Alternate the sweep direction so the water does not lean to one side.
    const ltr = rnd() < 0.5;
    for (let k = 0; k < GW; k++) {
      const x = ltr ? k : GW - 1 - k;
      const i = y * GW + x;
      if (grid[i] !== WATER || moved[i]) continue;
      if (drain[i]) { grid[i] = EMPTY; drained++; continue; }
      const free = (nx: number, ny: number) => nx >= 0 && nx < GW && ny < GH && ny >= 0 && grid[ny * GW + nx] === EMPTY;
      const go = (nx: number, ny: number) => { grid[i] = EMPTY; grid[ny * GW + nx] = WATER; moved[ny * GW + nx] = 1; };
      if (free(x, y + 1)) { go(x, y + 1); continue; }
      const s = rnd() < 0.5 ? 1 : -1;
      if (free(x + s, y + 1) && free(x + s, y)) { go(x + s, y + 1); continue; }
      if (free(x - s, y + 1) && free(x - s, y)) { go(x - s, y + 1); continue; }
      if (free(x + s, y)) { go(x + s, y); continue; }
      if (free(x - s, y)) go(x - s, y);
    }
  }
  return drained;
}

const game: GameDef = {
  id: 'water-dig',
  icon: '💧',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Dig the Water', desc: 'Dig a path through the dirt so the water reaches the pipe', help: 'Drag your finger over the brown dirt to dig it away. The water flows down and spreads through the tunnels you open; rock cannot be dug.\nGet enough water into the pipe at the bottom to finish the level. If too much gets stuck where it cannot reach the pipe, try again.', status: 'Water: {a}/{b}', lost: 'Not enough water can reach the pipe' },
    es: { name: 'Lleva el agua', desc: 'Excava un camino en la tierra para que el agua llegue al tubo', help: 'Pasa el dedo sobre la tierra café para excavarla. El agua cae y corre por los túneles que abres; la roca no se puede excavar.\nHaz que llegue suficiente agua al tubo de abajo para superar el nivel. Si se queda atrapada demasiada agua donde no puede llegar al tubo, inténtalo de nuevo.', status: 'Agua: {a}/{b}', lost: 'Ya no puede llegar suficiente agua al tubo' },
    fr: { name: 'Guide l’eau', desc: 'Creusez la terre pour que l’eau arrive au tuyau', help: 'Passez le doigt sur la terre marron pour la creuser. L’eau tombe et coule dans les tunnels que vous ouvrez ; la roche ne se creuse pas.\nFaites arriver assez d’eau dans le tuyau du bas pour réussir le niveau. Si trop d’eau reste coincée là où elle ne peut plus atteindre le tuyau, réessayez.', status: 'Eau : {a}/{b}', lost: 'Il n’y a plus assez d’eau qui peut atteindre le tuyau' },
    pt: { name: 'Leve a água', desc: 'Cave um caminho na terra para a água chegar ao cano', help: 'Passe o dedo sobre a terra marrom para cavá-la. A água cai e corre pelos túneis que você abre; a rocha não pode ser cavada.\nFaça chegar água suficiente ao cano lá embaixo para passar de nível. Se muita água ficar presa onde não chega ao cano, tente de novo.', status: 'Água: {a}/{b}', lost: 'Já não chega água suficiente ao cano' },
  },
  start(ctx) {
    const level = makeLevel(ctx.rng, ctx.difficulty.d);
    const { grid, drain, drainX, drainW, target } = level;
    const { canvas, g, W, H } = fitCanvas(ctx.root, GW / (GH + 3));
    const cs = W / GW;
    const top = H - GH * cs;
    let drained = 0;
    let over = false;
    let acc = 0, checkIn = 1.5;
    const rnd = () => Math.random();

    // Fixed speckles so the dirt has some texture.
    const speck = Array.from({ length: GW * GH }, (_, i) => ((i * 2654435761) >>> 0) % 7);

    const dig = (px: number, py: number) => {
      const cx = px / cs, cy = (py - top) / cs;
      const r = 1.7;
      let any = false;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
        if (grid[y * GW + x] === DIRT) { grid[y * GW + x] = EMPTY; any = true; }
      }
      return any;
    };
    let last: { x: number; y: number } | null = null;
    canvas.style.touchAction = 'none';
    const digTo = (p: { x: number; y: number }) => {
      if (over) return;
      // Fill the gaps of fast swipes.
      const from = last ?? p;
      const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (cs * 0.6)));
      let any = false;
      for (let k = 1; k <= steps; k++) any = dig(from.x + ((p.x - from.x) * k) / steps, from.y + ((p.y - from.y) * k) / steps) || any;
      if (any && Math.random() < 0.3) ctx.sfx('tap');
      last = p;
    };
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { last = null; digTo(canvasPoint(canvas, W, H, e)); });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (last) digTo(canvasPoint(canvas, W, H, e)); });
    ctx.listen(window, 'pointerup', () => { last = null; });

    ctx.loop((dt) => {
      if (!over) {
        acc += dt;
        // A fixed number of water steps per second, whatever the frame rate.
        while (acc > 1 / 50) {
          acc -= 1 / 50;
          const n = stepWater(grid, drain, rnd);
          if (n) { drained += n; if (Math.random() < 0.3) ctx.sfx('pop'); }
        }
        if (drained >= target) {
          over = true;
          ctx.timeout(700, () => ctx.win({ text: ctx.t('status', { a: drained, b: target }) }));
        }
        checkIn -= dt;
        if (!over && checkIn <= 0) {
          checkIn = 1;
          const waterCells = [...grid.keys()].filter((i) => grid[i] === WATER);
          const can = reachesDrain(grid, drain, waterCells).filter(Boolean).length;
          if (drained + can < target) {
            over = true;
            ctx.timeout(600, () => ctx.gameOver({ text: ctx.t('lost') }));
          }
        }
      }

      g.clearRect(0, 0, W, H);
      g.fillStyle = '#1b2533';
      g.fillRect(0, top, W, GH * cs);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const v = grid[y * GW + x];
        if (v === EMPTY) continue;
        g.fillStyle = v === DIRT ? (speck[y * GW + x] ? '#9a6a3f' : '#93653b') : v === ROCK ? '#6f7783' : '#3fa9f5';
        g.fillRect(x * cs, top + y * cs, cs + 0.5, cs + 0.5);
        if (v === ROCK) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x * cs, top + y * cs, cs, 2); }
      }
      // The pipe opening under the drain.
      g.fillStyle = '#0b1420';
      g.fillRect(drainX * cs, H - cs, drainW * cs, cs);
      g.fillStyle = '#ffc857';
      g.fillRect(drainX * cs - cs, H - cs * 4, cs, cs * 4);
      g.fillRect((drainX + drainW) * cs, H - cs * 4, cs, cs * 4);
      g.fillRect(drainX * cs - cs * 1.4, H - cs * 4.3, cs * 1.8, cs * 0.6);
      g.fillRect((drainX + drainW) * cs - cs * 0.4, H - cs * 4.3, cs * 1.8, cs * 0.6);
      g.fillStyle = '#3fa9f5';
      g.fillRect(drainX * cs, H - cs * Math.min(1, drained / target), drainW * cs, cs * Math.min(1, drained / target));
      // Fill gauge along the top.
      g.fillStyle = 'rgba(127,127,127,.3)';
      g.fillRect(8, 6, W - 16, 6);
      g.fillStyle = '#3fa9f5';
      g.fillRect(8, 6, (W - 16) * Math.min(1, drained / target), 6);
      ctx.setInfo(ctx.t('status', { a: Math.min(drained, target), b: target }));
    });
  },
};

export default game;

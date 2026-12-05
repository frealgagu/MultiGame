import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { COLORS, cssVar } from './shared';

const COLS = 10;

/** Grid of bubbles: rows of COLS cells, -1 when empty. Odd rows (counting `shift`) sit half a bubble to the right. */
export interface BubbleGrid { rows: number[][]; shift: number }

export const isOffset = (grid: BubbleGrid, r: number) => (r + grid.shift) % 2 === 1;

export function neighbors(grid: BubbleGrid, r: number, c: number): [number, number][] {
  const off = isOffset(grid, r);
  const out: [number, number][] = [[r, c - 1], [r, c + 1]];
  for (const dr of [-1, 1]) {
    if (off) out.push([r + dr, c], [r + dr, c + 1]);
    else out.push([r + dr, c - 1], [r + dr, c]);
  }
  return out.filter(([y, x]) => y >= 0 && x >= 0 && x < COLS);
}

const at = (grid: BubbleGrid, r: number, c: number) => grid.rows[r]?.[c] ?? -1;

/** Same-colored bubbles connected to (r, c). */
export function cluster(grid: BubbleGrid, r: number, c: number): [number, number][] {
  const color = at(grid, r, c);
  const seen = new Set([`${r},${c}`]);
  const out: [number, number][] = [[r, c]];
  for (let i = 0; i < out.length; i++) {
    for (const [y, x] of neighbors(grid, ...out[i])) {
      if (seen.has(`${y},${x}`) || at(grid, y, x) !== color) continue;
      seen.add(`${y},${x}`);
      out.push([y, x]);
    }
  }
  return out;
}

/** Bubbles no longer hanging from the top row. */
export function floating(grid: BubbleGrid): [number, number][] {
  const seen = new Set<string>();
  const stack: [number, number][] = [];
  grid.rows[0]?.forEach((v, c) => { if (v >= 0) { seen.add(`0,${c}`); stack.push([0, c]); } });
  while (stack.length) {
    const [r, c] = stack.pop()!;
    for (const [y, x] of neighbors(grid, r, c)) {
      if (seen.has(`${y},${x}`) || at(grid, y, x) < 0) continue;
      seen.add(`${y},${x}`);
      stack.push([y, x]);
    }
  }
  const out: [number, number][] = [];
  grid.rows.forEach((row, r) => row.forEach((v, c) => { if (v >= 0 && !seen.has(`${r},${c}`)) out.push([r, c]); }));
  return out;
}

const game: GameDef = {
  id: 'bubbles',
  icon: '🫧',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Bubble Shooter', desc: 'Aim, shoot and pop groups of three bubbles', help: 'Drag to aim and let go to shoot; the bubble bounces off the sides. Tap the bubble below to swap it with the next one.\nJoin three or more bubbles of the same color to pop them; the ones left hanging fall too and give more points.\nEvery few shots the ceiling comes down a row. If the bubbles reach the line, the game is over.', status: 'Score: {s} · Shots before a new row: {n}' },
    es: { name: 'Burbujas', desc: 'Apunta, dispara y revienta grupos de tres', help: 'Arrastra para apuntar y suelta para disparar; la burbuja rebota en los lados. Toca la burbuja de abajo para cambiarla por la siguiente.\nJunta tres o más burbujas del mismo color para reventarlas; las que quedan colgando también caen y dan más puntos.\nCada pocos disparos el techo baja una fila. Si las burbujas llegan a la línea, se acaba la partida.', status: 'Puntos: {s} · Disparos antes de otra fila: {n}' },
    fr: { name: 'Bulles', desc: 'Visez, tirez et éclatez des groupes de trois', help: 'Glissez pour viser et relâchez pour tirer ; la bulle rebondit sur les côtés. Touchez la bulle du bas pour l’échanger avec la suivante.\nRéunissez trois bulles ou plus de la même couleur pour les éclater ; celles qui restent suspendues tombent aussi et rapportent plus.\nTous les quelques tirs, le plafond descend d’une rangée. Si les bulles atteignent la ligne, la partie est finie.', status: 'Score : {s} · Tirs avant une rangée : {n}' },
    pt: { name: 'Bolhas', desc: 'Mire, atire e estoure grupos de três', help: 'Arraste para mirar e solte para atirar; a bolha quica nas laterais. Toque na bolha de baixo para trocá-la pela próxima.\nJunte três ou mais bolhas da mesma cor para estourá-las; as que ficam penduradas também caem e dão mais pontos.\nA cada poucos tiros o teto desce uma fileira. Se as bolhas chegarem à linha, o jogo acaba.', status: 'Pontos: {s} · Tiros antes de outra fileira: {n}' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const D = W / (COLS + 0.5);
    const BR = D / 2;
    const rowH = D * 0.866;
    const top = 4;
    const deadline = H - 96;
    const shooter = { x: W / 2, y: H - 46 };
    const palette = [COLORS[0], COLORS[1], COLORS[2], COLORS[3], COLORS[4], COLORS[7]];
    let score = 0;
    let shots = 0;
    const colorsNow = () => (score < 1500 ? 4 : score < 5000 ? 5 : 6);
    const perRow = () => (score < 2000 ? 7 : score < 6000 ? 6 : 5);

    const grid: BubbleGrid = { rows: [], shift: 0 };
    const randomRow = () => Array.from({ length: COLS }, () => ctx.rng.int(0, colorsNow() - 1));
    for (let r = 0; r < 6; r++) grid.rows.push(randomRow());

    const center = (r: number, c: number) => ({ x: BR + c * D + (isOffset(grid, r) ? BR : 0), y: top + BR + r * rowH });
    const present = () => {
      const s = new Set<number>();
      grid.rows.forEach((row) => row.forEach((v) => v >= 0 && s.add(v)));
      return [...s];
    };
    const pickColor = () => {
      const p = present();
      return p.length ? ctx.rng.pick(p) : ctx.rng.int(0, colorsNow() - 1);
    };
    let current = pickColor(), next = pickColor();
    let aim = -Math.PI / 2;
    let aiming = false;
    let shot: { x: number; y: number; vx: number; vy: number; color: number } | null = null;
    let falling: { x: number; y: number; vy: number; color: number }[] = [];
    let over = false;

    const setAim = (p: { x: number; y: number }) => {
      const a = Math.atan2(p.y - shooter.y, p.x - shooter.x);
      aim = Math.max(-Math.PI + 0.12, Math.min(-0.12, a > Math.PI / 2 ? -Math.PI + 0.12 : a));
    };
    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (over || shot) return;
      const p = canvasPoint(canvas, W, H, e);
      if (Math.hypot(p.x - shooter.x, p.y - shooter.y) < BR * 1.6) { [current, next] = [next, current]; ctx.sfx('tap'); return; }
      aiming = true;
      setAim(p);
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (aiming) setAim(canvasPoint(canvas, W, H, e)); });
    const fire = () => {
      if (!aiming || shot || over) return;
      aiming = false;
      const speed = 950;
      shot = { x: shooter.x, y: shooter.y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, color: current };
      current = next;
      next = pickColor();
      ctx.sfx('move');
    };
    ctx.listen(canvas, 'pointerup', fire);
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') aim = Math.max(-Math.PI + 0.12, aim - 0.05);
      else if (e.key === 'ArrowRight') aim = Math.min(-0.12, aim + 0.05);
      else if (e.key === ' ' || e.key === 'ArrowUp') { aiming = true; fire(); }
    });

    const land = (r: number, c: number, color: number) => {
      while (grid.rows.length <= r) grid.rows.push(new Array(COLS).fill(-1));
      grid.rows[r][c] = color;
      const group = cluster(grid, r, c);
      if (group.length >= 3) {
        group.forEach(([y, x]) => { const p = center(y, x); falling.push({ ...p, vy: -120, color }); grid.rows[y][x] = -1; });
        const loose = floating(grid);
        loose.forEach(([y, x]) => { const p = center(y, x); falling.push({ ...p, vy: 0, color: grid.rows[y][x] }); grid.rows[y][x] = -1; });
        score += group.length * 10 + loose.length * 20 * Math.max(1, loose.length - 2);
        ctx.sfx(loose.length ? 'win' : 'pop');
      } else ctx.sfx('tap');
      while (grid.rows.length && grid.rows[grid.rows.length - 1].every((v) => v < 0)) grid.rows.pop();
      shots++;
      if (shots >= perRow()) {
        shots = 0;
        grid.shift ^= 1;
        grid.rows.unshift(randomRow());
      }
      if (!grid.rows.length) { score += 1000; for (let k = 0; k < 4; k++) grid.rows.push(randomRow()); }
      if (!present().includes(current)) current = pickColor();
      if (!present().includes(next)) next = pickColor();
      const lowest = grid.rows.length - 1;
      if (lowest >= 0 && center(lowest, 0).y + BR > deadline) {
        over = true;
        ctx.sfx('lose');
        ctx.timeout(500, () => ctx.gameOver({ score }));
      }
    };

    /** Empty cell nearest to (x, y) among the free neighbors of the bubble hit (or the top row). */
    const snap = (x: number, y: number, hit: [number, number] | null): [number, number] => {
      const options: [number, number][] = hit
        ? neighbors(grid, ...hit).filter(([r, c]) => at(grid, r, c) < 0)
        : Array.from({ length: COLS }, (_, c) => [0, c] as [number, number]).filter(([r, c]) => at(grid, r, c) < 0);
      if (!options.length) {
        const r = Math.max(0, Math.round((y - top - BR) / rowH));
        return [r, Math.max(0, Math.min(COLS - 1, Math.round((x - BR - (isOffset(grid, r) ? BR : 0)) / D)))];
      }
      let best = options[0], bd = Infinity;
      for (const o of options) {
        const p = center(...o);
        const dd = Math.hypot(p.x - x, p.y - y);
        if (dd < bd) { bd = dd; best = o; }
      }
      return best;
    };

    const drawBubble = (x: number, y: number, color: number, r = BR - 1) => {
      g.fillStyle = palette[color];
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, Math.PI * 2); g.fill();
    };

    ctx.loop((dt) => {
      if (shot) {
        const steps = 6;
        for (let s = 0; s < steps && shot; s++) {
          shot.x += (shot.vx * dt) / steps;
          shot.y += (shot.vy * dt) / steps;
          if (shot.x < BR) { shot.x = BR; shot.vx = Math.abs(shot.vx); }
          if (shot.x > W - BR) { shot.x = W - BR; shot.vx = -Math.abs(shot.vx); }
          let hit: [number, number] | null = null;
          grid.rows.forEach((row, r) => row.forEach((v, c) => {
            if (v < 0 || hit) return;
            const p = center(r, c);
            if (Math.hypot(p.x - shot!.x, p.y - shot!.y) < D * 0.82) hit = [r, c];
          }));
          if (hit || shot.y <= top + BR) {
            const [r, c] = snap(shot.x, shot.y, hit);
            const color = shot.color;
            shot = null;
            land(r, c, color);
          }
        }
      }
      falling.forEach((f) => { f.vy += 1400 * dt; f.y += f.vy * dt; });
      falling = falling.filter((f) => f.y < H + BR);

      g.clearRect(0, 0, W, H);
      g.strokeStyle = cssVar('--bad');
      g.globalAlpha = 0.5;
      g.setLineDash([8, 8]);
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, deadline); g.lineTo(W, deadline); g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      grid.rows.forEach((row, r) => row.forEach((v, c) => { if (v >= 0) { const p = center(r, c); drawBubble(p.x, p.y, v); } }));
      falling.forEach((f) => drawBubble(f.x, f.y, f.color));
      if (!shot && !over) {
        // Aiming guide, with one bounce off the side.
        g.fillStyle = cssVar('--muted');
        let x = shooter.x, y = shooter.y, vx = Math.cos(aim), vy = Math.sin(aim);
        for (let k = 1; k < 26 && y > top; k++) {
          x += vx * 16; y += vy * 16;
          if (x < BR || x > W - BR) vx = -vx;
          g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
        }
      }
      if (shot) drawBubble(shot.x, shot.y, shot.color);
      else drawBubble(shooter.x, shooter.y, current);
      drawBubble(shooter.x + 56, shooter.y + 14, next, BR * 0.6);
      ctx.setInfo(ctx.t('status', { s: score, n: perRow() - shots }));
    });
  },
};

export default game;

import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';
import { cssVar } from './shared';

export const FRUITS = ['🍒', '🍓', '🍇', '🍊', '🍋', '🍎', '🍐', '🍑', '🍍', '🍈', '🍉'];
const COLORS = ['#e8364f', '#ff5c6c', '#8e5ad6', '#ff9f43', '#ffd84d', '#e8364f', '#a6d64c', '#ffb38a', '#f5c542', '#9ad66b', '#3ddc97'];
export const RADII = [13, 18, 23, 29, 35, 42, 50, 58, 67, 77, 88];
/** Points for making each kind of fruit. */
export const POINTS = RADII.map((_, k) => ((k + 1) * (k + 2)) / 2);

interface Fruit { x: number; y: number; vx: number; vy: number; k: number; born: number; id: number }

/** Pushes two overlapping balls apart (by mass) and damps their approach speed. Returns true if they touched. */
export function separate(a: Fruit, b: Fruit): boolean {
  const ra = RADII[a.k], rb = RADII[b.k];
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.01;
  const overlap = ra + rb - d;
  if (overlap <= 0) return false;
  const nx = dx / d, ny = dy / d;
  const ma = ra * ra, mb = rb * rb;
  const wa = mb / (ma + mb), wb = ma / (ma + mb);
  a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
  b.x += nx * overlap * wb; b.y += ny * overlap * wb;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const j = -1.2 * rel;
    a.vx -= nx * j * wa; a.vy -= ny * j * wa;
    b.vx += nx * j * wb; b.vy += ny * j * wb;
  }
  return true;
}

const game: GameDef = {
  id: 'merge-fruits',
  icon: '🍉',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Fruit Merge', desc: 'Drop fruits and join equal ones to grow them', help: 'Drag to move the fruit at the top and let go to drop it. When two equal fruits touch, they join into the next, bigger fruit and you score points.\nThe order goes from cherry to watermelon. If the fruits pile up above the line, the game is over.', status: 'Score: {s}', next: 'Next' },
    es: { name: 'Unir frutas', desc: 'Suelta frutas y junta las iguales para que crezcan', help: 'Arrastra para mover la fruta de arriba y suelta para dejarla caer. Cuando dos frutas iguales se tocan, se unen en la siguiente fruta, más grande, y ganas puntos.\nEl orden va de la cereza a la sandía. Si las frutas se amontonan por encima de la línea, se acaba la partida.', status: 'Puntos: {s}', next: 'Siguiente' },
    fr: { name: 'Fusion de fruits', desc: 'Lâchez des fruits et réunissez les pareils pour les faire grandir', help: 'Glissez pour déplacer le fruit du haut et relâchez pour le lâcher. Quand deux fruits pareils se touchent, ils s’unissent en un fruit plus gros et vous marquez des points.\nL’ordre va de la cerise à la pastèque. Si les fruits s’empilent au-dessus de la ligne, la partie est finie.', status: 'Score : {s}', next: 'Suivant' },
    pt: { name: 'Junte as frutas', desc: 'Solte frutas e junte as iguais para crescerem', help: 'Arraste para mover a fruta de cima e solte para deixá-la cair. Quando duas frutas iguais se tocam, elas se juntam na próxima fruta, maior, e você ganha pontos.\nA ordem vai da cereja à melancia. Se as frutas se amontoarem acima da linha, o jogo acaba.', status: 'Pontos: {s}', next: 'Próxima' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.68);
    const left = 14, right = W - 14, floor = H - 10, dropY = 70, line = 110;
    let fruits: Fruit[] = [];
    let score = 0;
    let ids = 0;
    let time = 0;
    let aimX = W / 2;
    let current = ctx.rng.int(0, 2), next = ctx.rng.int(0, 3);
    let cooldown = 0;
    let danger = 0;
    let over = false;

    const drop = () => {
      if (cooldown > 0 || over) return;
      const r = RADII[current];
      fruits.push({ x: Math.max(left + r, Math.min(right - r, aimX)), y: dropY, vx: 0, vy: 0, k: current, born: time, id: ids++ });
      current = next;
      next = ctx.rng.int(0, 4);
      cooldown = 0.45;
      ctx.sfx('tap');
    };
    canvas.style.touchAction = 'none';
    let down = false;
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { down = true; aimX = canvasPoint(canvas, W, H, e).x; });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { aimX = canvasPoint(canvas, W, H, e).x; });
    ctx.listen(window, 'pointerup', () => { if (down) { down = false; drop(); } });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') aimX -= 14;
      else if (e.key === 'ArrowRight') aimX += 14;
      else if (e.key === ' ' || e.key === 'ArrowDown') drop();
    });

    const physics = (dt: number) => {
      for (const f of fruits) {
        f.vy += 1500 * dt;
        f.vx *= 0.995;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }
      for (let it = 0; it < 4; it++) {
        const merged = new Set<Fruit>();
        for (let i = 0; i < fruits.length; i++) for (let j = i + 1; j < fruits.length; j++) {
          const a = fruits[i], b = fruits[j];
          if (merged.has(a) || merged.has(b)) continue;
          const touch = separate(a, b);
          if (touch && a.k === b.k) {
            merged.add(a); merged.add(b);
            const k = a.k + 1;
            // Two watermelons simply vanish, with a big bonus.
            if (k < RADII.length) fruits.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy), k, born: time, id: ids++ });
            score += POINTS[Math.min(k, RADII.length - 1)] * (k < RADII.length ? 1 : 2);
            ctx.sfx(k >= 6 ? 'win' : 'pop');
          }
        }
        if (merged.size) fruits = fruits.filter((f) => !merged.has(f));
        for (const f of fruits) {
          const r = RADII[f.k];
          if (f.x < left + r) { f.x = left + r; f.vx = Math.abs(f.vx) * 0.3; }
          if (f.x > right - r) { f.x = right - r; f.vx = -Math.abs(f.vx) * 0.3; }
          if (f.y > floor - r) { f.y = floor - r; f.vy = -Math.abs(f.vy) * 0.2; f.vx *= 0.9; }
        }
      }
    };

    ctx.loop((dt) => {
      time += dt;
      cooldown -= dt;
      if (!over) {
        for (let s = 0; s < 3; s++) physics(dt / 3);
        // Settled fruit above the line for a while ends the game.
        const high = fruits.some((f) => time - f.born > 1.2 && f.y - RADII[f.k] < line && Math.abs(f.vy) < 80);
        danger = high ? danger + dt : Math.max(0, danger - dt);
        if (danger > 2) { over = true; ctx.gameOver({ score }); }
      }

      g.clearRect(0, 0, W, H);
      g.fillStyle = cssVar('--panel');
      g.beginPath(); g.roundRect(left - 4, line - 30, right - left + 8, floor - line + 34, 14); g.fill();
      g.strokeStyle = danger > 0 ? cssVar('--bad') : cssVar('--line');
      g.globalAlpha = danger > 0 ? 0.5 + 0.5 * Math.abs(Math.sin(time * 8)) : 1;
      g.setLineDash([8, 8]);
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(left, line); g.lineTo(right, line); g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      const drawFruit = (x: number, y: number, k: number, scale = 1) => {
        const r = RADII[k] * scale;
        g.fillStyle = COLORS[k];
        g.globalAlpha = 0.35;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        g.font = `${r * 1.45}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(FRUITS[k], x, y + r * 0.08);
      };
      if (!over) {
        const r = RADII[current];
        const x = Math.max(left + r, Math.min(right - r, aimX));
        g.strokeStyle = cssVar('--muted');
        g.globalAlpha = 0.4;
        g.beginPath(); g.moveTo(x, dropY); g.lineTo(x, floor); g.stroke();
        g.globalAlpha = cooldown > 0 ? 0.4 : 1;
        drawFruit(x, dropY - 20, current);
        g.globalAlpha = 1;
      }
      for (const f of fruits) drawFruit(f.x, f.y, f.k);
      g.fillStyle = cssVar('--muted');
      g.font = '600 13px sans-serif';
      g.textAlign = 'right';
      g.textBaseline = 'alphabetic';
      g.fillText(ctx.t('next'), W - 50, 24);
      drawFruit(W - 30, 22, next, 0.55);
      g.textBaseline = 'alphabetic';
      ctx.setInfo(ctx.t('status', { s: score }));
    });
  },
};

export default game;

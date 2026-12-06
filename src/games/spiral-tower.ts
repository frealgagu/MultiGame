import { fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 620;
export const SECTORS = 12;
const STEP = (Math.PI * 2) / SECTORS;
const GAP_Y = 120;
const RX = 130, RY = 34, THICK = 16;
const BALL_R = 13;
const GRAVITY = 1700, BOUNCE = 640;
/** Each floor: one value per sector. */
export const HOLE = 0, SOLID = 1, RED = 2;

/** Floors from top to bottom; the last one is the finish and is all solid. */
export function makeTower(rng: Rng, d: number): number[][] {
  const count = Math.round(8 + d * 18);
  const floors: number[][] = [];
  for (let f = 0; f < count; f++) {
    const floor = new Array(SECTORS).fill(SOLID);
    const holeSize = d < 0.3 ? 3 : d < 0.7 ? 2 : rng.int(1, 2);
    const at = rng.int(0, SECTORS - 1);
    for (let k = 0; k < holeSize; k++) floor[(at + k) % SECTORS] = HOLE;
    if (f > 0) {
      const reds = Math.round(d * 4 + rng.next() * d * 2);
      for (let k = 0; k < reds; k++) {
        const i = rng.int(0, SECTORS - 1);
        if (floor[i] === SOLID) floor[i] = RED;
      }
    }
    floors.push(floor);
  }
  floors.push(new Array(SECTORS).fill(SOLID));
  // Falling through a hole never lands straight on red: that would be a trap with no way out.
  for (let f = 0; f + 1 < floors.length; f++) floors[f].forEach((v, k) => { if (v === HOLE && floors[f + 1][k] === RED) floors[f + 1][k] = SOLID; });
  return floors;
}

/** Which sector of a floor is under the ball (at the front) when the tower has turned by `turn`. */
export function frontSector(turn: number): number {
  const a = (((Math.PI / 2 - turn) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(a / STEP) % SECTORS;
}

const SHADES = ['#ff7eb6', '#7c9cff', '#5fd3a6', '#ffb84d', '#b48cff'];

const game: GameDef = {
  id: 'spiral-tower',
  icon: '🌀',
  category: 'arcade',
  mode: 'levels',
  generator: 2,
  strings: {
    en: { name: 'Spiral Tower', desc: 'Turn the tower so the bouncing ball drops through the gaps', help: 'The ball bounces on the floors of the tower. Drag left and right to turn the tower and put a gap under the ball so it drops to the next floor.\nNever let the ball land on a red part. Reach the bottom of the tower to finish the level.', status: 'Floors: {a}/{b}', lost: 'The ball hit a red part' },
    es: { name: 'Torre en espiral', desc: 'Gira la torre para que la bola que rebota caiga por los huecos', help: 'La bola rebota sobre los pisos de la torre. Arrastra a izquierda y derecha para girar la torre y poner un hueco bajo la bola, para que caiga al piso siguiente.\nNunca dejes que la bola caiga sobre una parte roja. Llega al fondo de la torre para superar el nivel.', status: 'Pisos: {a}/{b}', lost: 'La bola tocó una parte roja' },
    fr: { name: 'Tour en spirale', desc: 'Tournez la tour pour que la balle qui rebondit tombe dans les trous', help: 'La balle rebondit sur les étages de la tour. Faites glisser à gauche et à droite pour tourner la tour et placer un trou sous la balle, pour qu’elle tombe à l’étage suivant.\nNe laissez jamais la balle tomber sur une partie rouge. Atteignez le bas de la tour pour réussir le niveau.', status: 'Étages : {a}/{b}', lost: 'La balle a touché une partie rouge' },
    pt: { name: 'Torre em espiral', desc: 'Gire a torre para que a bola que quica caia pelos buracos', help: 'A bola quica nos andares da torre. Arraste para a esquerda e para a direita para girar a torre e colocar um buraco embaixo da bola, para que ela caia para o andar seguinte.\nNunca deixe a bola cair em uma parte vermelha. Chegue ao fundo da torre para passar de nível.', status: 'Andares: {a}/{b}', lost: 'A bola tocou uma parte vermelha' },
  },
  start(ctx) {
    const floors = makeTower(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    const color = SHADES[ctx.level % SHADES.length];
    // The first floor's hole starts away from the ball.
    let turn = (frontSector(0) - floors[0].findIndex((v) => v === HOLE) + SECTORS / 2) * STEP;
    let ballY = -80, vy = 0, passed = 0, cam = -200, over = false, squash = 0;
    const broken: { f: number; t: number }[] = [];
    const floorY = (f: number) => f * GAP_Y;

    let dragX: number | null = null;
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { dragX = e.clientX; });
    ctx.listen(window, 'pointermove', (e: PointerEvent) => {
      if (dragX === null || over) return;
      const w = canvas.getBoundingClientRect().width || W;
      turn += ((e.clientX - dragX) / w) * Math.PI * 1.6;
      dragX = e.clientX;
    });
    ctx.listen(window, 'pointerup', () => (dragX = null));
    const keys = new Set<string>();
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => keys.add(e.key));
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));

    ctx.loop((dt) => {
      if (keys.has('ArrowLeft')) turn -= dt * 4;
      if (keys.has('ArrowRight')) turn += dt * 4;
      if (!over) {
        vy += GRAVITY * dt;
        const prev = ballY;
        ballY += vy * dt;
        // The surface the ball lands on is the front edge of the next floor.
        const f = passed;
        const surface = floorY(f) + RY - BALL_R;
        if (prev <= surface && ballY >= surface && vy > 0) {
          const kind = floors[f][frontSector(turn)];
          if (f === floors.length - 1) {
            over = true; ballY = surface; squash = 1;
            ctx.sfx('win');
            ctx.timeout(600, () => ctx.win());
          } else if (kind === HOLE) {
            passed++;
            broken.push({ f, t: 0 });
            ctx.sfx('pop');
          } else if (kind === RED) {
            over = true; ballY = surface; squash = 1;
            ctx.sfx('bad'); ctx.vibrate(150);
            ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('lost') }));
          } else {
            ballY = surface; vy = -BOUNCE; squash = 1;
            ctx.sfx('tap');
          }
        }
      }
      squash = Math.max(0, squash - dt * 5);
      cam += (ballY - 200 - cam) * Math.min(1, dt * 5);
      broken.forEach((b) => (b.t += dt));

      g.fillStyle = '#1b1e2e';
      g.fillRect(0, 0, W, H);
      const drawFloor = (f: number, front: boolean) => {
        const y = floorY(f) - cam;
        if (y < -80 || y > H + 80) return;
        const br = broken.find((b) => b.f === f);
        if (br && br.t > 0.6) return;
        const fall = br ? br.t * 400 : 0;
        g.globalAlpha = br ? 1 - br.t / 0.6 : 1;
        for (let k = 0; k < SECTORS; k++) {
          const kind = floors[f][k];
          if (kind === HOLE) continue;
          const a0 = k * STEP + turn, a1 = a0 + STEP;
          const mid = Math.sin((a0 + a1) / 2);
          if ((mid > 0) !== front) continue;
          const base = kind === RED ? '#ff4d5e' : f === floors.length - 1 ? '#3ddc84' : color;
          // Side, then top.
          g.fillStyle = kind === RED ? '#b82b3a' : 'rgba(0,0,0,0.35)';
          g.beginPath();
          g.ellipse(W / 2, y + fall + THICK, RX, RY, 0, a0, a1);
          g.ellipse(W / 2, y + fall, RX, RY, 0, a1, a0, true);
          g.closePath(); g.fill();
          g.fillStyle = base;
          g.beginPath();
          g.moveTo(W / 2, y + fall);
          g.ellipse(W / 2, y + fall, RX, RY, 0, a0, a1);
          g.closePath(); g.fill();
        }
        g.globalAlpha = 1;
      };
      for (let f = floors.length - 1; f >= 0; f--) drawFloor(f, false);
      // Pillar, in front of the back half of the floors.
      g.fillStyle = '#e9e4f5';
      g.fillRect(W / 2 - 26, 0, 52, H);
      const by = ballY - cam;
      for (let f = floors.length - 1; f >= 0; f--) drawFloor(f, true);
      g.save();
      g.translate(W / 2, by);
      g.scale(1 + squash * 0.25, 1 - squash * 0.25);
      g.fillStyle = '#ffd23f';
      g.beginPath(); g.arc(0, 0, BALL_R, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath(); g.arc(-4, -4, 4, 0, Math.PI * 2); g.fill();
      g.restore();
      // Progress.
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(20, 16, W - 40, 8);
      g.fillStyle = '#3ddc84';
      g.fillRect(20, 16, ((W - 40) * passed) / (floors.length - 1), 8);
      ctx.setInfo(ctx.t('status', { a: passed, b: floors.length - 1 }));
    });
  },
};

export default game;

import { fitCanvas } from '../core/dom';
import type { Dir, GameDef } from '../core/types';
import { cssVar } from './shared';

const N = 17;

const game: GameDef = {
  id: 'snake',
  icon: '🐍',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Snake', desc: 'Eat, grow and do not bite yourself', help: 'Swipe or use the arrow keys to turn. Eat the apples to grow and score.\nDo not hit the walls or your own tail. The snake gets faster as it grows.' },
    es: { name: 'Serpiente', desc: 'Come, crece y no te muerdas', help: 'Desliza o usa las flechas para girar. Come manzanas para crecer y sumar puntos.\nNo choques con las paredes ni con tu propia cola. La serpiente acelera a medida que crece.' },
    fr: { name: 'Serpent', desc: 'Mangez, grandissez, ne vous mordez pas', help: 'Balayez ou utilisez les flèches pour tourner. Mangez les pommes pour grandir et marquer des points.\nNe touchez ni les murs ni votre queue. Le serpent accélère en grandissant.' },
    pt: { name: 'Cobrinha', desc: 'Coma, cresça e não se morda', help: 'Deslize ou use as setas para virar. Coma as maçãs para crescer e pontuar.\nNão bata nas paredes nem no próprio rabo. A cobra acelera conforme cresce.' },
  },
  start(ctx) {
    const { canvas, g, W } = fitCanvas(ctx.root, 1);
    const S = W / N;
    let snake = [{ x: 4, y: 8 }, { x: 3, y: 8 }, { x: 2, y: 8 }];
    let dir: Dir = 'right';
    const queue: Dir[] = [];
    let food = { x: 12, y: 8 };
    let score = 0, acc = 0, dead = false;
    const accent = cssVar('--cat-arcade'), panel = cssVar('--panel');
    const opposite: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
    const D: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

    const placeFood = () => {
      do food = { x: ctx.rng.int(0, N - 1), y: ctx.rng.int(0, N - 1) };
      while (snake.some((p) => p.x === food.x && p.y === food.y));
    };

    ctx.onDirection(canvas, (d) => {
      const last = queue[queue.length - 1] ?? dir;
      if (d !== last && d !== opposite[last] && queue.length < 3) queue.push(d);
    });

    const draw = () => {
      g.clearRect(0, 0, W, W);
      g.fillStyle = panel;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2 === 0) g.fillRect(x * S, y * S, S, S);
      g.font = `${S * 0.9}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🍎', food.x * S + S / 2, food.y * S + S / 2 + 1);
      snake.forEach((p, i) => {
        g.fillStyle = accent;
        g.globalAlpha = 1 - Math.min(0.5, i * 0.03);
        g.beginPath();
        g.roundRect(p.x * S + 1, p.y * S + 1, S - 2, S - 2, S * 0.3);
        g.fill();
      });
      g.globalAlpha = 1;
      ctx.setInfo(ctx.t('score', { n: score }));
    };

    ctx.loop((dt) => {
      if (dead) return;
      acc += dt;
      const interval = Math.max(0.06, 0.16 - score * 0.004);
      if (acc < interval) return;
      acc = 0;
      if (queue.length) dir = queue.shift()!;
      const head = { x: snake[0].x + D[dir][0], y: snake[0].y + D[dir][1] };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.slice(0, -1).some((p) => p.x === head.x && p.y === head.y)) {
        dead = true;
        ctx.gameOver({ score });
        return;
      }
      snake = [head, ...snake];
      if (head.x === food.x && head.y === food.y) {
        score++;
        ctx.sfx('pop');
        placeFood();
      } else snake.pop();
      draw();
    });
    draw();
  },
};

export default game;

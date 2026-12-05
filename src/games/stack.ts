import { fitCanvas } from '../core/dom';
import type { GameDef } from '../core/types';

const BH = 22;

const game: GameDef = {
  id: 'stack',
  icon: '🏗️',
  category: 'arcade',
  mode: 'score',
  strings: {
    en: { name: 'Stack', desc: 'Drop the sliding blocks to build a tall tower', help: 'A block slides back and forth. Tap to drop it on the tower.\nWhatever hangs over the edge is cut off, so the blocks get smaller. Perfect drops keep the full size. Miss completely and it is over.' },
    es: { name: 'Apila', desc: 'Suelta los bloques para construir una torre alta', help: 'Un bloque se desliza de lado a lado. Toca para soltarlo sobre la torre.\nLo que sobresale se corta, así que los bloques se hacen más pequeños. Los encajes perfectos conservan el tamaño. Si fallas del todo, se acaba.' },
    fr: { name: 'Empile', desc: 'Lâchez les blocs pour bâtir une haute tour', help: "Un bloc glisse d'un côté à l'autre. Touchez pour le lâcher sur la tour.\nCe qui dépasse est coupé, donc les blocs rétrécissent. Un lâcher parfait garde la taille. Si vous ratez complètement, c'est fini." },
    pt: { name: 'Empilhe', desc: 'Solte os blocos para construir uma torre alta', help: 'Um bloco desliza de um lado para o outro. Toque para soltá-lo na torre.\nO que sobra para fora é cortado, então os blocos ficam menores. Encaixes perfeitos mantêm o tamanho. Se errar totalmente, acabou.' },
  },
  start(ctx) {
    const { canvas, g, W, H } = fitCanvas(ctx.root, 0.62);
    const tower: { x: number; w: number; hue: number }[] = [{ x: W / 2 - 90, w: 180, hue: 200 }];
    let cur = { x: 0, w: 180, dir: 1, hue: 210 };
    let speed = 170, score = 0, camera = 0, over = false;
    const falling: { x: number; y: number; w: number; vy: number; hue: number }[] = [];

    const drop = () => {
      if (over) return;
      const top = tower[tower.length - 1];
      const left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w);
      const overlap = right - left;
      const y = H - 60 - tower.length * BH;
      if (overlap <= 0) {
        over = true;
        falling.push({ x: cur.x, y, w: cur.w, vy: 0, hue: cur.hue });
        ctx.timeout(600, () => ctx.gameOver({ score }));
        return;
      }
      if (Math.abs(cur.x - top.x) < 4) {
        cur.x = top.x;
        ctx.sfx('good');
        ctx.vibrate(20);
      } else {
        const cutX = cur.x < top.x ? cur.x : right;
        falling.push({ x: cutX, y, w: cur.w - overlap, vy: 0, hue: cur.hue });
        cur.x = left;
        cur.w = overlap;
        ctx.sfx('tap');
      }
      tower.push({ x: cur.x, w: cur.w, hue: cur.hue });
      score++;
      speed = Math.min(420, speed + 8);
      cur = { x: score % 2 ? W - cur.w : 0, w: cur.w, dir: score % 2 ? -1 : 1, hue: (cur.hue + 12) % 360 };
    };
    ctx.listen(canvas, 'pointerdown', drop);
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Enter') drop(); });

    ctx.loop((dt) => {
      if (!over) {
        cur.x += cur.dir * speed * dt;
        if (cur.x < -cur.w * 0.3) { cur.x = -cur.w * 0.3; cur.dir = 1; }
        if (cur.x + cur.w > W + cur.w * 0.3) { cur.x = W + cur.w * 0.3 - cur.w; cur.dir = -1; }
      }
      const targetCam = Math.max(0, tower.length * BH - H * 0.55);
      camera += (targetCam - camera) * Math.min(1, dt * 5);
      g.clearRect(0, 0, W, H);
      const yOf = (i: number) => H - 60 - i * BH + camera;
      tower.forEach((b, i) => {
        g.fillStyle = `hsl(${b.hue} 70% 58%)`;
        g.fillRect(b.x, yOf(i), b.w, BH - 2);
      });
      if (!over) {
        g.fillStyle = `hsl(${cur.hue} 70% 58%)`;
        g.fillRect(cur.x, yOf(tower.length), cur.w, BH - 2);
      }
      for (const f of falling) {
        f.vy += 900 * dt;
        f.y += f.vy * dt;
        g.fillStyle = `hsl(${f.hue} 70% 58%)`;
        g.globalAlpha = 0.8;
        g.fillRect(f.x, f.y + camera, f.w, BH - 2);
        g.globalAlpha = 1;
      }
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.font = 'bold 44px sans-serif';
      g.textAlign = 'center';
      g.fillText(String(score), W / 2, 70);
      ctx.setInfo(ctx.t('score', { n: score }));
    });
  },
};

export default game;

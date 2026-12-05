import { h } from '../core/dom';
import type { Dir, GameDef, Rng } from '../core/types';
import { cellSize, DIRS4 } from './shared';

interface Level { w: number; h: number; wall: boolean[]; goals: number[]; boxes: number[]; player: number }

/**
 * Builds a level by playing backwards: boxes start on the goals and the
 * player pulls them around. Every pull is a legal push in reverse, so the
 * result is always solvable.
 */
function generate(rng: Rng, boxes: number, size: number): Level {
  for (;;) {
    const w = size, hgt = size;
    const wall = Array.from({ length: w * hgt }, (_, i) => {
      const x = i % w, y = Math.floor(i / w);
      return x === 0 || y === 0 || x === w - 1 || y === hgt - 1 || rng.chance(0.14);
    });
    const floor = wall.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    // Keep only the largest connected floor area.
    const seen = new Set<number>();
    let region: number[] = [];
    for (const f of floor) {
      if (seen.has(f)) continue;
      const comp = [f];
      seen.add(f);
      for (let k = 0; k < comp.length; k++) for (const [dx, dy] of DIRS4) {
        const n = comp[k] + dx + dy * w;
        if (!wall[n] && !seen.has(n)) { seen.add(n); comp.push(n); }
      }
      if (comp.length > region.length) region = comp;
    }
    const inRegion = new Set(region);
    if (region.length < boxes * 4 + 6) continue;
    wall.forEach((_, i) => { if (!inRegion.has(i)) wall[i] = true; });

    const goals = rng.shuffle(region.slice()).slice(0, boxes);
    const bx = goals.slice();
    let player = rng.pick(region.filter((c) => !bx.includes(c)));
    for (let step = 0; step < 400 + boxes * 150; step++) {
      const [dx, dy] = rng.pick(DIRS4);
      const d = dx + dy * w;
      const to = player + d;
      if (wall[to] || bx.includes(to)) continue;
      const behind = bx.indexOf(player - d);
      if (behind >= 0 && rng.chance(0.65)) bx[behind] = player; // pull
      player = to;
    }
    const moved = bx.filter((b) => !goals.includes(b)).length;
    if (moved < boxes) continue;
    return { w, h: hgt, wall, goals, boxes: bx, player };
  }
}

const game: GameDef = {
  id: 'sokoban',
  icon: '📦',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Box Pusher', desc: 'Push every box onto a target', help: 'Move with swipes, arrow keys or by tapping a square. You can push boxes but never pull them, and only one at a time.\nPut every box on a ● target. Use Undo if you get a box stuck in a corner.', moves: 'Moves: {n} · Boxes: {a}/{b}' },
    es: { name: 'Empuja cajas', desc: 'Empuja todas las cajas a su sitio', help: 'Muévete deslizando, con las flechas o tocando una casilla. Puedes empujar cajas pero nunca tirar de ellas, y solo de una en una.\nColoca cada caja sobre un objetivo ●. Usa Deshacer si atascas una caja en una esquina.', moves: 'Movimientos: {n} · Cajas: {a}/{b}' },
    fr: { name: 'Pousse-caisses', desc: 'Poussez chaque caisse sur une cible', help: "Déplacez-vous en balayant, avec les flèches ou en touchant une case. Vous pouvez pousser les caisses mais jamais les tirer, et une seule à la fois.\nPlacez chaque caisse sur une cible ●. Utilisez Annuler si une caisse est coincée dans un coin.", moves: 'Coups : {n} · Caisses : {a}/{b}' },
    pt: { name: 'Empurra caixas', desc: 'Empurre todas as caixas para o lugar', help: 'Mova-se deslizando, com as setas ou tocando em uma casa. Você pode empurrar caixas, mas nunca puxá-las, e só uma por vez.\nColoque cada caixa sobre um alvo ●. Use Desfazer se uma caixa travar em um canto.', moves: 'Movimentos: {n} · Caixas: {a}/{b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const boxCount = d < 0.3 ? 2 : d < 0.8 ? 3 : 4;
    const size = ctx.scale(7, 10);
    const lv = generate(ctx.rng, boxCount, size);
    const { w } = lv;
    let player = lv.player;
    let boxes = lv.boxes.slice();
    let moves = 0;
    const history: { player: number; boxes: number[] }[] = [];
    const saved = ctx.saved<{ player: number; boxes: number[]; moves: number }>();
    if (saved?.boxes.length === boxes.length) ({ player, boxes, moves } = saved);
    ctx.autosave(() => (moves ? { player, boxes, moves } : undefined));

    const cs = cellSize(ctx.root, lv.w, lv.h, 0, 0, 56);
    const board = h('div', { class: 'sk-board' });
    board.style.cssText = `width:${cs * lv.w}px;height:${cs * lv.h}px`;
    lv.wall.forEach((isWall, i) => {
      const c = h('div', { class: isWall ? 'sk-wall' : 'sk-floor' });
      c.style.cssText = `left:${(i % w) * cs}px;top:${Math.floor(i / w) * cs}px;width:${cs}px;height:${cs}px`;
      if (!isWall) c.addEventListener('click', () => walkTo(i));
      if (lv.goals.includes(i)) c.append(h('span', { class: 'sk-goal' }));
      board.append(c);
    });
    const boxEls = boxes.map(() => {
      const b = h('div', { class: 'sk-box' });
      b.style.cssText = `width:${cs - 6}px;height:${cs - 6}px;font-size:${cs * 0.5}px`;
      board.append(b);
      return b;
    });
    const playerEl = h('div', { class: 'sk-player' }, '🙂');
    playerEl.style.cssText = `width:${cs}px;height:${cs}px;font-size:${cs * 0.7}px`;
    board.append(playerEl);
    ctx.root.append(board);

    const pos = (i: number, pad = 0) => `translate(${(i % w) * cs + pad}px,${Math.floor(i / w) * cs + pad}px)`;
    const render = () => {
      boxEls.forEach((b, k) => {
        b.style.transform = pos(boxes[k], 3);
        b.classList.toggle('done', lv.goals.includes(boxes[k]));
      });
      playerEl.style.transform = pos(player);
      const done = boxes.filter((b) => lv.goals.includes(b)).length;
      ctx.setInfo(ctx.t('moves', { n: moves, a: done, b: boxes.length }));
      if (done === boxes.length) ctx.win({ text: ctx.t('moves', { n: moves, a: done, b: done }) });
    };

    const step = (d: number): boolean => {
      const to = player + d;
      if (lv.wall[to]) return false;
      const k = boxes.indexOf(to);
      if (k >= 0) {
        const beyond = to + d;
        if (lv.wall[beyond] || boxes.includes(beyond)) return false;
        history.push({ player, boxes: boxes.slice() });
        boxes[k] = beyond;
        ctx.sfx('move');
      } else history.push({ player, boxes: boxes.slice() });
      player = to;
      moves++;
      return true;
    };

    const DELTA: Record<Dir, number> = { up: -w, down: w, left: -1, right: 1 };
    ctx.onDirection(board, (dir) => { if (step(DELTA[dir])) render(); });

    function walkTo(target: number) {
      // Adjacent box: push it.
      for (const d of [-w, w, -1, 1]) if (player + d === target) { if (step(d)) render(); return; }
      // Otherwise walk there without pushing anything (BFS).
      const prev = new Map<number, number>([[player, -1]]);
      const queue = [player];
      while (queue.length) {
        const c = queue.shift()!;
        if (c === target) break;
        for (const d of [-w, w, -1, 1]) {
          const n = c + d;
          if (!lv.wall[n] && !boxes.includes(n) && !prev.has(n)) { prev.set(n, c); queue.push(n); }
        }
      }
      if (!prev.has(target)) return;
      const path: number[] = [];
      for (let c = target; c !== player; c = prev.get(c)!) path.unshift(c);
      history.push({ player, boxes: boxes.slice() });
      moves += path.length;
      player = target;
      render();
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => {
      const last = history.pop();
      if (!last) return;
      player = last.player;
      boxes = last.boxes;
      moves++;
      render();
    });
    render();
  },
};

export default game;

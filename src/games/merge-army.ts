import { canvasPoint, fitCanvas } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export const SOLDIER = 0, ARCHER = 1;
export const COST = [10, 12];
export const MAX_LEVEL = 8;
export const COLS = 5, ROWS = 3;
const W = 400, H = 600;

/** A unit on its side's grid; row 0 is the front row. */
export interface Unit { type: number; level: number; col: number; row: number }

interface Fighter {
  side: number; type: number; level: number;
  x: number; y: number; hp: number; max: number; dmg: number;
  cool: number; range: number; speed: number; r: number;
}
interface Shot { x1: number; y1: number; x2: number; y2: number; t: number }

const BASE = [
  { hp: 100, dmg: 20, every: 0.8, range: 4, speed: 48 },
  { hp: 55, dmg: 15, every: 1.0, range: 130, speed: 34 },
];
// Above 2, so a merged unit is worth more than the two it was made of.
const GROW = 2.2;

export const cellX = (col: number) => 40 + col * 80;
export const cellY = (side: number, row: number) => (side === 0 ? 380 + row * 72 : 230 - row * 72);
export const radius = (level: number) => 13 + level * 2.5;

export function fighters(units: Unit[], side: number): Fighter[] {
  return units.map((u) => {
    const b = BASE[u.type], k = GROW ** (u.level - 1);
    return {
      side, type: u.type, level: u.level, x: cellX(u.col), y: cellY(side, u.row),
      hp: b.hp * k, max: b.hp * k, dmg: b.dmg * k, cool: b.every * 0.5, range: b.range, speed: b.speed, r: radius(u.level),
    };
  });
}

/** Advances the fight by `dt` seconds. Deterministic: the same armies always end the same way. */
export function stepBattle(fs: Fighter[], dt: number, shots?: Shot[]): void {
  for (const f of fs) {
    if (f.hp <= 0) continue;
    let target: Fighter | null = null, best = Infinity;
    for (const o of fs) {
      if (o.side === f.side || o.hp <= 0) continue;
      const d = Math.hypot(o.x - f.x, o.y - f.y);
      if (d < best) { best = d; target = o; }
    }
    if (!target) continue;
    f.cool -= dt;
    const reach = f.range + f.r + target.r;
    if (best > reach + 0.5) {
      // Stop just inside the reach, so rounding never leaves a unit one hair short.
      const step = Math.min(f.speed * dt, best - reach + 0.25);
      f.x += ((target.x - f.x) / best) * step;
      f.y += ((target.y - f.y) / best) * step;
    } else if (f.cool <= 0) {
      f.cool = BASE[f.type].every;
      target.hp -= f.dmg;
      if (f.type === ARCHER) shots?.push({ x1: f.x, y1: f.y, x2: target.x, y2: target.y, t: 0.15 });
    }
  }
  // Keep units of the same side from piling up.
  for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
    const a = fs[i], b = fs[j];
    if (a.hp <= 0 || b.hp <= 0 || a.side !== b.side) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = a.r + b.r;
    if (d >= min) continue;
    const push = (min - d) / 2;
    a.x -= (dx / d) * push; a.y -= (dy / d) * push;
    b.x += (dx / d) * push; b.y += (dy / d) * push;
  }
}

export const MAX_TIME = 60;
const alive = (fs: Fighter[], side: number) => fs.some((f) => f.side === side && f.hp > 0);

/** Whether the player's army beats the enemy's. */
export function playerWins(player: Unit[], enemy: Unit[]): boolean {
  const fs = [...fighters(player, 0), ...fighters(enemy, 1)];
  for (let t = 0; t < MAX_TIME; t += 1 / 30) {
    stepBattle(fs, 1 / 30);
    if (!alive(fs, 1)) return true;
    if (!alive(fs, 0)) return false;
  }
  return false;
}

/** Units bought one by one and merged as far as they go: the binary digits of the count. */
function merged(count: number): number[] {
  const levels: number[] = [];
  for (let lv = 1; count > 0 && lv <= MAX_LEVEL; lv++, count >>= 1) if (count & 1 || lv === MAX_LEVEL) levels.push(lv);
  return levels.sort((a, b) => b - a);
}

/** A straightforward army for a budget: soldiers in front, archers behind, everything merged. */
export function simpleArmy(coins: number): Unit[] {
  const soldiers = Math.floor((coins * 0.55) / COST[0]);
  const archers = Math.floor((coins - soldiers * COST[0]) / COST[1]);
  const order = [2, 1, 3, 0, 4];
  const units: Unit[] = [];
  merged(soldiers).forEach((level, k) => units.push({ type: SOLDIER, level, col: order[k % 5], row: Math.floor(k / 5) }));
  merged(archers).forEach((level, k) => units.push({ type: ARCHER, level, col: order[k % 5], row: 2 - Math.floor(k / 5) }));
  return units;
}

/** The enemy army, and a budget known to be enough to beat it. */
export function makeBattle(rng: Rng, d: number): { enemy: Unit[]; coins: number } {
  let worth = Math.round(3 + d * 70 + rng.int(0, 2));
  const maxLv = Math.max(1, Math.min(MAX_LEVEL - 1, Math.floor(Math.log2(Math.max(1, worth))) - 1));
  const picks: { type: number; level: number }[] = [];
  while (worth > 0 && picks.length < COLS * ROWS) {
    const level = Math.min(rng.int(1, maxLv), Math.floor(Math.log2(worth)) + 1);
    picks.push({ type: rng.chance(0.62) ? SOLDIER : ARCHER, level });
    worth -= 2 ** (level - 1);
  }
  // Soldiers fill the front rows and archers the back ones; columns in a random order.
  const cells = [0, 1, 2].flatMap((row) => rng.shuffle([0, 1, 2, 3, 4]).map((col) => ({ col, row })));
  const enemy: Unit[] = [];
  for (const p of picks.filter((x) => x.type === SOLDIER)) enemy.push({ ...p, ...cells.shift()! });
  for (const p of picks.filter((x) => x.type === ARCHER)) enemy.push({ ...p, ...cells.pop()! });
  // Smallest budget (in steps of 10) the simple army wins with, plus some slack on easy levels.
  let coins = 20;
  while (!playerWins(simpleArmy(coins), enemy) && coins < 20000) coins += Math.max(10, Math.round(coins * 0.05 / 10) * 10);
  coins = Math.ceil((coins * (1 + 0.35 * (1 - d))) / 10) * 10;
  return { enemy, coins };
}

const game: GameDef = {
  id: 'merge-army',
  icon: '⚔️',
  category: 'arcade',
  mode: 'levels',
  strings: {
    en: { name: 'Merge Army', desc: 'Buy troops, merge them into stronger ones and win the battle', help: 'Buy soldiers 🗡️ and archers 🏹 with your coins. Drag a unit onto another of the same kind and level to merge them into one of the next level, much stronger. Drag units to place them: soldiers fight up close and archers shoot from behind.\nWhen your army is ready, tap ⚔️ and watch the battle. Beat the whole enemy army to win the level.', status: 'Coins: {c}', fight: 'Fight', lost: 'Your army was defeated', time: 'Time is up' },
    es: { name: 'Fusiona tropas', desc: 'Compra tropas, fusiónalas en otras más fuertes y gana la batalla', help: 'Compra soldados 🗡️ y arqueros 🏹 con tus monedas. Arrastra una unidad sobre otra del mismo tipo y nivel para fusionarlas en una del nivel siguiente, mucho más fuerte. Arrastra las unidades para acomodarlas: los soldados pelean de cerca y los arqueros disparan desde atrás.\nCuando tu ejército esté listo, toca ⚔️ y mira la batalla. Derrota a todo el ejército enemigo para superar el nivel.', status: 'Monedas: {c}', fight: 'Pelear', lost: 'Tu ejército fue derrotado', time: 'Se acabó el tiempo' },
    fr: { name: 'Fusion de troupes', desc: 'Achetez des troupes, fusionnez-les et gagnez la bataille', help: 'Achetez des soldats 🗡️ et des archers 🏹 avec vos pièces. Glissez une unité sur une autre du même type et du même niveau pour les fusionner en une unité du niveau suivant, bien plus forte. Glissez les unités pour les placer : les soldats se battent au corps à corps et les archers tirent depuis l’arrière.\nQuand votre armée est prête, touchez ⚔️ et regardez la bataille. Battez toute l’armée ennemie pour réussir le niveau.', status: 'Pièces : {c}', fight: 'Combattre', lost: 'Votre armée a été vaincue', time: 'Le temps est écoulé' },
    pt: { name: 'Funda as tropas', desc: 'Compre tropas, funda-as em outras mais fortes e vença a batalha', help: 'Compre soldados 🗡️ e arqueiros 🏹 com suas moedas. Arraste uma unidade sobre outra do mesmo tipo e nível para fundi-las numa do nível seguinte, bem mais forte. Arraste as unidades para posicioná-las: os soldados lutam de perto e os arqueiros atiram de trás.\nQuando seu exército estiver pronto, toque em ⚔️ e assista à batalha. Derrote todo o exército inimigo para passar de nível.', status: 'Moedas: {c}', fight: 'Lutar', lost: 'Seu exército foi derrotado', time: 'O tempo acabou' },
  },
  start(ctx) {
    const { enemy, coins: budget } = makeBattle(ctx.rng, ctx.difficulty.d);
    let coins = budget;
    let army: Unit[] = [];
    const saved = ctx.saved<{ army: Unit[]; coins: number }>();
    if (saved) ({ army, coins } = saved);
    ctx.autosave(() => (army.length && !fs ? { army, coins } : undefined));

    const { canvas, g } = fitCanvas(ctx.root, W / H);
    let fs: Fighter[] | null = null;
    let shots: Shot[] = [];
    let time = 0, acc = 0;
    let over = false;
    let drag: { u: Unit; x: number; y: number } | null = null;

    const unitAt = (col: number, row: number) => army.find((u) => u.col === col && u.row === row);
    const cellAt = (x: number, y: number) => {
      const col = Math.round((x - 40) / 80), row = Math.round((y - 380) / 72);
      return col >= 0 && col < COLS && row >= 0 && row < ROWS && Math.abs(x - cellX(col)) < 40 && Math.abs(y - cellY(0, row)) < 36 ? { col, row } : null;
    };
    const buy = (type: number) => {
      if (fs || coins < COST[type]) { ctx.sfx('bad'); return; }
      // Soldiers fill from the front, archers from the back.
      const rows = type === SOLDIER ? [0, 1, 2] : [2, 1, 0];
      for (const row of rows) for (const col of [2, 1, 3, 0, 4]) {
        if (unitAt(col, row)) continue;
        army.push({ type, level: 1, col, row });
        coins -= COST[type];
        ctx.sfx('pop');
        update();
        return;
      }
      ctx.sfx('bad');
    };

    canvas.style.touchAction = 'none';
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => {
      if (fs) return;
      const p = canvasPoint(canvas, W, H, e);
      const c = cellAt(p.x, p.y);
      const u = c && unitAt(c.col, c.row);
      if (u) { drag = { u, ...p }; canvas.setPointerCapture(e.pointerId); }
    });
    ctx.listen(canvas, 'pointermove', (e: PointerEvent) => { if (drag) Object.assign(drag, canvasPoint(canvas, W, H, e)); });
    const drop = () => {
      if (!drag) return;
      const { u } = drag;
      const c = cellAt(drag.x, drag.y);
      drag = null;
      if (!c || (c.col === u.col && c.row === u.row)) return;
      const other = unitAt(c.col, c.row);
      if (!other) { u.col = c.col; u.row = c.row; ctx.sfx('tap'); }
      else if (other.type === u.type && other.level === u.level && u.level < MAX_LEVEL) {
        army.splice(army.indexOf(u), 1);
        other.level++;
        ctx.sfx('good');
        ctx.vibrate(20);
      } else {
        [other.col, other.row, u.col, u.row] = [u.col, u.row, c.col, c.row];
        ctx.sfx('tap');
      }
      update();
    };
    ctx.listen(canvas, 'pointerup', drop);
    ctx.listen(canvas, 'pointercancel', drop);

    const buttons = [
      ctx.addTool(`🗡️ ${COST[0]}`, () => buy(SOLDIER)),
      ctx.addTool(`🏹 ${COST[1]}`, () => buy(ARCHER)),
      ctx.addTool(`⚔️ ${ctx.t('fight')}`, () => {
        if (fs || !army.length) return;
        fs = [...fighters(army, 0), ...fighters(enemy, 1)];
        time = 0;
        ctx.sfx('move');
        update();
      }),
    ];
    buttons.push(ctx.addTool('💡 ' + ctx.t('hint'), () => {
      if (fs) return;
      // Start over with an army known to win.
      army = simpleArmy(budget);
      coins = budget - army.reduce((s, u) => s + COST[u.type] * 2 ** (u.level - 1), 0);
      ctx.sfx('pop');
      update();
    }));
    const update = () => {
      buttons.forEach((b) => ((b as HTMLButtonElement).disabled = !!fs));
      ctx.setInfo(ctx.t('status', { c: coins }));
    };

    const drawUnit = (side: number, type: number, level: number, x: number, y: number, hp = 1) => {
      const r = radius(level);
      g.fillStyle = side === 0 ? '#3f8cff' : '#ff5c6c';
      g.beginPath();
      // Soldiers are round, archers are diamonds.
      if (type === SOLDIER) g.arc(x, y, r, 0, Math.PI * 2);
      else { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.15, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r * 1.15, y); g.closePath(); }
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
      g.font = `${r * 1.15}px sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(type === SOLDIER ? '🗡️' : '🏹', x, y - 1);
      g.fillStyle = '#ffc857';
      g.beginPath(); g.arc(x + r * 0.75, y - r * 0.75, 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#222'; g.font = 'bold 11px sans-serif';
      g.fillText(String(level), x + r * 0.75, y - r * 0.75 + 0.5);
      if (hp < 1) {
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - r, y + r + 3, r * 2, 4);
        g.fillStyle = hp > 0.4 ? '#3ddc84' : '#ff5c6c'; g.fillRect(x - r, y + r + 3, r * 2 * Math.max(0, hp), 4);
      }
      g.textBaseline = 'alphabetic';
    };

    ctx.loop((dt) => {
      if (fs && !over) {
        // Battles run a little faster than real time.
        // Fixed steps, exactly as in playerWins(), so the same armies always end the same way.
        acc += dt * 1.4;
        while (acc >= 1 / 30 && alive(fs, 0) && alive(fs, 1)) {
          acc -= 1 / 30;
          stepBattle(fs, 1 / 30, shots);
          time += 1 / 30;
        }
        const mine = alive(fs, 0), theirs = alive(fs, 1);
        if (!theirs || !mine || time > MAX_TIME) {
          over = true;
          if (!theirs && mine) ctx.timeout(600, () => ctx.win());
          else ctx.timeout(700, () => ctx.gameOver({ text: ctx.t(time > MAX_TIME ? 'time' : 'lost') }));
        }
      }
      shots.forEach((s) => (s.t -= dt));
      shots = shots.filter((s) => s.t > 0);

      g.clearRect(0, 0, W, H);
      // Ground: enemy half and player half.
      g.fillStyle = 'rgba(255,92,108,.08)'; g.fillRect(0, 0, W, 300);
      g.fillStyle = 'rgba(63,140,255,.08)'; g.fillRect(0, 300, W, 300);
      if (!fs) {
        for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
          g.strokeStyle = 'rgba(127,127,127,.35)'; g.lineWidth = 1.5;
          g.beginPath(); g.roundRect(cellX(col) - 36, cellY(0, row) - 32, 72, 64, 10); g.stroke();
        }
        for (const u of enemy) drawUnit(1, u.type, u.level, cellX(u.col), cellY(1, u.row));
        for (const u of army) if (u !== drag?.u) drawUnit(0, u.type, u.level, cellX(u.col), cellY(0, u.row));
        if (drag) {
          const c = cellAt(drag.x, drag.y), other = c && unitAt(c.col, c.row);
          if (other && other !== drag.u && other.type === drag.u.type && other.level === drag.u.level) {
            g.strokeStyle = '#ffc857'; g.lineWidth = 3;
            g.beginPath(); g.arc(cellX(other.col), cellY(0, other.row), radius(other.level) + 6, 0, Math.PI * 2); g.stroke();
          }
          drawUnit(0, drag.u.type, drag.u.level, drag.x, drag.y);
        }
      } else {
        for (const f of fs) if (f.hp > 0) drawUnit(f.side, f.type, f.level, f.x, f.y, f.hp / f.max);
        g.strokeStyle = '#ffc857'; g.lineWidth = 2;
        for (const s of shots) { g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke(); }
      }
    });
    update();
  },
};

export default game;

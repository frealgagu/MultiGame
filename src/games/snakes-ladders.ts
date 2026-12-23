import { fitCanvas } from '../core/dom';
import { createRng } from '../core/rng';
import type { GameDef, Rng } from '../core/types';

const W = 400, H = 540;
const CS = W / 10;
const BOARD = W;
const LAST = 100;

/** A jump: landing on `from` takes the token to `to` (up for a ladder, down for a snake). */
export interface Jump { from: number; to: number }

const rowOf = (n: number) => Math.floor((n - 1) / 10);
const colOf = (n: number) => (rowOf(n) % 2 ? 9 - ((n - 1) % 10) : (n - 1) % 10);

/** Ladders and snakes for a level: fewer, shorter ladders and more, longer snakes as it gets harder. */
export function makeJumps(rng: Rng, d: number): Jump[] {
  const ladders = Math.round(8 - d * 3);
  const snakes = Math.round(5 + d * 4);
  const used = new Set<number>([1, LAST]);
  const jumps: Jump[] = [];
  const add = (up: boolean, minLen: number, maxLen: number, spread: number) => {
    for (let tries = 0; tries < 200; tries++) {
      const len = rng.int(minLen, maxLen);
      const low = rng.int(2, LAST - 1 - len);
      const high = low + len;
      // Mostly upright, so the board stays readable.
      if (high >= LAST || used.has(low) || used.has(high) || rowOf(low) === rowOf(high) || Math.abs(colOf(low) - colOf(high)) > spread) continue;
      used.add(low); used.add(high);
      jumps.push(up ? { from: low, to: high } : { from: high, to: low });
      return;
    }
  };
  for (let k = 0; k < ladders; k++) add(true, 10, Math.round(32 - d * 12), 2);
  for (let k = 0; k < snakes; k++) add(false, Math.round(10 + d * 8), Math.round(30 + d * 35), 3);
  return jumps;
}

/** Where a roll takes a token: past the last square it bounces back, then it follows a ladder or snake. */
export function moveTo(pos: number, roll: number, jumps: Jump[]): { walk: number; end: number } {
  let walk = pos + roll;
  if (walk > LAST) walk = LAST - (walk - LAST);
  const jump = jumps.find((j) => j.from === walk);
  return { walk, end: jump ? jump.to : walk };
}

/** The middle of a square (0 is the start, below the board). */
function centerOf(n: number, who: number): { x: number; y: number } {
  if (n <= 0) return { x: 22 + who * 28, y: BOARD + 22 };
  return { x: colOf(n) * CS + CS / 2, y: BOARD - rowOf(n) * CS - CS / 2 };
}

/** The squares a token passes on its way from a to b, bouncing back at the end. */
function path(a: number, roll: number): number[] {
  const out: number[] = [];
  let p = a, dir = 1;
  for (let k = 0; k < roll; k++) {
    if (p === LAST) dir = -1;
    p += dir;
    out.push(p);
  }
  return out;
}

const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const COLORS = ['#ff5c6c', '#3d8bfd'];
const SNAKE_COLORS = ['#2fbf71', '#a06cd5', '#f08a3c', '#e8505b', '#14b8a6'];

const game: GameDef = {
  id: 'snakes-ladders',
  icon: '🐍',
  category: 'board',
  mode: 'levels',
  strings: {
    en: { name: 'Snakes and Ladders', desc: 'Race the computer to square 100', help: 'Hold the die and let go to roll it: the roll is only decided when you let go. Your token moves that many squares.\nA ladder takes you up and a snake takes you down. Rolling a 6 gives you another roll. You need to land exactly on 100: if you roll too much you bounce back. Get there before the computer to win; harder levels have more snakes and fewer ladders.', yours: 'Your turn: hold the die and let go', cpu: 'The computer is rolling…', again: '6! Roll again', lost: 'The computer got to 100 first' },
    es: { name: 'Serpientes y escaleras', desc: 'Llega a la casilla 100 antes que la máquina', help: 'Mantén pulsado el dado y suéltalo para tirarlo: el resultado se decide solo al soltar. Tu ficha avanza esas casillas.\nUna escalera te sube y una serpiente te baja. Si sacas un 6 vuelves a tirar. Tienes que caer justo en el 100: si te pasas, rebotas hacia atrás. Llega antes que la máquina para ganar; los niveles difíciles tienen más serpientes y menos escaleras.', yours: 'Tu turno: mantén el dado y suéltalo', cpu: 'La máquina está tirando…', again: '¡6! Vuelve a tirar', lost: 'La máquina llegó primero al 100' },
    fr: { name: 'Serpents et échelles', desc: 'Atteignez la case 100 avant l’ordinateur', help: 'Gardez le doigt sur le dé et relâchez pour le lancer : le résultat n’est décidé qu’au moment où vous relâchez. Votre pion avance d’autant de cases.\nUne échelle vous fait monter et un serpent descendre. Un 6 vous donne un autre lancer. Il faut tomber pile sur le 100 : si vous faites trop, vous reculez. Arrivez avant l’ordinateur pour gagner ; les niveaux difficiles ont plus de serpents et moins d’échelles.', yours: 'À vous : gardez le doigt sur le dé et relâchez', cpu: 'L’ordinateur lance le dé…', again: '6 ! Relancez', lost: 'L’ordinateur est arrivé le premier au 100' },
    pt: { name: 'Cobras e escadas', desc: 'Chegue à casa 100 antes do computador', help: 'Segure o dado e solte para jogá-lo: o resultado só é decidido quando você solta. Sua peça anda essa quantidade de casas.\nUma escada faz você subir e uma cobra, descer. Se tirar 6, joga de novo. Você precisa cair exatamente no 100: se passar, volta para trás. Chegue antes do computador para ganhar; os níveis difíceis têm mais cobras e menos escadas.', yours: 'Sua vez: segure o dado e solte', cpu: 'O computador está jogando…', again: '6! Jogue de novo', lost: 'O computador chegou primeiro ao 100' },
  },
  start(ctx) {
    const jumps = makeJumps(ctx.rng, ctx.difficulty.d);
    const { canvas, g } = fitCanvas(ctx.root, W / H);
    const pos = [0, 0];
    const saved = ctx.saved<{ pos: number[] }>();
    if (saved?.pos?.length === 2 && !saved.pos.includes(LAST)) { pos[0] = saved.pos[0]; pos[1] = saved.pos[1]; }
    ctx.autosave(() => (pos[0] || pos[1] ? { pos: [...pos] } : undefined));

    // Turn state: who plays, and what the die and the tokens are doing.
    let turn = 0, over = false;
    let phase: 'wait' | 'hold' | 'roll' | 'shown' | 'move' = 'wait';
    let face = 1, held = 0, rollT = 0, rolled = 0, again = false;
    let dieRng: Rng = createRng();
    // Tokens drawn where they are, which may be between squares while they move.
    const shown = pos.map((p, i) => centerOf(p, i));
    let steps: { x: number; y: number }[] = [], stepT = 0;
    const DIE = { x: W / 2, y: BOARD + 82, s: 66 };

    /** The die's own generator starts only now, from the moment it is let go and how long it was held. */
    const release = () => {
      dieRng = createRng(`${performance.now()}:${held}:${Math.random()}`);
      rolled = dieRng.int(1, 6);
      phase = 'roll'; rollT = 0;
      ctx.sfx('tap');
    };

    const onDie = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return ((e.clientY - r.top) / r.height) * H > BOARD + 40;
    };
    ctx.listen(canvas, 'pointerdown', (e: PointerEvent) => { if (!over && turn === 0 && phase === 'wait' && onDie(e)) { phase = 'hold'; held = 0; } });
    ctx.listen(window, 'pointerup', () => { if (phase === 'hold') release(); });
    ctx.listen(window, 'keydown', (e: KeyboardEvent) => { if (e.key === ' ' && !e.repeat && !over && turn === 0 && phase === 'wait') { e.preventDefault(); phase = 'hold'; held = 0; } });
    ctx.listen(window, 'keyup', (e: KeyboardEvent) => { if (e.key === ' ' && phase === 'hold') release(); });

    const startMove = () => {
      const who = turn;
      const { end } = moveTo(pos[who], rolled, jumps);
      const walk = path(pos[who], rolled);
      steps = walk.map((n) => centerOf(n, who));
      if (end !== walk[walk.length - 1]) {
        // Slide along the ladder or snake in a few even steps.
        const a = centerOf(walk[walk.length - 1], who), b = centerOf(end, who);
        for (let k = 1; k <= 8; k++) steps.push({ x: a.x + ((b.x - a.x) * k) / 8, y: a.y + ((b.y - a.y) * k) / 8 });
      }
      again = rolled === 6 && end !== LAST;
      pos[who] = end;
      phase = 'move'; stepT = 0;
      if (end > walk[walk.length - 1]) ctx.timeout(walk.length * 170, () => ctx.sfx('good'));
      else if (end < walk[walk.length - 1]) ctx.timeout(walk.length * 170, () => { ctx.sfx('bad'); if (who === 0) ctx.vibrate(80); });
    };

    const endMove = () => {
      const who = turn;
      if (pos[who] === LAST) {
        over = true;
        if (who === 0) { ctx.sfx('win'); ctx.timeout(500, () => ctx.win()); }
        else { ctx.sfx('lose'); ctx.timeout(700, () => ctx.gameOver({ text: ctx.t('lost') })); }
        return;
      }
      if (!again) turn = 1 - turn;
      phase = 'wait';
      if (turn === 1) cpuRoll();
    };

    function cpuRoll() {
      ctx.timeout(600, () => { if (!over) { phase = 'hold'; held = 0; ctx.timeout(350 + Math.random() * 400, release); } });
    }

    ctx.loop((dt) => {
      if (phase === 'hold') {
        held += dt;
        // While held the die only shakes; its faces here decide nothing.
        if (Math.floor(held * 14) !== Math.floor((held - dt) * 14)) face = 1 + Math.floor(Math.random() * 6);
      } else if (phase === 'roll') {
        rollT += dt;
        if (rollT < 0.6) { if (Math.floor(rollT * 12) !== Math.floor((rollT - dt) * 12)) face = dieRng.int(1, 6); }
        else { face = rolled; phase = 'shown'; ctx.timeout(250, startMove); }
      } else if (phase === 'move' && steps.length) {
        stepT += dt;
        while (stepT >= 0.17 && steps.length) {
          stepT -= 0.17;
          const s = steps.shift()!;
          shown[turn] = s;
          ctx.sfx('pop');
          if (!steps.length) ctx.timeout(300, endMove);
        }
      }

      // Board.
      for (let n = 1; n <= LAST; n++) {
        const { x, y } = centerOf(n, 0);
        g.fillStyle = (rowOf(n) + colOf(n)) % 2 ? '#2a3150' : '#343d63';
        if (n === LAST) g.fillStyle = '#3ddc8455';
        g.fillRect(x - CS / 2, y - CS / 2, CS, CS);
        g.fillStyle = 'rgba(255,255,255,0.45)';
        g.font = '10px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
        g.fillText(String(n), x - CS / 2 + 3, y - CS / 2 + 3);
      }
      g.font = '20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🏁', centerOf(LAST, 0).x + 3, centerOf(LAST, 0).y + 4);
      g.fillStyle = '#1e2236';
      g.fillRect(0, BOARD, W, H - BOARD);
      // Ladders.
      for (const j of jumps.filter((j) => j.to > j.from)) {
        const a = centerOf(j.from, 0), b = centerOf(j.to, 0);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = (-(b.y - a.y) / len) * 7, ny = ((b.x - a.x) / len) * 7;
        g.strokeStyle = '#d9a35b'; g.lineWidth = 4; g.lineCap = 'round';
        for (const s of [1, -1]) { g.beginPath(); g.moveTo(a.x + nx * s, a.y + ny * s); g.lineTo(b.x + nx * s, b.y + ny * s); g.stroke(); }
        g.lineWidth = 3;
        for (let k = 1, rungs = Math.max(2, Math.round(len / 16)); k < rungs; k++) {
          const t = k / rungs, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
          g.beginPath(); g.moveTo(x + nx, y + ny); g.lineTo(x - nx, y - ny); g.stroke();
        }
      }
      // Snakes: a wavy body from the head (top) to the tail.
      jumps.filter((j) => j.to < j.from).forEach((j, i) => {
        const a = centerOf(j.from, 0), b = centerOf(j.to, 0);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        const col = SNAKE_COLORS[i % SNAKE_COLORS.length];
        const point = (t: number) => {
          const wave = Math.sin(t * Math.PI * 3) * 10 * (1 - t * 0.5);
          return { x: a.x + (b.x - a.x) * t + nx * wave, y: a.y + (b.y - a.y) * t + ny * wave };
        };
        g.strokeStyle = col; g.lineCap = 'round';
        for (let k = 0; k < 30; k++) {
          const p = point(k / 30), q = point((k + 1) / 30);
          g.lineWidth = 9 - (k / 30) * 6;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
        }
        g.fillStyle = col;
        g.beginPath(); g.arc(a.x, a.y, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(a.x - 3, a.y - 2, 2.5, 0, Math.PI * 2); g.arc(a.x + 3, a.y - 2, 2.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111';
        g.beginPath(); g.arc(a.x - 3, a.y - 2, 1.2, 0, Math.PI * 2); g.arc(a.x + 3, a.y - 2, 1.2, 0, Math.PI * 2); g.fill();
      });
      // Tokens: the one whose turn it is on top.
      for (const who of turn ? [0, 1] : [1, 0]) {
        const s = shown[who];
        const share = Math.hypot(shown[0].x - shown[1].x, shown[0].y - shown[1].y) < 10 ? (who ? 6 : -6) : 0;
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.beginPath(); g.arc(s.x + share + 1.5, s.y + 2.5, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = COLORS[who];
        g.beginPath(); g.arc(s.x + share, s.y, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(who ? '🤖' : '🙂', s.x + share, s.y + 1);
      }
      // Who is where.
      g.font = 'bold 15px sans-serif'; g.textBaseline = 'middle';
      g.textAlign = 'right'; g.fillStyle = COLORS[0];
      g.fillText(`🙂 ${pos[0]}`, W - 70, BOARD + 22);
      g.textAlign = 'right'; g.fillStyle = COLORS[1];
      g.fillText(`🤖 ${pos[1]}`, W - 12, BOARD + 22);
      // Die.
      const shake = phase === 'hold' ? (Math.random() - 0.5) * 6 : 0;
      const spin = phase === 'roll' ? Math.sin(rollT * 30) * 0.4 * (1 - rollT / 0.6) : 0;
      g.save();
      g.translate(DIE.x + shake, DIE.y + shake * 0.6);
      g.rotate(spin);
      const s = DIE.s, mine = turn === 0 && !over;
      g.fillStyle = mine ? '#ffffff' : '#dfe6ff';
      g.strokeStyle = COLORS[turn]; g.lineWidth = 4;
      g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 14); g.fill(); g.stroke();
      g.fillStyle = '#20263d';
      for (const [px, py] of PIPS[face]) { g.beginPath(); g.arc(px * s * 0.26, py * s * 0.26, s * 0.08, 0, Math.PI * 2); g.fill(); }
      g.restore();
      if (mine && phase === 'wait') {
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = '14px sans-serif'; g.textAlign = 'center';
        g.fillText('👆', DIE.x + 58, DIE.y + 18);
      }
      ctx.setInfo(over ? '' : turn ? ctx.t('cpu') : again && phase === 'wait' ? ctx.t('again') : ctx.t('yours'));
    });
  },
};

export default game;

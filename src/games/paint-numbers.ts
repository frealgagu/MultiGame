import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { makeBoard } from './shared';

/** Hand-drawn pictures, 12×12: each letter is a color of PAINT (or of the picture's own colors). */
const ART: { rows: string[]; colors?: Record<string, string> }[] = [
  { rows: ['............', '..rr....rr..', '.rrrr..rrrr.', 'rrwrrrrrrrrr', 'rwrrrrrrrrrr', 'rrrrrrrrrrrr', 'rrrrrrrrrrrr', '.rrrrrrrrrr.', '..rrrrrrrr..', '...rrrrrr...', '....rrrr....', '.....rr.....'], colors: { '.': '#fde2e4' } },
  { rows: ['....rrrr....', '..rrwwrrrr..', '.rrwwwwrrrr.', '.rrrwwrrwwr.', 'rrrrrrrwwwwr', 'rwwrrrrrwwrr', 'rwwwrrrrrrrr', '.rrrrrrrrrr.', '....ssss....', '....ssss....', '...ssssss...', 'gggggggggggg'] },
  { rows: ['............', '.....rr..cc.', '....rrrr.cc.', '...rrrrrrrc.', '..rrrrrrrrr.', '.rrrrrrrrrrr', '..wwwwwwwww.', '..wbbwwwbbw.', '..wbbwwwbbw.', '..wwwwddwww.', '..wwwwddwww.', 'gggggggggggg'], colors: { c: '#7a7a7a' } },
  { rows: ['....gggg....', '..gggggggg..', '.gglggggaggg', '.ggggaggggg.', 'gggggggglggg', 'ggaggggggggg', '.gggglgggag.', '..gggggggg..', '....tttt....', '.....tt.....', '.....tt.....', '..dddddddd..'], colors: { a: '#e8505b' } },
  { rows: ['............', '..b.........', '.b...oooo...', '....oooooo.o', '..oewooooooo', '..ooowoooooo', '..ooowoooooo', '...oowooooo.', '....oooooo.o', '.....oooo...', '............', 'ssssssssssss'], colors: { '.': '#9fd8f5', b: '#e6f6ff' } },
  { rows: ['.....yy.....', '.....yy.....', '....yyyy....', '....yyyy....', 'yyyyyyyyyyyy', '.yyyyyyyyyy.', '..yyyyyyyy..', '...yyyyyy...', '..yyyyyyyy..', '..yyy..yyy..', '.yyy....yyy.', '.yy......yy.'], colors: { '.': '#26305a' } },
  { rows: ['..o......o..', '.ooo....ooo.', '.oooooooooo.', 'oooooooooooo', 'oogeooooegoo', 'oogeooooegoo', 'oooooooooooo', 'oooooppooooo', 'woooopppooow', 'ooowooowooo.', '.oooooooooo.', '..oooooooo..'] },
  { rows: ['............', '...pp..pp...', '..pppppppp..', '..ppyyyypp..', '...pyyyyp...', '..ppyyyypp..', '..pppppppp..', '...pp..pp...', '.....gg.....', '..ll.gg.ll..', '...lllgll...', '.....gg.....'] },
  { rows: ['....pppp....', '...pppppp...', '..ppwppppp..', '..pppppppp..', '..mmmmmmmm..', '...cccccc...', '...cdcdcc...', '....cccc....', '....cdcc....', '.....cc.....', '.....cc.....', '............'], colors: { d: '#b07a45' } },
  { rows: ['.....tl.....', '.....tll....', '...rrtrrr...', '..rrrrrrrr..', '.rwrrrrrrrr.', '.rwrrrrrrrr.', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '..rrrrrrrr..', '..rrrrrrrr..', '...rr..rr...', '............'] },
  { rows: ['.....w......', '.....ww.....', '.....www....', '.....wwww...', '.....wwwww..', '.....w......', 'bbbbbbbbbbbb', '.bbbbbbbbbb.', '..bbbbbbbb..', 'ssssssssssss', 'sssessssesss', 'ssssssssssss'], colors: { b: '#8a5a2e', s: '#3d8bfd', e: '#9fd8f5' } },
  { rows: ['....wwww....', '..wwwwwwww..', '.wwwwwwwwww.', '.wweewweeww.', '.wweewweeww.', '.wwwwwwwwww.', '.wwwwmmwwww.', '.wwwwwwwwww.', '.wwwwwwwwww.', '.wwwwwwwwww.', '.ww.ww.ww.w.', '.w...w..w...'], colors: { '.': '#2b2f45', m: '#222222' } },
];

const PAINT: Record<string, string> = {
  '.': '#bfe3ff', r: '#e8505b', w: '#f7f7f7', g: '#3fae5a', l: '#8fd16a', b: '#5aa9e6', y: '#f5c542', o: '#f08a3c',
  e: '#222222', t: '#8a5a2e', d: '#6b4a2b', p: '#f07cb0', m: '#7b4bb8', c: '#d9a066', s: '#e8d2a8',
};

export interface Picture { w: number; h: number; palette: string[]; cells: number[] }

function fromArt(art: (typeof ART)[number]): Picture {
  const letters: string[] = [];
  const cells = art.rows.join('').split('').map((ch) => {
    if (!letters.includes(ch)) letters.push(ch);
    return letters.indexOf(ch);
  });
  return { w: 12, h: art.rows.length, palette: letters.map((ch) => art.colors?.[ch] ?? PAINT[ch]), cells };
}

const SCHEMES = [
  ['#1d2b53', '#7e2553', '#ff004d', '#ffa300', '#ffec27'],
  ['#0b3d2e', '#2fbf71', '#a7e8bd', '#fcf5c7', '#f08a3c'],
  ['#2b2f45', '#3d8bfd', '#9fd8f5', '#ffffff', '#f5c542'],
  ['#3a0ca3', '#7209b7', '#f72585', '#4cc9f0', '#ffd6ff'],
  ['#5c3d2e', '#b85c38', '#e0c097', '#fff4e0', '#2d6a4f'],
];

/** A little creature, the same on both sides. */
function creature(rng: Rng, size: number): Picture {
  const scheme = rng.pick(SCHEMES);
  const w = size, hh = size;
  const cells = new Array(w * hh).fill(0);
  const half = Math.ceil(w / 2);
  for (let y = 1; y < hh - 1; y++) {
    for (let x = 1; x < half; x++) {
      const solid = rng.chance(0.25 + 0.5 * (1 - Math.abs(y - hh / 2) / (hh / 2)));
      if (!solid) continue;
      const v = rng.chance(0.75) ? 1 : 2;
      cells[y * w + x] = v;
      cells[y * w + (w - 1 - x)] = v;
    }
  }
  // Eyes.
  const ey = Math.floor(hh * 0.38), ex = Math.max(1, Math.floor(w * 0.3));
  for (const x of [ex, w - 1 - ex]) { cells[ey * w + x] = 3; if (size > 10) cells[(ey + 1) * w + x] = 4; }
  return { w, h: hh, palette: [scheme[3], scheme[1], scheme[2], '#ffffff', '#222222'], cells };
}

/** Rings and petals turning around the middle. */
function mandala(rng: Rng, size: number): Picture {
  const scheme = rng.pick(SCHEMES);
  const c = (size - 1) / 2;
  const petals = rng.int(4, 8), twist = rng.next() * 2;
  const bands = [rng.next() * 0.5 + 0.8, rng.next() * 0.6 + 1.6, rng.next() * 0.8 + 2.6];
  const cells: number[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - c, dy = y - c;
      const r = Math.hypot(dx, dy) / (size / 8);
      const a = Math.atan2(dy, dx);
      const petal = Math.cos(a * petals + r * twist) > 0.2;
      cells.push(r > 3.9 ? 0 : r < bands[0] ? 4 : r < bands[1] ? (petal ? 1 : 2) : r < bands[2] ? (petal ? 3 : 1) : petal ? 2 : 0);
    }
  }
  return { w: size, h: size, palette: [scheme[0], scheme[1], scheme[2], scheme[3], scheme[4]], cells };
}

/** Sky, sun, hills and water. */
function landscape(rng: Rng, size: number): Picture {
  const night = rng.chance(0.3);
  const palette = night ? ['#1d2b53', '#fff4c2', '#2b4a3a', '#3d6b4f', '#14365a'] : ['#9fd8f5', '#f5c542', '#3fae5a', '#8fd16a', '#3d8bfd'];
  const w = size, hh = size;
  const cells = new Array(w * hh).fill(0);
  const sx = rng.int(2, w - 3), sy = rng.int(1, Math.floor(hh / 3)), sr = size / 8;
  const sea = Math.floor(hh * (0.75 + rng.next() * 0.1));
  let far = hh * 0.45, near = hh * 0.6;
  for (let x = 0; x < w; x++) {
    far = Math.max(hh * 0.3, Math.min(hh * 0.6, far + rng.int(-1, 1)));
    near = Math.max(hh * 0.5, Math.min(sea - 1, near + rng.int(-1, 1)));
    for (let y = 0; y < hh; y++) {
      let v = Math.hypot(x - sx, y - sy) <= sr ? 1 : 0;
      if (y >= far) v = 3;
      if (y >= near) v = 2;
      if (y >= sea) v = 4;
      cells[y * w + x] = v;
    }
  }
  return { w, h: hh, palette, cells };
}

/** The picture of a level: hand-drawn ones every third level, made-up ones in between, bigger as levels get harder. */
export function makePicture(rng: Rng, level: number, d: number): Picture {
  if (level % 3 === 1) return fromArt(ART[Math.floor(level / 3) % ART.length]);
  const size = Math.round(10 + d * 6);
  const kind = level % 3 === 2 ? (Math.floor(level / 3) % 2 ? mandala : creature) : landscape;
  return kind(rng, size);
}

/** Lighter shade of a color, for squares still to paint. */
const pale = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * 0.78);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
};

const game: GameDef = {
  id: 'paint-numbers',
  icon: '🖌️',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Paint by Numbers', desc: 'Color the picture square by square', help: 'Pick a color at the bottom and paint the squares that have its number. You can tap them one by one or drag your finger across them.\nThe picture appears as you go. Paint every square to finish the level.', status: 'Left: {n}', hintText: 'Fill a few' },
    es: { name: 'Pinta por números', desc: 'Colorea el dibujo cuadro a cuadro', help: 'Elige un color abajo y pinta los cuadros que tienen su número. Puedes tocarlos uno a uno o arrastrar el dedo por encima.\nEl dibujo aparece poco a poco. Pinta todos los cuadros para superar el nivel.', status: 'Faltan: {n}', hintText: 'Rellena algunos' },
    fr: { name: 'Coloriage magique', desc: 'Coloriez l’image case par case', help: 'Choisissez une couleur en bas et peignez les cases qui portent son numéro. Touchez-les une par une ou faites glisser le doigt dessus.\nL’image apparaît au fur et à mesure. Peignez toutes les cases pour réussir le niveau.', status: 'Restent : {n}', hintText: 'En remplir quelques-unes' },
    pt: { name: 'Pinte por números', desc: 'Pinte o desenho quadrado por quadrado', help: 'Escolha uma cor embaixo e pinte os quadrados que têm o número dela. Você pode tocar um por um ou arrastar o dedo por cima.\nO desenho aparece aos poucos. Pinte todos os quadrados para passar de nível.', status: 'Faltam: {n}', hintText: 'Preencher alguns' },
  },
  start(ctx) {
    const pic = makePicture(ctx.rng, ctx.level, ctx.difficulty.d);
    const painted = pic.cells.map(() => false);
    const saved = ctx.saved<number[]>();
    saved?.forEach((i) => { if (i < painted.length) painted[i] = true; });
    ctx.autosave(() => (painted.some(Boolean) ? painted.flatMap((p, i) => (p ? [i] : [])) : undefined));
    const used = [...new Set(pic.cells)].sort((a, b) => a - b);
    let color = used.find((c) => pic.cells.some((v, i) => v === c && !painted[i])) ?? used[0];
    let over = false, drawing = false;

    const { board, cs } = makeBoard(ctx.root, pic.w, pic.h, { gap: 1, max: 40, reserveH: 90 });
    board.classList.add('pn-board');
    const cells = pic.cells.map((v, i) => {
      const el = h('div', { class: 'pn-cell', 'data-i': i }, String(v + 1));
      el.style.fontSize = Math.max(8, cs * 0.42) + 'px';
      board.append(el);
      return el;
    });
    const pad = h('div', { class: 'pn-pad' });
    ctx.root.append(board, pad);

    const left = () => painted.filter((p) => !p).length;
    function render() {
      pic.cells.forEach((v, i) => {
        const el = cells[i];
        el.classList.toggle('done', painted[i]);
        el.classList.toggle('mine', !painted[i] && v === color);
        el.style.background = painted[i] ? pic.palette[v] : v === color ? pale(pic.palette[v]) : '';
      });
      pad.replaceChildren(...used.map((c) => {
        const rest = pic.cells.filter((v, i) => v === c && !painted[i]).length;
        return h('button', { class: 'pn-color' + (c === color ? ' sel' : '') + (rest ? '' : ' finished'), style: `background:${pic.palette[c]}`, onclick: () => { color = c; ctx.sfx('tap'); render(); } }, rest ? String(c + 1) : '✓');
      }));
      ctx.setInfo(ctx.t('status', { n: left() }));
    }

    const paintAt = (i: number) => {
      if (over || painted[i]) return;
      if (pic.cells[i] !== color) { cells[i].classList.remove('wrong'); void cells[i].offsetWidth; cells[i].classList.add('wrong'); return; }
      painted[i] = true;
      const el = cells[i];
      el.classList.add('done');
      el.style.background = pic.palette[color];
      ctx.sfx('pop');
      if (!pic.cells.some((v, k) => v === color && !painted[k])) {
        const next = used.find((c) => pic.cells.some((v, k) => v === c && !painted[k]));
        if (next !== undefined) color = next;
        render();
      } else ctx.setInfo(ctx.t('status', { n: left() }));
      if (!left()) { over = true; board.classList.add('finished'); ctx.timeout(900, () => ctx.win()); }
    };
    const cellAt = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const i = el?.dataset?.i;
      return i === undefined ? -1 : Number(i);
    };
    ctx.listen(board, 'pointerdown', (e: PointerEvent) => { drawing = true; const i = cellAt(e); if (i >= 0) paintAt(i); });
    ctx.listen(board, 'pointermove', (e: PointerEvent) => { if (!drawing) return; const i = cellAt(e); if (i >= 0) paintAt(i); });
    ctx.listen(window, 'pointerup', () => (drawing = false));

    ctx.addTool('💡 ' + ctx.t('hintText'), () => {
      if (over) return;
      const todo = pic.cells.flatMap((v, i) => (v === color && !painted[i] ? [i] : []));
      todo.slice(0, 5).forEach(paintAt);
    });
    render();
  },
};

export default game;

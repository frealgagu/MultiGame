import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { cellSize } from './shared';

/** Paints a random landscape (sky, sun or moon, mountains, a few things on the ground) and returns it as an image URL. */
function paint(rng: Rng, w: number, hgt: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  const g = canvas.getContext('2d');
  if (!g) return '';
  const hue = rng.int(0, 359);
  const night = rng.chance(0.25);
  const sky = g.createLinearGradient(0, 0, 0, hgt);
  sky.addColorStop(0, night ? `hsl(${hue},45%,14%)` : `hsl(${hue},70%,62%)`);
  sky.addColorStop(1, night ? `hsl(${(hue + 40) % 360},45%,30%)` : `hsl(${(hue + 40) % 360},80%,85%)`);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, hgt);
  if (night) for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(255,255,255,${rng.next() * 0.8 + 0.2})`; g.fillRect(rng.int(0, w), rng.int(0, hgt * 0.55), 2, 2); }
  g.fillStyle = night ? '#f3f0d8' : '#ffd84d';
  g.beginPath();
  g.arc(rng.int(w * 0.15, w * 0.85), rng.int(hgt * 0.1, hgt * 0.3), w * 0.09, 0, Math.PI * 2);
  g.fill();
  if (!night) for (let k = 0; k < 3; k++) {
    const cx = rng.int(0, w), cy = rng.int(hgt * 0.08, hgt * 0.35), r = w * (0.04 + rng.next() * 0.04);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(cx + (j - 1.5) * r, cy + (j % 2) * r * 0.3, r, 0, Math.PI * 2); g.fill(); }
  }
  // Three layers of hills, darker towards the front.
  for (let layer = 0; layer < 3; layer++) {
    const base = hgt * (0.45 + layer * 0.14);
    g.fillStyle = `hsl(${(hue + 120 + layer * 25) % 360},${40 + layer * 10}%,${(night ? 22 : 48) - layer * 9}%)`;
    g.beginPath();
    g.moveTo(0, hgt);
    const peaks = rng.int(2, 5);
    for (let k = 0; k <= peaks * 2; k++) g.lineTo((w * k) / (peaks * 2), base - (k % 2 ? rng.int(hgt * 0.05, hgt * 0.2) : rng.int(0, hgt * 0.05)));
    g.lineTo(w, hgt);
    g.fill();
  }
  const things = ['🌲', '🌳', '🏠', '🐄', '🐑', '🌻', '🌷', '⛺', '🦌', '🐎', '🏡', '🌵', '🍄', '🐓'];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let k = 0; k < 7; k++) {
    const size = w * (0.07 + rng.next() * 0.07);
    g.font = `${size}px sans-serif`;
    g.fillText(rng.pick(things), rng.int(size, w - size), rng.int(hgt * 0.7, hgt - size * 0.6));
  }
  return canvas.toDataURL('image/jpeg', 0.85);
}

const game: GameDef = {
  id: 'jigsaw',
  icon: '🧩',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Jigsaw', desc: 'Put the picture back together', help: 'The picture is cut into pieces and mixed up. Tap a piece and then another one to swap them.\nOn hard levels the pieces are also turned: tap a selected piece again to rotate it.\nHold 👁️ to look at the whole picture.', status: 'In place: {a}/{b}', peek: 'Picture' },
    es: { name: 'Rompecabezas', desc: 'Vuelve a armar la imagen', help: 'La imagen está cortada en piezas mezcladas. Toca una pieza y luego otra para intercambiarlas.\nEn los niveles difíciles las piezas además están giradas: toca otra vez una pieza seleccionada para girarla.\nMantén pulsado 👁️ para ver la imagen completa.', status: 'En su sitio: {a}/{b}', peek: 'Imagen' },
    fr: { name: 'Puzzle', desc: 'Reconstituez l’image', help: 'L’image est découpée en pièces mélangées. Touchez une pièce puis une autre pour les échanger.\nAux niveaux difficiles, les pièces sont aussi tournées : touchez à nouveau une pièce sélectionnée pour la faire pivoter.\nMaintenez 👁️ pour voir l’image entière.', status: 'Bien placées : {a}/{b}', peek: 'Image' },
    pt: { name: 'Quebra-cabeça', desc: 'Monte a imagem de novo', help: 'A imagem está cortada em peças misturadas. Toque em uma peça e depois em outra para trocá-las.\nNos níveis difíceis as peças também estão giradas: toque de novo em uma peça selecionada para girá-la.\nSegure 👁️ para ver a imagem inteira.', status: 'No lugar: {a}/{b}', peek: 'Imagem' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const C = ctx.scale(3, 6);
    const R = C + 1;
    const rotate = d >= 0.65;
    const url = paint(ctx.rng, 600, Math.round((600 * R) / C));
    const count = R * C;
    // order[slot] = piece shown in that slot; rot[slot] = quarter turns of that piece.
    let order = ctx.rng.shuffle([...Array(count).keys()]);
    if (order.every((p, i) => p === i)) [order[0], order[1]] = [order[1], order[0]];
    let rot = order.map(() => (rotate ? ctx.rng.int(0, 3) : 0));
    const saved = ctx.saved<{ order: number[]; rot: number[] }>();
    if (saved?.order.length === count) ({ order, rot } = saved);
    ctx.autosave(() => ({ order, rot }));
    let sel = -1;

    const gap = 2;
    const cs = cellSize(ctx.root, C, R, gap, 10, 110);
    const board = h('div', { class: 'jg-board' });
    board.style.cssText = `grid-template-columns:repeat(${C},${cs}px);grid-template-rows:repeat(${R},${cs}px);gap:${gap}px`;
    const tiles = order.map((_, slot) => {
      const t = h('button', { class: 'jg-tile', onclick: () => tap(slot) });
      t.style.cssText = `width:${cs}px;height:${cs}px;background-image:url(${url});background-size:${C * cs}px ${R * cs}px`;
      board.append(t);
      return t;
    });
    const whole = h('div', { class: 'jg-whole' });
    whole.style.cssText = `width:${C * cs + (C - 1) * gap}px;height:${R * cs + (R - 1) * gap}px;background-image:url(${url})`;
    ctx.root.append(h('div', { class: 'jg-wrap' }, board, whole));

    const right = () => order.filter((p, i) => p === i && rot[i] === 0).length;

    function tap(slot: number) {
      if (sel < 0) { sel = slot; ctx.sfx('tap'); }
      else if (sel === slot) {
        if (rotate) { rot[slot] = (rot[slot] + 1) % 4; ctx.sfx('move'); }
        else sel = -1;
      } else {
        [order[sel], order[slot]] = [order[slot], order[sel]];
        [rot[sel], rot[slot]] = [rot[slot], rot[sel]];
        sel = -1;
        ctx.sfx('pop');
      }
      render();
      if (right() === count) { sel = -1; render(); ctx.win(); }
    }

    function render() {
      tiles.forEach((t, slot) => {
        const p = order[slot];
        t.style.backgroundPosition = `${-(p % C) * cs}px ${-Math.floor(p / C) * cs}px`;
        t.style.transform = `rotate(${rot[slot] * 90}deg)`;
        t.classList.toggle('sel', slot === sel);
        t.classList.toggle('home', p === slot && rot[slot] === 0);
      });
      ctx.setInfo(ctx.t('status', { a: right(), b: count }));
    }

    const peek = ctx.addTool('👁️ ' + ctx.t('peek'), () => {});
    const show = (on: boolean) => whole.classList.toggle('show', on);
    ctx.listen(peek, 'pointerdown', () => show(true));
    ctx.listen(peek, 'pointerup', () => show(false));
    ctx.listen(peek, 'pointerleave', () => show(false));
    render();
  },
};

export default game;

import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { EMOJIS } from './shared';

/** A tile at (x, y) in units of half a tile, on layer z. */
export interface TTile { x: number; y: number; z: number; kind: number }

const TRAY = 7;

/** Whether tile `t` has another tile on a higher layer overlapping it. */
export const covered = (tiles: TTile[], t: TTile) => tiles.some((o) => o.z > t.z && Math.abs(o.x - t.x) < 2 && Math.abs(o.y - t.y) < 2);

/**
 * Lays tiles out in layers and gives them kinds by playing the board backwards: tiles are taken free-first,
 * and every two triples taken are shuffled together. Playing in that order never holds more than five tiles
 * on the tray, so every board can be cleared.
 */
export function generate(rng: Rng, triples: number, kinds: number, layers: number, cols: number, rows: number): TTile[] {
  const want = triples * 3;
  const tiles: TTile[] = [];
  // Each layer is a grid, every other one shifted half a tile, filled symmetrically from the middle out.
  const perLayer = Math.ceil(want / layers);
  for (let z = 0; z < layers && tiles.length < want; z++) {
    const off = z % 2;
    const xs: number[] = [], ys: number[] = [];
    for (let x = off + z - (z % 2); x + 2 <= cols * 2 - z + (z % 2) - off && x <= cols * 2 - 2; x += 2) xs.push(x);
    for (let y = off + z - (z % 2); y + 2 <= rows * 2 - z + (z % 2) - off && y <= rows * 2 - 2; y += 2) ys.push(y);
    const mid = (cols * 2 - 2) / 2;
    const cells = rng.shuffle(ys.flatMap((y) => xs.filter((x) => x <= mid).map((x) => [x, y])));
    let placed = 0;
    for (const [x, y] of cells) {
      if (placed >= perLayer || tiles.length >= want) break;
      const mirror = cols * 2 - 2 - x;
      tiles.push({ x, y, z, kind: -1 });
      placed++;
      if (mirror !== x && tiles.length < want) { tiles.push({ x: mirror, y, z, kind: -1 }); placed++; }
    }
  }
  while (tiles.length % 3) tiles.pop();
  const left = tiles.slice();
  const order: TTile[] = [];
  while (left.length) {
    const free = left.filter((t) => !covered(left, t));
    const t = rng.pick(free);
    order.push(t);
    left.splice(left.indexOf(t), 1);
  }
  const kindsUsed = rng.shuffle(Array.from({ length: Math.min(kinds, EMOJIS.length) }, (_, k) => k));
  for (let i = 0; i < order.length; i += 6) {
    const block = order.slice(i, i + 6);
    const a = rng.pick(kindsUsed), b = rng.pick(kindsUsed);
    const labels = rng.shuffle(block.length === 6 ? [a, a, a, b, b, b] : [a, a, a]);
    block.forEach((t, k) => (t.kind = labels[k]));
  }
  return tiles;
}

/** Puts a tile on the tray next to its equals; three equal tiles leave. Returns how many tiles left. */
export function addToTray(tray: number[], kind: number): number {
  const at = tray.lastIndexOf(kind);
  tray.splice(at < 0 ? tray.length : at + 1, 0, kind);
  if (tray.filter((k) => k === kind).length >= 3) {
    for (let n = 0; n < 3; n++) tray.splice(tray.indexOf(kind), 1);
    return 3;
  }
  return 0;
}

const game: GameDef = {
  id: 'triple-tiles',
  icon: '🎴',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Triple Tiles', desc: 'Pick tiles and match three equal ones on the tray', help: 'Tap a tile that is not covered to move it to the tray below. Three equal tiles on the tray disappear.\nThe tray holds seven tiles: if it fills up, you lose. Clear the board to win. ↩️ puts the last tile back (three times per level).', status: 'Tiles left: {n}', full: 'The tray is full' },
    es: { name: 'Triple match', desc: 'Toma fichas y junta tres iguales en la bandeja', help: 'Toca una ficha que no esté tapada para llevarla a la bandeja de abajo. Tres fichas iguales en la bandeja desaparecen.\nEn la bandeja caben siete fichas: si se llena, pierdes. Vacía el tablero para ganar. ↩️ devuelve la última ficha (tres veces por nivel).', status: 'Fichas: {n}', full: 'La bandeja está llena' },
    fr: { name: 'Triple tuiles', desc: 'Prenez des tuiles et réunissez-en trois pareilles', help: 'Touchez une tuile non couverte pour l’envoyer sur le plateau du bas. Trois tuiles pareilles sur le plateau disparaissent.\nLe plateau contient sept tuiles : s’il est plein, vous perdez. Videz le plateau de jeu pour gagner. ↩️ remet la dernière tuile (trois fois par niveau).', status: 'Tuiles : {n}', full: 'Le plateau est plein' },
    pt: { name: 'Trio de peças', desc: 'Pegue peças e junte três iguais na bandeja', help: 'Toque em uma peça que não esteja coberta para levá-la à bandeja de baixo. Três peças iguais na bandeja desaparecem.\nA bandeja comporta sete peças: se encher, você perde. Esvazie o tabuleiro para ganhar. ↩️ devolve a última peça (três vezes por nível).', status: 'Peças: {n}', full: 'A bandeja está cheia' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const triples = ctx.scale(6, 24);
    const kinds = ctx.scale(5, 14);
    const layers = d < 0.2 ? 2 : d < 0.5 ? 3 : d < 0.8 ? 4 : 5;
    const cols = 7, rows = 8;
    let tiles = generate(ctx.rng, triples, kinds, layers, cols, rows);
    let tray: number[] = [];
    let undos = 3;
    let lastTaken: TTile | null = null;
    const saved = ctx.saved<{ tiles: TTile[]; tray: number[]; undos: number }>();
    if (saved?.tiles) ({ tiles, tray, undos } = saved);
    ctx.autosave(() => ({ tiles, tray, undos }));
    let over = false;

    const area = h('div', { class: 'tt-area' });
    const trayEl = h('div', { class: 'tt-tray' });
    ctx.root.append(h('div', { class: 'stack tt-stack' }, area, trayEl));
    const width = Math.min((ctx.root.clientWidth || 360) - 16, 460);
    const unit = Math.min(width / (cols * 2 + 1), ((ctx.root.clientHeight || 560) - 150) / (rows * 2 + 1));
    area.style.cssText = `width:${unit * (cols * 2 + 1)}px;height:${unit * (rows * 2 + 1)}px`;
    const size = unit * 2;

    function render() {
      area.replaceChildren(...tiles.slice().sort((a, b) => a.z - b.z).map((t) => {
        const blocked = covered(tiles, t);
        const el = h('button', { class: 'tt-tile' + (blocked ? ' blocked' : ''), onclick: () => take(t) }, EMOJIS[t.kind]);
        el.style.cssText = `left:${t.x * unit + t.z * 2}px;top:${t.y * unit - t.z * 3}px;width:${size - 2}px;height:${size - 2}px;font-size:${size * 0.55}px;z-index:${t.z + 1}`;
        return el;
      }));
      trayEl.replaceChildren(...Array.from({ length: TRAY }, (_, k) => h('div', { class: 'tt-slot' }, k < tray.length ? EMOJIS[tray[k]] : '')));
      ctx.setInfo(ctx.t('status', { n: tiles.length }));
    }

    function take(t: TTile) {
      if (over || covered(tiles, t)) return;
      tiles = tiles.filter((x) => x !== t);
      const cleared = addToTray(tray, t.kind);
      lastTaken = cleared ? null : t;
      ctx.sfx(cleared ? 'good' : 'tap');
      render();
      if (!tiles.length && !tray.length) { over = true; ctx.win(); return; }
      if (tray.length >= TRAY) { over = true; ctx.timeout(300, () => ctx.gameOver({ text: ctx.t('full') })); }
    }

    ctx.addTool('↩️', () => {
      if (over || !lastTaken || undos <= 0) { ctx.sfx('bad'); return; }
      tray.splice(tray.lastIndexOf(lastTaken.kind), 1);
      tiles.push(lastTaken);
      lastTaken = null;
      undos--;
      ctx.sfx('move');
      render();
    });
    render();
  },
};

export default game;

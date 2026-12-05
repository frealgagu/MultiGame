import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';
import { EMOJIS } from './shared';

/** A tile at (x, y) in units of half a tile, on layer z. */
export interface MTile { x: number; y: number; z: number; kind: number }

const overlaps = (a: MTile, b: MTile) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

/** A tile is free when nothing lies on it and one of its long sides (left or right) is open. */
export function isFree(tiles: MTile[], t: MTile): boolean {
  if (tiles.some((o) => o.z > t.z && overlaps(o, t))) return false;
  const side = (dx: number) => tiles.some((o) => o !== t && o.z === t.z && o.x === t.x + dx && Math.abs(o.y - t.y) < 2);
  return !side(-2) || !side(2);
}

/** A pyramid of layers, each smaller than the one below; always an even number of tiles. */
export function layout(rng: Rng, cols: number, rows: number, layers: number): MTile[] {
  const tiles: MTile[] = [];
  for (let z = 0; z < layers; z++) {
    const w = cols - 2 * z, hh = rows - 2 * z;
    if (w < 1 || hh < 1) break;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      // Trim corners of the bottom layer for a rounder shape.
      const corner = z === 0 && (x === 0 || x === w - 1) && (y === 0 || y === hh - 1);
      if (corner && rng.chance(0.7)) continue;
      tiles.push({ x: (x + z) * 2, y: (y + z) * 2, z, kind: -1 });
    }
  }
  if (tiles.length % 2) tiles.splice(tiles.findIndex((t) => t.z === 0), 1);
  return tiles;
}

/**
 * Gives the tiles kinds in pairs by taking two free tiles at a time until none are left,
 * so the board can always be cleared in that order. Returns false if it got stuck.
 */
export function assignPairs(rng: Rng, tiles: MTile[], kinds: number, labels?: number[]): boolean {
  for (let attempt = 0; attempt < 60; attempt++) {
    const left = tiles.slice();
    const pairs: [MTile, MTile][] = [];
    while (left.length) {
      const free = rng.shuffle(left.filter((t) => isFree(left, t)));
      if (free.length < 2) break;
      const [a, b] = free;
      pairs.push([a, b]);
      left.splice(left.indexOf(a), 1);
      left.splice(left.indexOf(b), 1);
    }
    if (left.length) continue;
    // Either the given kinds (one per pair) or a cycle through `kinds` of them.
    const pool = labels ? rng.shuffle(labels.slice()) : rng.shuffle(Array.from({ length: Math.min(kinds, EMOJIS.length) }, (_, k) => k));
    pairs.forEach(([a, b], k) => { a.kind = b.kind = pool[k % pool.length]; });
    return true;
  }
  return false;
}

export function freePairs(tiles: MTile[]): [MTile, MTile][] {
  const free = tiles.filter((t) => isFree(tiles, t));
  const out: [MTile, MTile][] = [];
  for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (free[i].kind === free[j].kind) out.push([free[i], free[j]]);
  return out;
}

const game: GameDef = {
  id: 'mahjong',
  icon: '🀄',
  category: 'puzzle',
  mode: 'levels',
  strings: {
    en: { name: 'Mahjong Solitaire', desc: 'Remove the tiles in equal free pairs', help: 'Tap two equal tiles to remove them. Only free tiles can be taken: nothing on top, and nothing on their left or on their right.\nClear every tile to win. 💡 shows a pair and 🔀 shuffles the tiles left when you are stuck.', status: 'Tiles: {n} · Pairs available: {p}', stuck: 'No pairs left: shuffle the tiles' },
    es: { name: 'Mahjong solitario', desc: 'Retira las fichas en parejas libres iguales', help: 'Toca dos fichas iguales para quitarlas. Solo puedes tomar fichas libres: sin nada encima y sin nada a su izquierda o a su derecha.\nQuita todas las fichas para ganar. 💡 muestra una pareja y 🔀 mezcla las fichas que quedan si te atascas.', status: 'Fichas: {n} · Parejas posibles: {p}', stuck: 'No quedan parejas: mezcla las fichas' },
    fr: { name: 'Mahjong solitaire', desc: 'Retirez les tuiles par paires libres identiques', help: 'Touchez deux tuiles identiques pour les retirer. Seules les tuiles libres se prennent : rien dessus, et rien à leur gauche ou à leur droite.\nRetirez toutes les tuiles pour gagner. 💡 montre une paire et 🔀 mélange les tuiles restantes si vous êtes bloqué.', status: 'Tuiles : {n} · Paires possibles : {p}', stuck: 'Plus de paires : mélangez les tuiles' },
    pt: { name: 'Mahjong paciência', desc: 'Retire as peças em pares livres iguais', help: 'Toque em duas peças iguais para tirá-las. Só dá para pegar peças livres: nada em cima e nada à esquerda ou à direita.\nTire todas as peças para ganhar. 💡 mostra um par e 🔀 embaralha as peças restantes se você travar.', status: 'Peças: {n} · Pares possíveis: {p}', stuck: 'Sem pares: embaralhe as peças' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const cols = ctx.scale(5, 8), rows = ctx.scale(4, 7);
    const layers = d < 0.25 ? 2 : d < 0.6 ? 3 : 4;
    const kinds = ctx.scale(6, 30);
    let tiles = layout(ctx.rng, cols, rows, layers);
    assignPairs(ctx.rng, tiles, kinds);
    const saved = ctx.saved<{ tiles: MTile[] }>();
    if (saved?.tiles) tiles = saved.tiles;
    ctx.autosave(() => ({ tiles }));
    let sel: MTile | null = null;
    let hint: MTile[] = [];

    const area = h('div', { class: 'tt-area mj-area' });
    ctx.root.append(area);
    const W = Math.min((ctx.root.clientWidth || 360) - 16, 520);
    const Hh = (ctx.root.clientHeight || 560) - 30;
    // Tiles are taller than wide: 2 half-units across, 2.6 down.
    const unit = Math.min(W / (cols * 2 + 1), Hh / (rows * 2.6 + 1));
    area.style.cssText = `width:${unit * (cols * 2 + 1)}px;height:${unit * (rows * 2.6 + 1)}px`;

    function render() {
      const pairs = freePairs(tiles);
      area.replaceChildren(...tiles.slice().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x).map((t) => {
        const free = isFree(tiles, t);
        const el = h('button', { class: 'tt-tile mj-tile' + (free ? '' : ' blocked') + (t === sel ? ' sel' : '') + (hint.includes(t) ? ' hint' : ''), onclick: () => tap(t) }, EMOJIS[t.kind]);
        el.style.cssText = `left:${t.x * unit + t.z * 3}px;top:${t.y * 1.3 * unit - t.z * 4}px;width:${unit * 2 - 2}px;height:${unit * 2.6 - 2}px;font-size:${unit * 1.15}px;z-index:${t.z * 100 + t.y}`;
        return el;
      }));
      ctx.setInfo(tiles.length && !pairs.length ? ctx.t('stuck') : ctx.t('status', { n: tiles.length, p: pairs.length }));
    }

    function tap(t: MTile) {
      if (!isFree(tiles, t)) { ctx.sfx('bad'); return; }
      if (!sel || sel === t) { sel = sel === t ? null : t; ctx.sfx('tap'); render(); return; }
      if (sel.kind !== t.kind) { sel = t; ctx.sfx('tap'); render(); return; }
      tiles = tiles.filter((x) => x !== t && x !== sel);
      sel = null;
      hint = [];
      ctx.sfx('good');
      render();
      if (!tiles.length) ctx.win();
    }

    ctx.addTool('💡 ' + ctx.t('hint'), () => {
      const p = freePairs(tiles)[0];
      hint = p ? [...p] : [];
      render();
    });
    ctx.addTool('🔀', () => {
      // Deal the kinds that are left again, in a way that can still be cleared.
      const kindsLeft = tiles.map((t) => t.kind).sort((a, b) => a - b);
      const labels = kindsLeft.filter((_, k) => k % 2 === 0);
      const copy = tiles.map((t) => ({ ...t }));
      if (!assignPairs(ctx.rng, copy, 0, labels)) { ctx.sfx('bad'); return; }
      tiles = copy;
      sel = null;
      hint = [];
      ctx.sfx('move');
      render();
    });
    render();
  },
};

export default game;

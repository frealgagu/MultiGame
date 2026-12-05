import { h } from '../core/dom';
import type { GameDef, Rng } from '../core/types';

export type Tile = [number, number];

const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export function fullSet(): Tile[] {
  const out: Tile[] = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) out.push([a, b]);
  return out;
}

/** Ends where `t` can go: 'L' (left end), 'R' (right end). Both when the line is empty. */
export function sidesFor(chain: Tile[], t: Tile): ('L' | 'R')[] {
  if (!chain.length) return ['R'];
  const l = chain[0][0], r = chain[chain.length - 1][1];
  const out: ('L' | 'R')[] = [];
  if (t[0] === l || t[1] === l) out.push('L');
  if (t[0] === r || t[1] === r) out.push('R');
  return out;
}

/** Puts `t` at one end, turned so it matches. */
export function place(chain: Tile[], t: Tile, side: 'L' | 'R'): Tile[] {
  if (!chain.length) return [t];
  if (side === 'L') {
    const l = chain[0][0];
    return [t[1] === l ? t : [t[1], t[0]], ...chain];
  }
  const r = chain[chain.length - 1][1];
  return [...chain, t[0] === r ? t : [t[1], t[0]]];
}

export const pips = (hand: Tile[]) => hand.reduce((s, t) => s + t[0] + t[1], 0);

/** The computer's play: the heaviest tile, preferring ends the player has shown they lack and keeping numbers varied. */
export function choose(chain: Tile[], hand: Tile[], lacks: Set<number>, smart: boolean, rng: Rng): { tile: Tile; side: 'L' | 'R' } | null {
  const options = hand.flatMap((tile) => sidesFor(chain, tile).map((side) => ({ tile, side })));
  if (!options.length) return null;
  if (!smart) return rng.pick(options);
  let best = options[0], bestScore = -Infinity;
  for (const o of options) {
    const next = place(chain, o.tile, o.side);
    const ends = [next[0][0], next[next.length - 1][1]];
    const rest = hand.filter((t) => t !== o.tile);
    let s = o.tile[0] + o.tile[1];
    if (o.tile[0] === o.tile[1]) s += 4;
    ends.forEach((e) => { if (lacks.has(e)) s += 6; if (rest.some((t) => t[0] === e || t[1] === e)) s += 3; });
    s += rng.next();
    if (s > bestScore) { bestScore = s; best = o; }
  }
  return best;
}

const game: GameDef = {
  id: 'dominoes',
  icon: '🎲',
  category: 'board',
  mode: 'levels',
  strings: {
    en: { name: 'Dominoes', desc: 'Play all your tiles before the computer', help: 'Tap a tile from your hand to put it at an end of the line where the numbers match. If it fits at both ends, tap the end where you want it.\nIf you cannot play, draw from the pile; when the pile is empty, you pass. The first to play all their tiles wins. If nobody can play, whoever has fewer points in hand wins.', status: 'Pile: {n} · Computer: {c} tiles', draw: 'Draw', pass: 'Pass', passed: 'The computer passes', lost: 'The computer played all its tiles', blocked: 'Nobody can play: you have {a} points and the computer {b}' },
    es: { name: 'Dominó', desc: 'Juega todas tus fichas antes que la máquina', help: 'Toca una ficha de tu mano para ponerla en un extremo de la línea donde coincidan los números. Si cabe en los dos extremos, toca el extremo donde la quieres.\nSi no puedes jugar, roba del pozo; si el pozo está vacío, pasas. Gana quien primero juegue todas sus fichas. Si nadie puede jugar, gana quien tenga menos puntos en la mano.', status: 'Pozo: {n} · Máquina: {c} fichas', draw: 'Robar', pass: 'Pasar', passed: 'La máquina pasa', lost: 'La máquina jugó todas sus fichas', blocked: 'Nadie puede jugar: tienes {a} puntos y la máquina {b}' },
    fr: { name: 'Dominos', desc: 'Posez tous vos dominos avant l’ordinateur', help: 'Touchez un domino de votre main pour le poser à un bout de la ligne où les nombres correspondent. S’il va aux deux bouts, touchez le bout voulu.\nSi vous ne pouvez pas jouer, piochez ; quand la pioche est vide, vous passez. Le premier qui pose tous ses dominos gagne. Si personne ne peut jouer, celui qui a le moins de points en main gagne.', status: 'Pioche : {n} · Ordinateur : {c} dominos', draw: 'Piocher', pass: 'Passer', passed: 'L’ordinateur passe', lost: 'L’ordinateur a posé tous ses dominos', blocked: 'Personne ne peut jouer : vous avez {a} points et l’ordinateur {b}' },
    pt: { name: 'Dominó', desc: 'Jogue todas as suas peças antes do computador', help: 'Toque em uma peça da sua mão para colocá-la em uma ponta da linha onde os números coincidam. Se couber nas duas pontas, toque na ponta desejada.\nSe não puder jogar, compre do monte; se o monte estiver vazio, você passa. Ganha quem jogar todas as peças primeiro. Se ninguém puder jogar, ganha quem tiver menos pontos na mão.', status: 'Monte: {n} · Computador: {c} peças', draw: 'Comprar', pass: 'Passar', passed: 'O computador passa', lost: 'O computador jogou todas as peças', blocked: 'Ninguém pode jogar: você tem {a} pontos e o computador {b}' },
  },
  start(ctx) {
    const { d } = ctx.difficulty;
    const smart = d >= 0.2;
    const tiles = ctx.rng.shuffle(fullSet());
    let state = { mine: tiles.slice(0, 7), cpu: tiles.slice(7, 14), pile: tiles.slice(14), chain: [] as Tile[], passes: 0 };
    const saved = ctx.saved<typeof state>();
    if (saved?.mine) state = saved;
    ctx.autosave(() => (state.chain.length ? state : undefined));
    const lacks = new Set<number>();
    let busy = false;
    let pending: Tile | null = null;
    let msg = '';

    const tileEl = (t: Tile, cls = '') => h('div', { class: 'dm-tile ' + cls },
      ...t.map((v) => h('div', { class: 'dm-half' }, ...Array.from({ length: 9 }, (_, k) => h('i', { class: PIPS[v].includes(k) ? 'on' : '' })))));
    const lineEl = h('div', { class: 'dm-line' });
    const handEl = h('div', { class: 'dm-hand' });
    const cpuEl = h('div', { class: 'dm-cpu' });
    ctx.root.append(h('div', { class: 'stack dm-stack' }, cpuEl, lineEl, handEl));

    const playable = (t: Tile) => sidesFor(state.chain, t).length > 0;
    const canPlay = () => state.mine.some(playable);

    function render() {
      cpuEl.replaceChildren(...state.cpu.map(() => h('div', { class: 'dm-back' })));
      lineEl.replaceChildren(...state.chain.map((t, k) => {
        const end = k === 0 ? 'L' : k === state.chain.length - 1 ? 'R' : '';
        const target = !!pending && !!end && sidesFor(state.chain, pending).includes(end as 'L' | 'R');
        const el = tileEl(t, (t[0] === t[1] ? 'double ' : '') + (target ? 'target' : ''));
        if (target) el.onclick = () => put(pending!, end as 'L' | 'R');
        // With one tile, it is both ends.
        if (pending && state.chain.length === 1 && sidesFor(state.chain, pending).length) el.onclick = () => put(pending!, sidesFor(state.chain, pending!)[0]);
        return el;
      }));
      handEl.replaceChildren(...state.mine.map((t) => {
        const el = tileEl(t, (busy || !playable(t) ? 'off' : '') + (pending === t ? ' sel' : ''));
        el.onclick = () => choosePlay(t);
        return el;
      }));
      ctx.setInfo(msg || ctx.t('status', { n: state.pile.length, c: state.cpu.length }));
    }

    function endRound(): boolean {
      if (!state.mine.length) { ctx.win(); return true; }
      if (!state.cpu.length) { ctx.gameOver({ text: ctx.t('lost') }); return true; }
      if (state.passes >= 2) {
        const a = pips(state.mine), b = pips(state.cpu);
        const text = ctx.t('blocked', { a, b });
        if (a < b) ctx.win({ text }); else ctx.gameOver({ text });
        return true;
      }
      return false;
    }

    function computer() {
      msg = '';
      let move = choose(state.chain, state.cpu, lacks, smart, ctx.rng);
      while (!move && state.pile.length) {
        state.cpu.push(state.pile.pop()!);
        move = choose(state.chain, state.cpu, lacks, smart, ctx.rng);
      }
      if (move) {
        state.chain = place(state.chain, move.tile, move.side);
        state.cpu = state.cpu.filter((t) => t !== move!.tile);
        state.passes = 0;
        ctx.sfx('pop');
      } else {
        state.passes++;
        msg = ctx.t('passed');
      }
      busy = false;
      render();
      if (endRound()) return;
      if (!canPlay() && !state.pile.length) ctx.timeout(700, () => { state.passes++; lacks.add(state.chain[0][0]); lacks.add(state.chain[state.chain.length - 1][1]); if (!endRound()) { busy = true; render(); ctx.timeout(500, computer); } });
    }

    function put(t: Tile, side: 'L' | 'R') {
      state.chain = place(state.chain, t, side);
      state.mine = state.mine.filter((x) => x !== t);
      state.passes = 0;
      pending = null;
      msg = '';
      ctx.sfx('tap');
      busy = true;
      render();
      if (endRound()) return;
      ctx.timeout(600, computer);
    }

    function choosePlay(t: Tile) {
      if (busy) return;
      const sides = sidesFor(state.chain, t);
      if (!sides.length) { ctx.sfx('bad'); ctx.vibrate(); return; }
      const distinct = sides.length === 2 && state.chain.length > 1 && place(state.chain, t, 'L')[0][0] !== place(state.chain, t, 'R').at(-1)![1];
      if (!distinct) { put(t, sides[0]); return; }
      pending = pending === t ? null : t;
      render();
    }

    ctx.addTool('🂠 ' + ctx.t('draw'), () => {
      if (busy || canPlay()) { if (canPlay()) { ctx.sfx('bad'); } return; }
      if (state.pile.length) {
        // Not having a number tells the computer something.
        if (state.chain.length) { lacks.add(state.chain[0][0]); lacks.add(state.chain[state.chain.length - 1][1]); }
        state.mine.push(state.pile.pop()!);
        ctx.sfx('move');
        render();
        return;
      }
      state.passes++;
      busy = true;
      render();
      if (!endRound()) ctx.timeout(500, computer);
    });
    render();
  },
};

export default game;

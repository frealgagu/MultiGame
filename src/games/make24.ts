import { h } from '../core/dom';
import type { GameDef } from '../core/types';

type Num = { n: number; d: number };
type Op = '+' | '−' | '×' | '÷';

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n: number, d = 1): Num => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
};
const apply = (a: Num, b: Num, op: Op): Num | null => {
  switch (op) {
    case '+': return frac(a.n * b.d + b.n * a.d, a.d * b.d);
    case '−': return frac(a.n * b.d - b.n * a.d, a.d * b.d);
    case '×': return frac(a.n * b.n, a.d * b.d);
    case '÷': return b.n === 0 ? null : frac(a.n * b.d, a.d * b.n);
  }
};
const show = (x: Num) => (x.d === 1 ? String(x.n) : `${x.n}/${x.d}`);

/** Returns an expression reaching the target, or null. `whole`: only whole intermediate results. */
function solve(items: { v: Num; e: string }[], target: number, whole = false): string | null {
  if (items.length === 1) return items[0].v.d === 1 && items[0].v.n === target ? items[0].e : null;
  for (let i = 0; i < items.length; i++) for (let j = 0; j < items.length; j++) {
    if (i === j) continue;
    const rest = items.filter((_, k) => k !== i && k !== j);
    for (const op of ['+', '−', '×', '÷'] as Op[]) {
      if ((op === '+' || op === '×') && i > j) continue;
      const v = apply(items[i].v, items[j].v, op);
      if (!v || (whole && v.d !== 1)) continue;
      const r = solve([...rest, { v, e: `(${items[i].e} ${op} ${items[j].e})` }], target, whole);
      if (r) return r;
    }
  }
  return null;
}

const game: GameDef = {
  id: 'make24',
  icon: '🎯',
  category: 'numbers',
  mode: 'levels',
  strings: {
    en: { name: 'Make 24', desc: 'Combine four numbers to reach the target', help: 'Use all four numbers exactly once with +, −, × and ÷ to reach the target.\nTap a number, then an operation, then another number: the two are replaced by the result. Keep going until one number is left.', goal: 'Make {n}', solution: 'Solution: {s}' },
    es: { name: 'Llega a 24', desc: 'Combina cuatro números para llegar al objetivo', help: 'Usa los cuatro números una sola vez con +, −, × y ÷ para llegar al objetivo.\nToca un número, luego una operación y luego otro número: ambos se sustituyen por el resultado. Sigue hasta que quede un solo número.', goal: 'Consigue {n}', solution: 'Solución: {s}' },
    fr: { name: 'Faire 24', desc: 'Combinez quatre nombres pour atteindre la cible', help: "Utilisez les quatre nombres une seule fois avec +, −, × et ÷ pour atteindre la cible.\nTouchez un nombre, puis une opération, puis un autre nombre : les deux sont remplacés par le résultat. Continuez jusqu'à ce qu'il reste un seul nombre.", goal: 'Faites {n}', solution: 'Solution : {s}' },
    pt: { name: 'Chegue a 24', desc: 'Combine quatro números para chegar ao alvo', help: 'Use os quatro números uma única vez com +, −, × e ÷ para chegar ao alvo.\nToque em um número, depois em uma operação e depois em outro número: os dois são trocados pelo resultado. Continue até sobrar um número.', goal: 'Faça {n}', solution: 'Solução: {s}' },
  },
  start(ctx) {
    const { d, tier } = ctx.difficulty;
    const target = d < 0.4 ? 24 : ctx.rng.pick([10, 12, 18, 20, 24, 30, 36, 42, 48]);
    const max = d < 0.3 ? 9 : 13;
    let start: number[] = [];
    let solution: string | null = null;
    for (let tries = 0; !solution; tries++) {
      start = Array.from({ length: 4 }, () => ctx.rng.int(1, max));
      const items = start.map((n) => ({ v: frac(n), e: String(n) }));
      solution = solve(items, target);
      // Extreme levels need a fraction along the way: no solution using whole numbers only.
      if (solution && tier === 'extreme' && tries < 400 && solve(items, target, true)) solution = null;
    }

    let cards: Num[] = [];
    let history: Num[][] = [];
    let pick = -1;
    let op: Op | null = null;

    const cardsEl = h('div', { class: 'm24-cards' });
    const opsEl = h('div', { class: 'm24-ops' },
      (['+', '−', '×', '÷'] as Op[]).map((o) => h('button', { 'data-op': o, onclick: () => { if (pick >= 0) { op = op === o ? null : o; ctx.sfx('tap'); render(); } } }, o)));
    ctx.root.append(h('div', { class: 'stack' }, h('div', { class: 'big-text' }, '🎯 ' + ctx.t('goal', { n: target })), cardsEl, opsEl));

    const reset = () => { cards = start.map((n) => frac(n)); history = []; pick = -1; op = null; render(); };
    ctx.autosave(() => (history.length ? { cards, history } : undefined));

    function tapCard(i: number) {
      if (pick < 0 || op === null) { pick = pick === i ? -1 : i; op = null; ctx.sfx('tap'); render(); return; }
      if (i === pick) { pick = -1; op = null; render(); return; }
      const r = apply(cards[pick], cards[i], op);
      if (!r) { ctx.sfx('bad'); return; }
      history.push(cards.slice());
      const next = cards.filter((_, k) => k !== pick && k !== i);
      next.splice(Math.min(i, next.length), 0, r);
      cards = next;
      pick = cards.indexOf(r);
      op = null;
      ctx.sfx('pop');
      render();
      if (cards.length === 1) {
        if (r.d === 1 && r.n === target) ctx.win();
        else { ctx.sfx('bad'); ctx.timeout(700, reset); }
      }
    }

    function render() {
      cardsEl.replaceChildren(...cards.map((c, i) => h('button', { class: 'm24-card' + (i === pick ? ' sel' : ''), onclick: () => tapCard(i) }, show(c))));
      opsEl.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', (b as HTMLElement).dataset.op === op));
    }

    ctx.addTool('↶ ' + ctx.t('undo'), () => { if (history.length) { cards = history.pop()!; pick = -1; op = null; render(); } });
    ctx.addTool('💡 ' + ctx.t('hint'), () => ctx.setInfo(ctx.t('solution', { s: solution!.replace(/^\((.*)\)$/, '$1') })));
    reset();
    const saved = ctx.saved<{ cards: Num[]; history: Num[][] }>();
    if (saved && saved.cards.length > 1) { cards = saved.cards; history = saved.history; render(); }
  },
};

export default game;

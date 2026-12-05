import { h } from '../core/dom';
import type { GameContext, Rng } from '../core/types';

/** Shared card table used by the solitaire games. */
/** `id` tells apart identical cards when a game uses more than one deck. */
export interface Card { suit: number; rank: number; up: boolean; id?: number }

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const isRed = (c: Card) => c.suit === 1 || c.suit === 2;
export const cardId = (c: Card) => c.id ?? c.suit * 13 + c.rank - 1;

export function deck(rng: Rng): Card[] {
  const cards: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) cards.push({ suit: s, rank: r, up: false });
  return rng.shuffle(cards);
}

export interface Pile {
  cards: Card[];
  x: number;
  y: number;
  /** Fanned piles spread their cards downwards. */
  fan: boolean;
  /** Text shown on an empty pile. */
  label?: string;
}

export interface TableHandlers {
  canDrag(pile: number, index: number): boolean;
  /** Returns true when the move was made. */
  drop(from: number, index: number, to: number): boolean;
  /** Tap on a card (index) or on an empty pile (index -1). */
  tap(pile: number, index: number): void;
}

export class Table {
  readonly el: HTMLElement;
  readonly cw: number;
  readonly ch: number;
  readonly gap: number;
  private els = new Map<number, HTMLElement>();
  private slots: HTMLElement[] = [];
  private piles: Pile[] = [];
  private offsets: number[][] = [];

  constructor(private ctx: GameContext, cols: number, private handlers: TableHandlers) {
    const width = Math.min((ctx.root.clientWidth || 360) - 8, 640);
    this.gap = Math.max(3, Math.round(width * 0.012));
    this.cw = Math.floor((width - this.gap * (cols + 1)) / cols);
    this.ch = Math.round(this.cw * 1.4);
    this.el = h('div', { class: 'table' });
    this.el.style.cssText = `width:${width}px;height:100%;--cw:${this.cw}px;--ch:${this.ch}px`;
    ctx.root.append(this.el);
  }

  /** Left position of column `i`. */
  col(i: number): number {
    return this.gap + i * (this.cw + this.gap);
  }

  render(piles: Pile[]): void {
    this.piles = piles;
    const height = this.el.clientHeight || 600;
    if (this.slots.length !== piles.length) {
      this.slots.forEach((s) => s.remove());
      this.slots = piles.map((p, i) => {
        const s = h('div', { class: 'slot' }, p.label ?? '');
        s.style.cssText = `width:${this.cw}px;height:${this.ch}px;transform:translate(${p.x}px,${p.y}px)`;
        s.addEventListener('click', () => this.handlers.tap(i, -1));
        this.el.append(s);
        return s;
      });
    }
    let z = 1;
    const seen = new Set<number>();
    this.offsets = piles.map((p) => {
      const offs: number[] = [];
      if (!p.fan) return p.cards.map(() => 0);
      const downStep = this.ch * 0.14, upStep = this.ch * 0.3;
      const natural = p.cards.reduce((s, _c, i) => s + (i ? (p.cards[i - 1].up ? upStep : downStep) : 0), 0);
      const avail = height - p.y - this.ch - 4;
      const k = natural > avail && natural > 0 ? avail / natural : 1;
      let y = 0;
      p.cards.forEach((_, i) => {
        if (i) y += (p.cards[i - 1].up ? upStep : downStep) * k;
        offs.push(y);
      });
      return offs;
    });
    piles.forEach((p, pi) => {
      p.cards.forEach((c, ci) => {
        const id = cardId(c);
        seen.add(id);
        let el = this.els.get(id);
        if (!el) {
          el = this.makeCard(c);
          this.els.set(id, el);
          this.el.append(el);
        }
        el.classList.toggle('up', c.up);
        el.dataset.pile = String(pi);
        el.dataset.index = String(ci);
        el.style.zIndex = String(z++);
        el.style.transform = `translate(${p.x}px,${p.y + this.offsets[pi][ci]}px)`;
      });
    });
    for (const [id, el] of this.els) if (!seen.has(id)) { el.remove(); this.els.delete(id); }
  }

  private makeCard(c: Card): HTMLElement {
    const color = isRed(c) ? 'red' : 'black';
    const el = h('div', { class: `pcard ${color}` },
      h('div', { class: 'pc-face' },
        h('span', { class: 'pc-corner' }, RANKS[c.rank], h('br'), SUITS[c.suit]),
        h('span', { class: 'pc-center' }, c.rank > 10 ? RANKS[c.rank] : SUITS[c.suit]),
      ),
      h('div', { class: 'pc-back' }),
    );
    el.style.width = this.cw + 'px';
    el.style.height = this.ch + 'px';
    el.style.fontSize = this.cw * 0.3 + 'px';
    el.addEventListener('pointerdown', (ev) => this.pointerDown(el, ev));
    return el;
  }

  private pointerDown(el: HTMLElement, ev: PointerEvent): void {
    const pi = Number(el.dataset.pile), ci = Number(el.dataset.index);
    const start = { x: ev.clientX, y: ev.clientY };
    const draggable = this.handlers.canDrag(pi, ci);
    const moving = draggable
      ? this.piles[pi].cards.slice(ci).map((c) => this.els.get(cardId(c))!)
      : [];
    const base = moving.map((m) => m.style.transform);
    let dragged = false;
    el.setPointerCapture(ev.pointerId);
    const move = (e: PointerEvent) => {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!dragged && Math.hypot(dx, dy) < 8) return;
      if (!draggable) return;
      dragged = true;
      moving.forEach((m, k) => {
        m.classList.add('dragging');
        m.style.zIndex = String(1000 + k);
        m.style.transform = `${base[k]} translate(${dx}px,${dy}px)`;
      });
    };
    const up = (e: PointerEvent) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      moving.forEach((m) => m.classList.remove('dragging'));
      if (!dragged) {
        this.handlers.tap(pi, ci);
        return;
      }
      const r = this.el.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      const target = this.pileAt(cx, cy, pi);
      if (target < 0 || !this.handlers.drop(pi, ci, target)) {
        this.ctx.sfx('bad');
        this.render(this.piles);
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /** The pile whose area (including its fanned cards) contains the point. */
  private pileAt(x: number, y: number, exclude: number): number {
    let best = -1, bestD = Infinity;
    this.piles.forEach((p, i) => {
      if (i === exclude) return;
      const last = this.offsets[i][this.offsets[i].length - 1] ?? 0;
      const inX = x >= p.x - this.gap && x <= p.x + this.cw + this.gap;
      const inY = y >= p.y - this.gap && y <= p.y + last + this.ch + this.gap;
      if (inX && inY) {
        const d = Math.abs(x - (p.x + this.cw / 2));
        if (d < bestD) { bestD = d; best = i; }
      }
    });
    return best;
  }
}

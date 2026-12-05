import { h } from '../core/dom';
import { keyboardRows } from '../data/words';
import type { Lang } from '../core/types';

/** Size of a square cell so that a cols x rows board fits in the element. */
export function cellSize(el: HTMLElement, cols: number, rows: number, gap = 3, reserveH = 0, max = 80, pad = 0): number {
  const w = (el.clientWidth || 360) - 8 - 2 * pad;
  const hgt = (el.clientHeight || 560) - 8 - reserveH - 2 * pad;
  const cs = Math.floor(Math.min((w - gap * (cols - 1)) / cols, (hgt - gap * (rows - 1)) / rows));
  return Math.max(14, Math.min(max, cs));
}

/** Creates a CSS-grid board of `cols x rows` sized to fit the element. */
export function makeBoard(el: HTMLElement, cols: number, rows: number, opts: { gap?: number; reserveH?: number; max?: number; pad?: number } = {}) {
  const gap = opts.gap ?? 3;
  const cs = cellSize(el, cols, rows, gap, opts.reserveH ?? 0, opts.max ?? 80, opts.pad ?? 0);
  const board = h('div', { class: 'board' });
  board.style.gridTemplateColumns = `repeat(${cols}, ${cs}px)`;
  board.style.gridTemplateRows = `repeat(${rows}, ${cs}px)`;
  board.style.setProperty('--cs', cs + 'px');
  board.style.setProperty('--gap', gap + 'px');
  board.style.setProperty('--bw', cols * cs + (cols - 1) * gap + 'px');
  board.style.setProperty('--bh', rows * cs + (rows - 1) * gap + 'px');
  return { board, cs };
}

/** Letter keyboard. `extra` keys are appended to the last row (e.g. '⌫'). */
export function letterKeyboard(lang: Lang, onKey: (key: string) => void, extra: string[] = []) {
  const keys = new Map<string, HTMLButtonElement>();
  const rows = keyboardRows(lang);
  const el = h('div', { class: 'keyboard' },
    rows.map((row, i) =>
      h('div', { class: 'krow' },
        [...row].map((ch) => {
          const b = h('button', { class: 'key', onclick: () => onKey(ch) }, ch);
          keys.set(ch, b);
          return b;
        }),
        i === rows.length - 1 ? extra.map((x) => h('button', { class: 'key wide', onclick: () => onKey(x) }, x)) : null,
      ),
    ),
  );
  return { el, keys };
}

export const COLORS = ['#ff5c6c', '#48b5ff', '#3ddc97', '#ffc857', '#b06cff', '#ff9f43', '#2ec4b6', '#ff6ca8', '#8bd346', '#f5f5f5', '#6c7cff', '#c0855a', '#9aa0b5', '#00d1d1', '#e056fd'];

export const EMOJIS = ['🍎', '🍌', '🍇', '🍓', '🍒', '🍑', '🍍', '🥝', '🐶', '🐱', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐙', '🦋', '🐢', '🐬', '⚽', '🏀', '🎸', '🎲', '🚀', '🚗', '⛵', '🌈', '⭐', '🌙', '🔥', '❄️', '🌵', '🍄', '🎈', '🎁', '💎', '🔔', '🍩', '🍪'];

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 4-neighbourhood offsets. */
export const DIRS4: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Reads a CSS custom property (e.g. '--text') for drawing on canvas. */
export function cssVar(name: string, el: Element = document.documentElement): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || '#888';
}

import type { Difficulty } from './difficulty';

export type Lang = 'en' | 'es' | 'fr' | 'pt';
export const LANGS: Lang[] = ['en', 'es', 'fr', 'pt'];

export type Category = 'words' | 'connect' | 'numbers' | 'puzzle' | 'memory' | 'arcade' | 'cards' | 'board';
export const CATEGORIES: Category[] = ['words', 'connect', 'numbers', 'puzzle', 'memory', 'arcade', 'cards', 'board'];

/** Translation table: every game must provide at least `name`, `desc` and `help`. */
export type Strings = Record<string, string>;

export type SfxName = 'tap' | 'move' | 'good' | 'bad' | 'win' | 'lose' | 'pop';

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max] (inclusive). */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: T[]): T[];
  chance(p: number): boolean;
}

export interface Store {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
}

export interface GameOverOptions {
  score?: number;
  text?: string;
  /** Show the "win" sound and title instead of "game over". */
  won?: boolean;
}

export interface WinOptions {
  text?: string;
}

export interface ToolOptions {
  /** Toggle buttons keep an "active" visual state. */
  toggle?: boolean;
  active?: boolean;
}

export interface GameContext {
  readonly game: GameDef;
  /** The play area. Games render everything inside it. */
  readonly root: HTMLElement;
  readonly lang: Lang;
  /** Current level (1-based). Always 1 for score-based games. */
  readonly level: number;
  /** Difficulty of the level (see core/difficulty.ts). Score games get a fixed medium one. */
  readonly difficulty: Difficulty;
  /** A value between `min` (easiest) and `max` (hardest) for this level's difficulty, rounded. */
  scale(min: number, max: number): number;
  /** Seeded with game id + level for level games, so a level is always the same. */
  readonly rng: Rng;
  /** Per-game persistent storage. */
  readonly store: Store;
  /** Best score so far (score games). */
  readonly best: number;

  t(key: string, params?: Record<string, string | number>): string;
  /** Short status text shown under the header (moves, score, time...). */
  setInfo(text: string): void;
  /** Adds a button to the bottom toolbar. */
  addTool(label: string, onClick: (btn: HTMLButtonElement) => void, opts?: ToolOptions): HTMLButtonElement;
  /** Level games: marks the level as solved and offers the next one. */
  win(opts?: WinOptions): void;
  /** Score games: ends the round, records the best score and offers to play again. */
  gameOver(opts?: GameOverOptions): void;
  restart(): void;
  sfx(name: SfxName): void;
  vibrate(ms?: number): void;

  onCleanup(fn: () => void): void;
  listen<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K | string,
    fn: (ev: any) => void,
    opts?: AddEventListenerOptions,
  ): void;
  timeout(ms: number, fn: () => void): void;
  every(ms: number, fn: () => void): void;
  /** requestAnimationFrame loop; dt in seconds (clamped). Paused while the overlay is shown. */
  loop(fn: (dt: number, now: number) => void): void;
  /** Milliseconds the game has been running, not counting the time it was paused or left. */
  now(): number;
  /** Swipe gestures on `el` plus arrow keys / WASD. */
  onDirection(el: HTMLElement | SVGElement, fn: (dir: Dir) => void): void;
  /** True until the game is left or restarted. */
  alive(): boolean;
  /**
   * The state saved by `autosave` when the game was interrupted (the app closed or was killed), for the same
   * level (and the same random deal in score games). Undefined when starting afresh.
   */
  saved<T>(): T | undefined;
  /**
   * Registers what to save so an interrupted game can continue: the app calls `snapshot` every few seconds and
   * when the game is paused or left. The value must be JSON. Return undefined when there is nothing to keep.
   */
  autosave(snapshot: () => unknown): void;
}

export interface GameDef {
  id: string;
  icon: string;
  category: Category;
  /** `levels`: endless numbered levels. `score`: rounds with a best score. */
  mode: 'levels' | 'score';
  /**
   * Version of the level generator. Raise it when a change makes the same level
   * number build a different puzzle: a round saved with another version is dropped.
   */
  generator?: number;
  /** For score games where lower is better (e.g. time). */
  lowerIsBetter?: boolean;
  strings: Record<Lang, Strings>;
  start(ctx: GameContext): void;
}

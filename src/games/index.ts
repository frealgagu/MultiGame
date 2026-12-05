import type { GameDef } from '../core/types';
import hangman from './hangman';
import crossword from './crossword';
import connectDots from './connect-dots';
import oneStroke from './one-stroke';
import pipes from './pipes';
import bridges from './bridges';
import maze from './maze';
import circuit from './circuit';
import sudoku from './sudoku';
import g2048 from './g2048';
import targetSum from './target-sum';
import nonogram from './nonogram';
import minesweeper from './minesweeper';
import make24 from './make24';
import quickMath from './quick-math';
import lightsOut from './lights-out';
import queens from './queens';
import binary from './binary';
import blockFit from './block-fit';
import unblock from './unblock';
import sliding from './sliding';
import colorSort from './color-sort';
import tangram from './tangram';
import sokoban from './sokoban';
import memory from './memory';
import spotDifference from './spot-difference';
import stroop from './stroop';
import gridMemory from './grid-memory';
import oddOneOut from './odd-one-out';
import snake from './snake';
import bricks from './bricks';
import tapRush from './tap-rush';
import stack from './stack';
import jump from './jump';
import klondike from './klondike';
import freecell from './freecell';

/**
 * Game registry. To add a game, create a module exporting a `GameDef`
 * and add it to this list: the menu picks it up automatically.
 */
export const GAMES: GameDef[] = [
  hangman,
  crossword,
  connectDots,
  oneStroke,
  pipes,
  bridges,
  maze,
  circuit,
  sudoku,
  g2048,
  targetSum,
  nonogram,
  minesweeper,
  make24,
  quickMath,
  lightsOut,
  queens,
  binary,
  blockFit,
  unblock,
  sliding,
  colorSort,
  tangram,
  sokoban,
  memory,
  spotDifference,
  stroop,
  gridMemory,
  oddOneOut,
  snake,
  bricks,
  tapRush,
  stack,
  jump,
  klondike,
  freecell,
];

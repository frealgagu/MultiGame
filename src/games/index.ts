import type { GameDef } from '../core/types';
import hangman from './hangman';
import crossword from './crossword';
import wordSearch from './word-search';
import guessWord from './guess-word';
import scramble from './scramble';
import wordWheel from './word-wheel';
import letterBee from './letter-bee';
import wordLadder from './word-ladder';
import letterGrid from './letter-grid';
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
import kakuro from './kakuro';
import calcudoku from './calcudoku';
import skyscrapers from './skyscrapers';
import hitori from './hitori';
import futoshiki from './futoshiki';
import killerSudoku from './killer-sudoku';
import stars from './stars';
import loop from './loop';
import blockFit from './block-fit';
import unblock from './unblock';
import sliding from './sliding';
import colorSort from './color-sort';
import tangram from './tangram';
import sokoban from './sokoban';
import tents from './tents';
import iceSlide from './ice-slide';
import jigsaw from './jigsaw';
import hanoi from './hanoi';
import carEscape from './car-escape';
import yarn from './yarn';
import parking from './parking';
import colorGates from './color-gates';
import tripleTiles from './triple-tiles';
import mahjong from './mahjong';
import nuts from './nuts';
import match3 from './match3';
import memory from './memory';
import spotDifference from './spot-difference';
import stroop from './stroop';
import gridMemory from './grid-memory';
import oddOneOut from './odd-one-out';
import simon from './simon';
import chainMath from './chain-math';
import chimp from './chimp';
import snake from './snake';
import bricks from './bricks';
import tapRush from './tap-rush';
import stack from './stack';
import jump from './jump';
import dodge from './dodge';
import balloon from './balloon';
import fallingBlocks from './falling-blocks';
import pinball from './pinball';
import bubbles from './bubbles';
import mergeFruits from './merge-fruits';
import fruitSlice from './fruit-slice';
import asteroids from './asteroids';
import klondike from './klondike';
import freecell from './freecell';
import pyramid from './pyramid';
import spider from './spider';
import reversi from './reversi';
import connectFour from './connect-four';
import checkers from './checkers';
import paintMaze from './paint-maze';
import catRooms from './cat-rooms';
import waterDig from './water-dig';
import mergeArmy from './merge-army';
import candyRope from './candy-rope';
import lightUp from './light-up';
import battleships from './battleships';
import untangle from './untangle';
import knifeThrow from './knife-throw';
import numberDrop from './number-drop';
import hexaStacks from './hexa-stacks';
import pullPins from './pull-pins';
import drawLine from './draw-line';
import miniGolf from './mini-golf';
import riverCrossing from './river-crossing';
import dominoes from './dominoes';
import snakesLadders from './snakes-ladders';
import arrowsOut from './arrows-out';
import screws from './screws';
import flood from './flood';
import paintNumbers from './paint-numbers';
import hole from './hole';
import basketball from './basketball';
import spiralTower from './spiral-tower';
import fillGlass from './fill-glass';
import diceMerge from './dice-merge';
import exactCut from './exact-cut';

/**
 * Game registry. To add a game, create a module exporting a `GameDef`
 * and add it to this list: the menu picks it up automatically.
 */
export const GAMES: GameDef[] = [
  hangman,
  crossword,
  wordSearch,
  guessWord,
  scramble,
  wordWheel,
  letterBee,
  wordLadder,
  letterGrid,
  connectDots,
  oneStroke,
  pipes,
  bridges,
  maze,
  circuit,
  untangle,
  sudoku,
  g2048,
  numberDrop,
  diceMerge,
  targetSum,
  nonogram,
  minesweeper,
  make24,
  quickMath,
  lightsOut,
  queens,
  catRooms,
  lightUp,
  battleships,
  binary,
  kakuro,
  calcudoku,
  skyscrapers,
  hitori,
  futoshiki,
  killerSudoku,
  stars,
  loop,
  blockFit,
  unblock,
  sliding,
  colorSort,
  hexaStacks,
  tangram,
  sokoban,
  tents,
  iceSlide,
  paintMaze,
  waterDig,
  candyRope,
  pullPins,
  riverCrossing,
  arrowsOut,
  screws,
  flood,
  paintNumbers,
  exactCut,
  drawLine,
  jigsaw,
  hanoi,
  carEscape,
  yarn,
  parking,
  colorGates,
  tripleTiles,
  mahjong,
  nuts,
  match3,
  memory,
  spotDifference,
  stroop,
  gridMemory,
  oddOneOut,
  simon,
  chainMath,
  chimp,
  snake,
  bricks,
  tapRush,
  stack,
  jump,
  dodge,
  balloon,
  fallingBlocks,
  pinball,
  bubbles,
  mergeFruits,
  fruitSlice,
  asteroids,
  knifeThrow,
  hole,
  basketball,
  spiralTower,
  fillGlass,
  miniGolf,
  mergeArmy,
  klondike,
  freecell,
  pyramid,
  spider,
  reversi,
  connectFour,
  checkers,
  dominoes,
  snakesLadders,
];

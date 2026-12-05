import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import { COLS, ROWS, makeBattle, playerWins, simpleArmy } from '../src/games/merge-army';

describe('merge army', () => {
  it('gives a budget the simple army wins with, and enemies on distinct squares', () => {
    for (const [k, d] of [0, 0.2, 0.5, 0.8, 1].entries()) {
      const { enemy, coins } = makeBattle(createRng('army' + k), d);
      expect(enemy.length).toBeGreaterThan(0);
      expect(new Set(enemy.map((u) => u.row * COLS + u.col)).size).toBe(enemy.length);
      enemy.forEach((u) => { expect(u.row).toBeLessThan(ROWS); expect(u.col).toBeLessThan(COLS); });
      expect(playerWins(simpleArmy(coins), enemy)).toBe(true);
      // Nothing at all never wins.
      expect(playerWins([], enemy)).toBe(false);
    }
  });

  it('a merged unit beats the two it was made of', () => {
    const two = [{ type: 0, level: 1, col: 1, row: 0 }, { type: 0, level: 1, col: 3, row: 0 }];
    const one = [{ type: 0, level: 2, col: 2, row: 0 }];
    expect(playerWins(one, two)).toBe(true);
  });
});

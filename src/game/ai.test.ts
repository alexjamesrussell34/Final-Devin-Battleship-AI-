import { describe, expect, it } from 'vitest';
import { createAI, nextShot, observe, placementCount, targetCandidates } from './ai';
import { coordKey } from './board';
import { applyShot, isFleetDestroyed } from './engine';
import { makeShip, randomBoard } from './place';
import { mulberry32 } from './rng';
import { DIFFICULTIES, FLEET, type Board, type Coord, type Difficulty } from './types';

function playGame(level: Difficulty, seed: number): { shots: number; fired: Coord[] } {
  let board: Board = randomBoard(mulberry32(seed * 7919 + 13));
  const ai = createAI(level, seed);
  const fired: Coord[] = [];
  while (!isFleetDestroyed(board) && fired.length < 100) {
    const coord = nextShot(ai);
    const applied = applyShot(board, coord);
    if (!applied) throw new Error(`AI repeated a shot at ${coord.row},${coord.col}`);
    board = applied.board;
    observe(ai, applied.result);
    fired.push(coord);
  }
  return { shots: fired.length, fired };
}

describe.each(DIFFICULTIES)('%s AI', (level) => {
  it('clears a full fleet without repeating a cell', () => {
    for (const seed of [1, 2, 3, 17, 99]) {
      const { shots, fired } = playGame(level, seed);
      expect(new Set(fired.map(coordKey)).size).toBe(fired.length);
      expect(shots).toBeLessThanOrEqual(100);
    }
  });
});

describe('target mode', () => {
  it('follows up a hit with an adjacent cell', () => {
    const ai = createAI('hard', 1);
    observe(ai, { outcome: 'hit', coord: { row: 4, col: 4 } });
    const shot = nextShot(ai);
    const distance = Math.abs(shot.row - 4) + Math.abs(shot.col - 4);
    expect(distance).toBe(1);
  });

  it('locks onto the axis once two hits line up', () => {
    const ai = createAI('hard', 1);
    observe(ai, { outcome: 'hit', coord: { row: 4, col: 4 } });
    observe(ai, { outcome: 'hit', coord: { row: 4, col: 5 } });
    const candidates = targetCandidates(ai);
    expect(candidates).toEqual(
      expect.arrayContaining([
        { row: 4, col: 3 },
        { row: 4, col: 6 },
      ]),
    );
    expect(candidates.every((coord) => coord.row === 4)).toBe(true);
  });

  it('returns to hunt mode after the ship is sunk', () => {
    const ai = createAI('hard', 1);
    observe(ai, { outcome: 'hit', coord: { row: 4, col: 4 } });
    observe(ai, { outcome: 'sunk', coord: { row: 4, col: 5 }, sunkShip: 'Destroyer' });
    expect(ai.hits).toEqual([]);
    expect(targetCandidates(ai)).toEqual([]);
    expect(ai.remaining).not.toContain(2);
  });

  it('keeps chasing a second ship whose hits are adjacent to a sunk one', () => {
    const ai = createAI('hard', 1);
    observe(ai, { outcome: 'hit', coord: { row: 4, col: 4 } });
    observe(ai, { outcome: 'hit', coord: { row: 5, col: 4 } });
    observe(ai, { outcome: 'sunk', coord: { row: 4, col: 5 }, sunkShip: 'Destroyer' });
    expect(ai.hits).toEqual([{ row: 5, col: 4 }]);
    expect(targetCandidates(ai).length).toBeGreaterThan(0);
  });
});

describe('hard mode hunting', () => {
  it('only hunts on parity cells while the shortest ship is length 2', () => {
    const ai = createAI('hard', 5);
    for (let i = 0; i < 20; i += 1) {
      const shot = nextShot(ai);
      expect((shot.row + shot.col) % 2).toBe(0);
      observe(ai, { outcome: 'miss', coord: shot });
    }
  });

  it('scores cells by how many ship placements could cover them', () => {
    const ai = createAI('hard', 5);
    expect(placementCount(ai, { row: 4, col: 4 })).toBeGreaterThan(
      placementCount(ai, { row: 0, col: 0 }),
    );
    observe(ai, { outcome: 'miss', coord: { row: 4, col: 3 } });
    observe(ai, { outcome: 'miss', coord: { row: 4, col: 5 } });
    observe(ai, { outcome: 'miss', coord: { row: 3, col: 4 } });
    observe(ai, { outcome: 'miss', coord: { row: 5, col: 4 } });
    expect(placementCount(ai, { row: 4, col: 4 })).toBe(0);
  });
});

describe('difficulty ordering', () => {
  it('needs fewer shots as difficulty rises', () => {
    const mean = (level: Difficulty): number => {
      let total = 0;
      const games = 150;
      for (let seed = 1; seed <= games; seed += 1) total += playGame(level, seed).shots;
      return total / games;
    };
    const easy = mean('easy');
    const medium = mean('medium');
    const hard = mean('hard');
    expect(hard).toBeLessThan(medium);
    expect(medium).toBeLessThan(easy);
    expect(hard).toBeLessThan(50);
  });
});

describe('sunk ship attribution', () => {
  it('marks the sunk ship cells as resolved water', () => {
    const board: Board = { ships: [makeShip(FLEET[4]!, { row: 0, col: 0 }, 'horizontal')], shots: [] };
    const ai = createAI('hard', 3);
    const first = applyShot(board, { row: 0, col: 0 })!;
    observe(ai, first.result);
    const second = applyShot(first.board, { row: 0, col: 1 })!;
    observe(ai, second.result);
    expect(ai.resolved.has(coordKey({ row: 0, col: 0 }))).toBe(true);
    expect(ai.resolved.has(coordKey({ row: 0, col: 1 }))).toBe(true);
  });
});

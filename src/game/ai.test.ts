import { describe, expect, it } from 'vitest';
import { createAI, nextShot, observe, placementCount, targetCandidates, type AIState } from './ai';
import { coordKey } from './board';
import { applyShot, isFleetDestroyed } from './engine';
import { makeShip, randomBoard } from './place';
import { mulberry32 } from './rng';
import { DIFFICULTIES, FLEET, type Board, type Coord, type Difficulty } from './types';

function playGame(level: Difficulty, seed: number): { shots: number; fired: Coord[] } {
  let board: Board = randomBoard(mulberry32(seed * 7919 + 13));
  let ai = createAI(level, seed);
  const fired: Coord[] = [];
  while (!isFleetDestroyed(board) && fired.length < 100) {
    const shot = nextShot(ai);
    const applied = applyShot(board, shot.coord);
    if (!applied) throw new Error(`AI repeated a shot at ${shot.coord.row},${shot.coord.col}`);
    board = applied.board;
    ai = observe(shot.state, applied.result);
    fired.push(shot.coord);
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

describe('purity', () => {
  it('leaves the input state untouched, so repeated calls agree', () => {
    const ai = createAI('hard', 9);
    const first = nextShot(ai);
    const second = nextShot(ai);
    expect(second.coord).toEqual(first.coord);
    expect(ai.tried.size).toBe(0);

    const observed = observe(ai, { outcome: 'hit', coord: first.coord });
    expect(ai.hits).toEqual([]);
    expect(observed.hits).toEqual([first.coord]);
    expect(observe(ai, { outcome: 'hit', coord: first.coord })).toEqual(observed);
  });
});

describe('target mode', () => {
  it('follows up a hit with an adjacent cell', () => {
    const ai = observe(createAI('hard', 1), { outcome: 'hit', coord: { row: 4, col: 4 } });
    const { coord } = nextShot(ai);
    expect(Math.abs(coord.row - 4) + Math.abs(coord.col - 4)).toBe(1);
  });

  it('locks onto the axis once two hits line up', () => {
    let ai = observe(createAI('hard', 1), { outcome: 'hit', coord: { row: 4, col: 4 } });
    ai = observe(ai, { outcome: 'hit', coord: { row: 4, col: 5 } });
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
    let ai = observe(createAI('hard', 1), { outcome: 'hit', coord: { row: 4, col: 4 } });
    ai = observe(ai, { outcome: 'sunk', coord: { row: 4, col: 5 }, sunkShip: 'Destroyer' });
    expect(ai.hits).toEqual([]);
    expect(targetCandidates(ai)).toEqual([]);
    expect(ai.remaining).not.toContain(2);
  });

  it('keeps chasing a second ship whose hits are adjacent to a sunk one', () => {
    let ai = observe(createAI('hard', 1), { outcome: 'hit', coord: { row: 4, col: 4 } });
    ai = observe(ai, { outcome: 'hit', coord: { row: 5, col: 4 } });
    ai = observe(ai, { outcome: 'sunk', coord: { row: 4, col: 5 }, sunkShip: 'Destroyer' });
    expect(ai.hits).toEqual([{ row: 5, col: 4 }]);
    expect(targetCandidates(ai).length).toBeGreaterThan(0);
  });

  it('walks a ship end to end once it has a hit', () => {
    const board: Board = { ships: [makeShip(FLEET[1]!, { row: 6, col: 2 }, 'horizontal')], shots: [] };
    let ai: AIState = observe(createAI('hard', 4), { outcome: 'hit', coord: { row: 6, col: 3 } });
    let current = applyShot(board, { row: 6, col: 3 })!.board;
    const fired: Coord[] = [];
    while (!isFleetDestroyed(current) && fired.length < 8) {
      const shot = nextShot(ai);
      const applied = applyShot(current, shot.coord)!;
      current = applied.board;
      ai = observe(shot.state, applied.result);
      fired.push(shot.coord);
    }
    expect(isFleetDestroyed(current)).toBe(true);
    // Battleship is 4 long; walking it needs at most the 3 remaining cells plus
    // one wrong-direction probe.
    expect(fired.length).toBeLessThanOrEqual(5);
  });
});

describe('hard mode hunting', () => {
  it('only hunts on parity cells while the shortest ship is length 2', () => {
    let ai = createAI('hard', 5);
    for (let i = 0; i < 20; i += 1) {
      const shot = nextShot(ai);
      expect((shot.coord.row + shot.coord.col) % 2).toBe(0);
      ai = observe(shot.state, { outcome: 'miss', coord: shot.coord });
    }
  });

  it('scores cells by how many ship placements could cover them', () => {
    let ai = createAI('hard', 5);
    expect(placementCount(ai, { row: 4, col: 4 })).toBeGreaterThan(
      placementCount(ai, { row: 0, col: 0 }),
    );
    for (const coord of [
      { row: 4, col: 3 },
      { row: 4, col: 5 },
      { row: 3, col: 4 },
      { row: 5, col: 4 },
    ]) {
      ai = observe(ai, { outcome: 'miss', coord });
    }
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
    let ai = createAI('hard', 3);
    const first = applyShot(board, { row: 0, col: 0 })!;
    ai = observe(ai, first.result);
    const second = applyShot(first.board, { row: 0, col: 1 })!;
    ai = observe(ai, second.result);
    expect(ai.resolved.has(coordKey({ row: 0, col: 0 }))).toBe(true);
    expect(ai.resolved.has(coordKey({ row: 0, col: 1 }))).toBe(true);
  });
});

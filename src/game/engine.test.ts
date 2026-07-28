import { describe, expect, it } from 'vitest';
import { applyShot, isFleetDestroyed, outcomeAt, remainingShips } from './engine';
import { makeShip } from './place';
import { FLEET, type Board } from './types';

const destroyer = FLEET[4]!;

function boardWithDestroyer(): Board {
  return { ships: [makeShip(destroyer, { row: 0, col: 0 }, 'horizontal')], shots: [] };
}

describe('applyShot', () => {
  it('reports a miss on empty water', () => {
    const applied = applyShot(boardWithDestroyer(), { row: 5, col: 5 });
    expect(applied?.result.outcome).toBe('miss');
    expect(applied?.board.shots).toHaveLength(1);
  });

  it('reports hit then sunk as a ship is destroyed', () => {
    const first = applyShot(boardWithDestroyer(), { row: 0, col: 0 });
    expect(first?.result.outcome).toBe('hit');
    const second = applyShot(first!.board, { row: 0, col: 1 });
    expect(second?.result).toMatchObject({ outcome: 'sunk', sunkShip: 'Destroyer' });
    expect(isFleetDestroyed(second!.board)).toBe(true);
    expect(remainingShips(second!.board)).toEqual([]);
  });

  it('rejects a repeated shot without consuming a turn', () => {
    const first = applyShot(boardWithDestroyer(), { row: 5, col: 5 })!;
    expect(applyShot(first.board, { row: 5, col: 5 })).toBeNull();
    expect(first.board.shots).toHaveLength(1);
  });

  it('only declares the fleet destroyed once every ship cell is hit', () => {
    let board: Board = { ships: FLEET.map((spec, index) => makeShip(spec, { row: index * 2, col: 0 }, 'horizontal')), shots: [] };
    const cells = board.ships.flatMap((ship) => ship.cells);
    for (const cell of cells.slice(0, -1)) {
      board = applyShot(board, cell)!.board;
      expect(isFleetDestroyed(board)).toBe(false);
    }
    board = applyShot(board, cells[cells.length - 1]!)!.board;
    expect(isFleetDestroyed(board)).toBe(true);
  });
});

describe('outcomeAt', () => {
  it('distinguishes unknown, miss, hit and sunk cells', () => {
    let board = boardWithDestroyer();
    expect(outcomeAt(board, { row: 0, col: 0 })).toBe('unknown');
    board = applyShot(board, { row: 9, col: 9 })!.board;
    expect(outcomeAt(board, { row: 9, col: 9 })).toBe('miss');
    board = applyShot(board, { row: 0, col: 0 })!.board;
    expect(outcomeAt(board, { row: 0, col: 0 })).toBe('hit');
    board = applyShot(board, { row: 0, col: 1 })!.board;
    expect(outcomeAt(board, { row: 0, col: 0 })).toBe('sunk');
  });
});

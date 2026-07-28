import { hasShotAt, isSunk, sameCoord, shipAt } from './board';
import type { Board, Coord, ShotResult } from './types';

export interface ShotApplied {
  readonly board: Board;
  readonly result: ShotResult;
}

/**
 * Applies a shot to a board. Returns null when the coordinate is off-limits
 * (already fired at), so the caller can reject it without consuming a turn.
 */
export function applyShot(board: Board, coord: Coord): ShotApplied | null {
  if (hasShotAt(board, coord)) return null;

  const target = shipAt(board.ships, coord);
  const shots = [...board.shots, coord];

  if (!target) {
    return { board: { ...board, shots }, result: { outcome: 'miss', coord } };
  }

  const ships = board.ships.map((ship) =>
    ship.name === target.name ? { ...ship, hits: ship.hits + 1 } : ship,
  );
  const updated = ships.find((ship) => ship.name === target.name);
  const sunk = updated !== undefined && isSunk(updated);

  return {
    board: { ...board, ships, shots },
    result: sunk
      ? { outcome: 'sunk', coord, sunkShip: target.name }
      : { outcome: 'hit', coord },
  };
}

export function totalHits(board: Board): number {
  return board.ships.reduce((sum, ship) => sum + ship.hits, 0);
}

export function isFleetDestroyed(board: Board): boolean {
  return board.ships.length > 0 && board.ships.every(isSunk);
}

export function remainingShips(board: Board): string[] {
  return board.ships.filter((ship) => !isSunk(ship)).map((ship) => ship.name);
}

/** Cells belonging to ships that have been sunk — used for board rendering. */
export function sunkCells(board: Board): Coord[] {
  return board.ships.filter(isSunk).flatMap((ship) => [...ship.cells]);
}

export function outcomeAt(board: Board, coord: Coord): 'unknown' | 'miss' | 'hit' | 'sunk' {
  if (!hasShotAt(board, coord)) return 'unknown';
  const ship = shipAt(board.ships, coord);
  if (!ship) return 'miss';
  return isSunk(ship) ? 'sunk' : 'hit';
}

export function shotIndex(board: Board, coord: Coord): number {
  return board.shots.findIndex((shot) => sameCoord(shot, coord));
}

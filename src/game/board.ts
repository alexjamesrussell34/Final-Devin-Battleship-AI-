import { BOARD_SIZE, type Board, type Coord, type Orientation, type Ship } from './types';

export const COLUMN_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;

export function inBounds({ row, col }: Coord): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function sameCoord(a: Coord, b: Coord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function coordKey({ row, col }: Coord): number {
  return row * BOARD_SIZE + col;
}

export function coordFromKey(key: number): Coord {
  return { row: Math.floor(key / BOARD_SIZE), col: key % BOARD_SIZE };
}

export function coordLabel({ row, col }: Coord): string {
  return `${COLUMN_LABELS[col] ?? '?'}${row + 1}`;
}

export function allCoords(): Coord[] {
  const coords: Coord[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) coords.push({ row, col });
  }
  return coords;
}

export function neighbours(coord: Coord): Coord[] {
  const { row, col } = coord;
  return [
    { row: row - 1, col },
    { row: row + 1, col },
    { row, col: col - 1 },
    { row, col: col + 1 },
  ].filter(inBounds);
}

export function shipCells(origin: Coord, length: number, orientation: Orientation): Coord[] {
  return Array.from({ length }, (_, offset) =>
    orientation === 'horizontal'
      ? { row: origin.row, col: origin.col + offset }
      : { row: origin.row + offset, col: origin.col },
  );
}

/**
 * Slides an origin back onto the board so a ship of `length` always fits. The
 * hovered cell is the ship's top/left end, so without this only the bottom and
 * right edges could overflow.
 */
export function clampOrigin(origin: Coord, length: number, orientation: Orientation): Coord {
  const limit = BOARD_SIZE - length;
  return {
    row: orientation === 'vertical' ? Math.min(origin.row, limit) : origin.row,
    col: orientation === 'horizontal' ? Math.min(origin.col, limit) : origin.col,
  };
}

export function occupiedCells(ships: readonly Ship[]): Set<number> {
  const occupied = new Set<number>();
  for (const ship of ships) {
    for (const cell of ship.cells) occupied.add(coordKey(cell));
  }
  return occupied;
}

/** A placement is legal when every cell is on the board and unoccupied. */
export function canPlace(
  ships: readonly Ship[],
  origin: Coord,
  length: number,
  orientation: Orientation,
): boolean {
  const occupied = occupiedCells(ships);
  return shipCells(origin, length, orientation).every(
    (cell) => inBounds(cell) && !occupied.has(coordKey(cell)),
  );
}

export function emptyBoard(): Board {
  return { ships: [], shots: [] };
}

export function isSunk(ship: Ship): boolean {
  return ship.hits >= ship.length;
}

export function shipAt(ships: readonly Ship[], coord: Coord): Ship | undefined {
  return ships.find((ship) => ship.cells.some((cell) => sameCoord(cell, coord)));
}

export function hasShotAt(board: Board, coord: Coord): boolean {
  return board.shots.some((shot) => sameCoord(shot, coord));
}

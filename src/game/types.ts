export const BOARD_SIZE = 10;

export type Orientation = 'horizontal' | 'vertical';

export type ShipName = 'Carrier' | 'Battleship' | 'Cruiser' | 'Submarine' | 'Destroyer';

export interface ShipSpec {
  readonly name: ShipName;
  readonly length: number;
}

export const FLEET: readonly ShipSpec[] = [
  { name: 'Carrier', length: 5 },
  { name: 'Battleship', length: 4 },
  { name: 'Cruiser', length: 3 },
  { name: 'Submarine', length: 3 },
  { name: 'Destroyer', length: 2 },
];

export const FLEET_HEALTH = FLEET.reduce((sum, ship) => sum + ship.length, 0);

export interface Coord {
  readonly row: number;
  readonly col: number;
}

export interface Ship {
  readonly name: ShipName;
  readonly length: number;
  readonly cells: readonly Coord[];
  readonly hits: number;
}

export interface Board {
  readonly ships: readonly Ship[];
  /** Every coordinate that has been fired at, in order. */
  readonly shots: readonly Coord[];
}

export type ShotOutcome = 'miss' | 'hit' | 'sunk';

export interface ShotResult {
  readonly outcome: ShotOutcome;
  readonly coord: Coord;
  /** Set when the shot sank a ship. */
  readonly sunkShip?: ShipName;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

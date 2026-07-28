import { canPlace, shipCells } from './board';
import type { Rng } from './rng';
import { BOARD_SIZE, FLEET, type Board, type Coord, type Orientation, type Ship, type ShipSpec } from './types';

export function makeShip(spec: ShipSpec, origin: Coord, orientation: Orientation): Ship {
  return { name: spec.name, length: spec.length, cells: shipCells(origin, spec.length, orientation), hits: 0 };
}

export function placeShip(
  board: Board,
  spec: ShipSpec,
  origin: Coord,
  orientation: Orientation,
): Board | null {
  if (!canPlace(board.ships, origin, spec.length, orientation)) return null;
  return { ...board, ships: [...board.ships, makeShip(spec, origin, orientation)] };
}

/** Places the whole fleet at random. Retries per ship; the fleet always fits on a 10x10 board. */
export function randomFleet(rng: Rng, specs: readonly ShipSpec[] = FLEET): Ship[] {
  const ships: Ship[] = [];
  for (const spec of specs) {
    for (let attempt = 0; ; attempt += 1) {
      if (attempt > 1000) throw new Error(`could not place ${spec.name}`);
      const orientation: Orientation = rng.next() < 0.5 ? 'horizontal' : 'vertical';
      const span = spec.length - 1;
      const origin: Coord = {
        row: rng.int(BOARD_SIZE - (orientation === 'vertical' ? span : 0)),
        col: rng.int(BOARD_SIZE - (orientation === 'horizontal' ? span : 0)),
      };
      if (canPlace(ships, origin, spec.length, orientation)) {
        ships.push(makeShip(spec, origin, orientation));
        break;
      }
    }
  }
  return ships;
}

export function randomBoard(rng: Rng): Board {
  return { ships: randomFleet(rng), shots: [] };
}

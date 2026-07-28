import { coordLabel, isSunk, shipAt } from '../game/board';
import { outcomeAt } from '../game/engine';
import { BOARD_SIZE, type Board, type Coord } from '../game/types';

export type CellView = 'empty' | 'ship' | 'miss' | 'hit' | 'sunk' | 'preview' | 'invalid';

export interface CellData {
  readonly coord: Coord;
  readonly view: CellView;
  readonly label: string;
}

export interface BoardViewOptions {
  /** Hide un-hit ships (used for the enemy board until the game is over). */
  readonly hideShips: boolean;
  readonly preview?: readonly Coord[];
  readonly previewValid?: boolean;
}

function baseView(board: Board, coord: Coord, hideShips: boolean): CellView {
  const outcome = outcomeAt(board, coord);
  if (outcome !== 'unknown') return outcome;
  const ship = shipAt(board.ships, coord);
  if (!ship || hideShips) return 'empty';
  return isSunk(ship) ? 'sunk' : 'ship';
}

export function boardView(board: Board, options: BoardViewOptions): CellData[][] {
  const previewKeys = new Set((options.preview ?? []).map(({ row, col }) => `${row},${col}`));
  return Array.from({ length: BOARD_SIZE }, (_, row) =>
    Array.from({ length: BOARD_SIZE }, (_, col) => {
      const coord = { row, col };
      let view = baseView(board, coord, options.hideShips);
      if (previewKeys.has(`${row},${col}`) && (view === 'empty' || view === 'ship')) {
        view = options.previewValid === false ? 'invalid' : 'preview';
      }
      return { coord, view, label: `${coordLabel(coord)}, ${describeView(view)}` };
    }),
  );
}

function describeView(view: CellView): string {
  switch (view) {
    case 'empty':
      return 'unknown';
    case 'ship':
      return 'your ship';
    case 'preview':
      return 'valid placement';
    case 'invalid':
      return 'invalid placement';
    default:
      return view;
  }
}

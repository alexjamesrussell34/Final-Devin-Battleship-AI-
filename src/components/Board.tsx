import { useState } from 'react';
import { COLUMN_LABELS } from '../game/board';
import { BOARD_SIZE, type Coord, type Ship } from '../game/types';
import type { CellData } from '../state/boardView';
import { ShipIcon } from './ShipArt';

interface BoardProps {
  readonly title: string;
  readonly cells: CellData[][];
  readonly interactive: boolean;
  /** Sunk ships to draw as a wreck across their cells. */
  readonly sunkShips?: readonly Ship[];
  readonly onCell?: (coord: Coord) => void;
  readonly onHover?: (coord: Coord | null) => void;
}

export function Board({
  title,
  cells,
  interactive,
  sunkShips = [],
  onCell,
  onHover,
}: BoardProps) {
  const [focus, setFocus] = useState<Coord>({ row: 0, col: 0 });

  const move = (event: React.KeyboardEvent, coord: Coord): void => {
    const deltas: Record<string, Coord> = {
      ArrowUp: { row: -1, col: 0 },
      ArrowDown: { row: 1, col: 0 },
      ArrowLeft: { row: 0, col: -1 },
      ArrowRight: { row: 0, col: 1 },
    };
    const delta = deltas[event.key];
    if (delta) {
      event.preventDefault();
      const next = {
        row: Math.min(BOARD_SIZE - 1, Math.max(0, coord.row + delta.row)),
        col: Math.min(BOARD_SIZE - 1, Math.max(0, coord.col + delta.col)),
      };
      setFocus(next);
      onHover?.(next);
      document.getElementById(cellId(title, next))?.focus();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (interactive) onCell?.(coord);
    }
  };

  return (
    <section className="board-panel">
      <h2>{title}</h2>
      <div className="grid" role="grid" aria-label={title} onMouseLeave={() => onHover?.(null)}>
        <div className="grid-row grid-header">
          <span className="grid-corner" aria-hidden="true" />
          {COLUMN_LABELS.map((label) => (
            <span key={label} className="grid-label" aria-hidden="true">
              {label}
            </span>
          ))}
        </div>
        {cells.map((row, rowIndex) => (
          <div className="grid-row" role="row" key={rowIndex}>
            <span className="grid-label" aria-hidden="true">
              {rowIndex + 1}
            </span>
            {row.map((cell) => (
              <button
                key={`${cell.coord.row}-${cell.coord.col}`}
                id={cellId(title, cell.coord)}
                type="button"
                role="gridcell"
                className={`cell cell-${cell.view}`}
                aria-label={cell.label}
                // Kept focusable rather than disabled so keyboard players do not
                // lose focus while the AI takes its turn.
                aria-disabled={!interactive}
                tabIndex={
                  cell.coord.row === focus.row && cell.coord.col === focus.col ? 0 : -1
                }
                onFocus={() => setFocus(cell.coord)}
                onClick={() => interactive && onCell?.(cell.coord)}
                onMouseEnter={() => onHover?.(cell.coord)}
                onKeyDown={(event) => move(event, cell.coord)}
              />
            ))}
          </div>
        ))}
        {sunkShips.map((ship) => (
          <SunkShip key={ship.name} ship={ship} />
        ))}
      </div>
    </section>
  );
}

/**
 * Draws one wreck over the cells the ship occupies. Positions come from the same
 * `--cell`/`--cell-gap` custom properties the grid is built from, plus the grid's
 * 6px padding, so the art tracks the responsive cell size.
 */
function SunkShip({ ship }: { readonly ship: Ship }) {
  const rows = ship.cells.map((cell) => cell.row);
  const cols = ship.cells.map((cell) => cell.col);
  const vertical = Math.max(...rows) !== Math.min(...rows);
  const step = 'calc(var(--cell) + var(--cell-gap))';
  const span = `calc(${ship.length} * var(--cell) + ${ship.length - 1} * var(--cell-gap))`;
  return (
    <div
      className={`wreck${vertical ? ' wreck-vertical' : ''}`}
      style={{
        left: `calc(6px + ${Math.min(...cols) + 1} * ${step})`,
        top: `calc(6px + ${Math.min(...rows) + 1} * ${step})`,
        width: vertical ? 'var(--cell)' : span,
        height: vertical ? span : 'var(--cell)',
      }}
    >
      <ShipIcon
        name={ship.name}
        length={ship.length}
        className="wreck-art"
        style={{ width: span, height: 'var(--cell)' }}
      />
    </div>
  );
}

function cellId(title: string, { row, col }: Coord): string {
  return `${title.replace(/\s+/g, '-').toLowerCase()}-${row}-${col}`;
}

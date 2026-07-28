import { useState } from 'react';
import { COLUMN_LABELS } from '../game/board';
import { BOARD_SIZE, type Coord } from '../game/types';
import type { CellData } from '../state/boardView';

interface BoardProps {
  readonly title: string;
  readonly cells: CellData[][];
  readonly interactive: boolean;
  readonly onCell?: (coord: Coord) => void;
  readonly onHover?: (coord: Coord | null) => void;
}

export function Board({ title, cells, interactive, onCell, onHover }: BoardProps) {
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
      </div>
    </section>
  );
}

function cellId(title: string, { row, col }: Coord): string {
  return `${title.replace(/\s+/g, '-').toLowerCase()}-${row}-${col}`;
}

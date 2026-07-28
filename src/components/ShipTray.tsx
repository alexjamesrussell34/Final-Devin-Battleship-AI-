import { isSunk } from '../game/board';
import { FLEET, type Board } from '../game/types';
import { ShipProfile } from './ShipArt';

interface ShipTrayProps {
  readonly title: string;
  readonly board: Board;
  /** Index of the ship currently being placed, or null during play. */
  readonly placingIndex?: number | null;
}

export function ShipTray({ title, board, placingIndex = null }: ShipTrayProps) {
  return (
    <section className="tray">
      <h3>{title}</h3>
      <ul>
        {FLEET.map((spec, index) => {
          const ship = board.ships.find((candidate) => candidate.name === spec.name);
          const sunk = ship !== undefined && isSunk(ship);
          const placing = placingIndex === index;
          return (
            <li
              key={spec.name}
              className={`tray-item${sunk ? ' sunk' : ''}${placing ? ' placing' : ''}`}
            >
              <span className="tray-name">{spec.name}</span>
              <span className="tray-art" aria-hidden="true">
                <ShipProfile
                  name={spec.name}
                  length={spec.length}
                  className="tray-ship"
                  style={{ width: `${spec.length * 17}px` }}
                />
              </span>
              <span className="tray-status">
                {sunk ? 'sunk' : placing ? 'placing…' : ship ? 'afloat' : 'unplaced'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

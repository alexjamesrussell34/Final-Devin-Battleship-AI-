import { describe, expect, it } from 'vitest';
import {
  allCoords,
  canPlace,
  clampOrigin,
  coordFromKey,
  coordKey,
  coordLabel,
  inBounds,
  neighbours,
  shipCells,
} from './board';
import { makeShip, randomFleet } from './place';
import { mulberry32 } from './rng';
import { BOARD_SIZE, FLEET, FLEET_HEALTH } from './types';

describe('board geometry', () => {
  it('bounds-checks coordinates', () => {
    expect(inBounds({ row: 0, col: 0 })).toBe(true);
    expect(inBounds({ row: 9, col: 9 })).toBe(true);
    expect(inBounds({ row: -1, col: 0 })).toBe(false);
    expect(inBounds({ row: 0, col: BOARD_SIZE })).toBe(false);
  });

  it('round-trips coordinate keys', () => {
    for (const coord of allCoords()) {
      expect(coordFromKey(coordKey(coord))).toEqual(coord);
    }
  });

  it('labels cells in A1 style', () => {
    expect(coordLabel({ row: 0, col: 0 })).toBe('A1');
    expect(coordLabel({ row: 3, col: 1 })).toBe('B4');
    expect(coordLabel({ row: 9, col: 9 })).toBe('J10');
  });

  it('clips neighbours at the edges', () => {
    expect(neighbours({ row: 0, col: 0 })).toHaveLength(2);
    expect(neighbours({ row: 5, col: 5 })).toHaveLength(4);
  });

  it('lays ship cells out along the orientation', () => {
    expect(shipCells({ row: 2, col: 2 }, 3, 'horizontal')).toEqual([
      { row: 2, col: 2 },
      { row: 2, col: 3 },
      { row: 2, col: 4 },
    ]);
    expect(shipCells({ row: 2, col: 2 }, 3, 'vertical')).toEqual([
      { row: 2, col: 2 },
      { row: 3, col: 2 },
      { row: 4, col: 2 },
    ]);
  });
});

describe('clampOrigin', () => {
  it('slides the origin back so the ship fits, on both axes', () => {
    expect(clampOrigin({ row: 0, col: 9 }, 5, 'horizontal')).toEqual({ row: 0, col: 5 });
    expect(clampOrigin({ row: 9, col: 0 }, 5, 'vertical')).toEqual({ row: 5, col: 0 });
  });

  it('leaves origins that already fit untouched, including the top and left edges', () => {
    expect(clampOrigin({ row: 0, col: 0 }, 5, 'horizontal')).toEqual({ row: 0, col: 0 });
    expect(clampOrigin({ row: 0, col: 0 }, 5, 'vertical')).toEqual({ row: 0, col: 0 });
    expect(clampOrigin({ row: 4, col: 5 }, 5, 'horizontal')).toEqual({ row: 4, col: 5 });
  });

  it('never returns an origin that runs off the board', () => {
    for (const spec of FLEET) {
      for (const orientation of ['horizontal', 'vertical'] as const) {
        for (const coord of allCoords()) {
          expect(canPlace([], clampOrigin(coord, spec.length, orientation), spec.length, orientation)).toBe(
            true,
          );
        }
      }
    }
  });
});

describe('placement validation', () => {
  const carrier = FLEET[0]!;

  it('rejects placements that run off the board', () => {
    expect(canPlace([], { row: 0, col: 6 }, carrier.length, 'horizontal')).toBe(false);
    expect(canPlace([], { row: 6, col: 0 }, carrier.length, 'vertical')).toBe(false);
    expect(canPlace([], { row: 0, col: 5 }, carrier.length, 'horizontal')).toBe(true);
  });

  it('rejects overlapping placements but allows touching ones', () => {
    const existing = [makeShip(carrier, { row: 0, col: 0 }, 'horizontal')];
    expect(canPlace(existing, { row: 0, col: 4 }, 2, 'horizontal')).toBe(false);
    expect(canPlace(existing, { row: 0, col: 5 }, 2, 'horizontal')).toBe(true);
    expect(canPlace(existing, { row: 1, col: 0 }, 2, 'horizontal')).toBe(true);
  });
});

describe('random fleet generation', () => {
  it('produces a legal fleet for every seed', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const ships = randomFleet(mulberry32(seed));
      expect(ships).toHaveLength(FLEET.length);
      const cells = ships.flatMap((ship) => ship.cells.map(coordKey));
      expect(new Set(cells).size).toBe(FLEET_HEALTH);
      expect(cells.every((key) => key >= 0 && key < BOARD_SIZE * BOARD_SIZE)).toBe(true);
    }
  });

  it('is reproducible for a given seed', () => {
    expect(randomFleet(mulberry32(42))).toEqual(randomFleet(mulberry32(42)));
    expect(randomFleet(mulberry32(42))).not.toEqual(randomFleet(mulberry32(43)));
  });
});

describe('mulberry32', () => {
  it('emits a deterministic stream in [0, 1)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 100; i += 1) {
      const value = a.next();
      expect(value).toBe(b.next());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

import { allCoords, coordKey, inBounds, neighbours, sameCoord } from './board';
import { pickFrom } from './rng';
import { FLEET, type Coord, type Difficulty, type ShotResult } from './types';

export type Axis = 'horizontal' | 'vertical';

/**
 * The AI's knowledge of the enemy board. Fully immutable, including the PRNG
 * seed, so `nextShot`/`observe` are pure and safe to call from a reducer that
 * React may invoke more than once per dispatch.
 */
export interface AIState {
  readonly level: Difficulty;
  readonly seed: number;
  /** Every cell the AI has fired at. */
  readonly tried: ReadonlySet<number>;
  /** Cells known to be empty water (misses). */
  readonly misses: ReadonlySet<number>;
  /** Cells known to belong to a ship that has already been sunk. */
  readonly resolved: ReadonlySet<number>;
  /** Hits not yet attributed to a sunk ship — the target-mode workset. */
  readonly hits: readonly Coord[];
  /** Lengths of enemy ships that are still afloat. */
  readonly remaining: readonly number[];
}

export interface AIShot {
  readonly coord: Coord;
  readonly state: AIState;
}

export function createAI(level: Difficulty, seed: number): AIState {
  return {
    level,
    seed: seed >>> 0,
    tried: new Set(),
    misses: new Set(),
    resolved: new Set(),
    hits: [],
    remaining: FLEET.map((ship) => ship.length),
  };
}

const untried = (state: AIState, coord: Coord): boolean =>
  inBounds(coord) && !state.tried.has(coordKey(coord));

function contiguousRun(hits: readonly Coord[], from: Coord, axis: Axis): Coord[] {
  const has = (coord: Coord): boolean => hits.some((hit) => sameCoord(hit, coord));
  const step = axis === 'horizontal' ? { row: 0, col: 1 } : { row: 1, col: 0 };
  const run: Coord[] = [from];
  for (const dir of [1, -1]) {
    let next = { row: from.row + step.row * dir, col: from.col + step.col * dir };
    while (has(next)) {
      run.push(next);
      next = { row: next.row + step.row * dir, col: next.col + step.col * dir };
    }
  }
  return run.sort((a, b) => (axis === 'horizontal' ? a.col - b.col : a.row - b.row));
}

/**
 * Cells worth firing at next given the unresolved hits. Once two hits line up,
 * the axis is locked and only the two ends of that run are considered.
 */
export function targetCandidates(state: AIState): Coord[] {
  for (let index = state.hits.length - 1; index >= 0; index -= 1) {
    const anchor = state.hits[index];
    if (!anchor) continue;

    for (const axis of ['horizontal', 'vertical'] as const) {
      const run = contiguousRun(state.hits, anchor, axis);
      if (run.length < 2) continue;
      const first = run[0];
      const last = run[run.length - 1];
      if (!first || !last) continue;
      const ends =
        axis === 'horizontal'
          ? [
              { row: first.row, col: first.col - 1 },
              { row: last.row, col: last.col + 1 },
            ]
          : [
              { row: first.row - 1, col: first.col },
              { row: last.row + 1, col: last.col },
            ];
      const open = ends.filter((coord) => untried(state, coord));
      if (open.length > 0) return open;
    }

    const adjacent = neighbours(anchor).filter((coord) => untried(state, coord));
    if (adjacent.length > 0) return adjacent;
  }
  return [];
}

/**
 * Number of ways any still-afloat ship could be positioned over `coord` without
 * covering water that is already known to be empty or part of a sunk ship.
 */
export function placementCount(state: AIState, coord: Coord): number {
  const blocked = (cell: Coord): boolean =>
    state.misses.has(coordKey(cell)) || state.resolved.has(coordKey(cell));

  let count = 0;
  for (const length of state.remaining) {
    for (const axis of ['horizontal', 'vertical'] as const) {
      for (let offset = 0; offset < length; offset += 1) {
        const origin =
          axis === 'horizontal'
            ? { row: coord.row, col: coord.col - offset }
            : { row: coord.row - offset, col: coord.col };
        const cells = Array.from({ length }, (_, i) =>
          axis === 'horizontal'
            ? { row: origin.row, col: origin.col + i }
            : { row: origin.row + i, col: origin.col },
        );
        if (cells.every((cell) => inBounds(cell) && !blocked(cell))) count += 1;
      }
    }
  }
  return count;
}

function choose(state: AIState, candidates: readonly Coord[], weighted: boolean): AIShot {
  let pool = candidates;
  if (weighted) {
    let bestScore = -1;
    const best: Coord[] = [];
    for (const coord of candidates) {
      const score = placementCount(state, coord);
      if (score > bestScore) {
        bestScore = score;
        best.length = 0;
        best.push(coord);
      } else if (score === bestScore) {
        best.push(coord);
      }
    }
    pool = best;
  }
  const picked = pickFrom(state.seed, pool);
  return { coord: picked.value, state: { ...state, seed: picked.seed } };
}

function huntCandidates(state: AIState): Coord[] {
  const open = allCoords().filter((coord) => untried(state, coord));
  if (state.level !== 'hard') return open;
  const shortest = Math.min(...state.remaining);
  // Parity screen: no ship of length N can hide from a lattice of spacing N.
  const parity = open.filter((coord) => (coord.row + coord.col) % shortest === 0);
  return parity.length > 0 ? parity : open;
}

/** Chooses the next shot and returns the AI state with its PRNG advanced. */
export function nextShot(state: AIState): AIShot {
  if (state.level !== 'easy') {
    const targets = targetCandidates(state);
    if (targets.length > 0) return choose(state, targets, state.level === 'hard');
  }
  const candidates = huntCandidates(state);
  if (candidates.length === 0) throw new Error('no cells left to shoot');
  return choose(state, candidates, state.level === 'hard');
}

/** Cells of a just-sunk ship, inferred from the run through the killing shot. */
function sunkShipCells(hits: readonly Coord[], coord: Coord, length: number): Coord[] {
  const workset = [...hits, coord];
  for (const axis of ['horizontal', 'vertical'] as const) {
    const run = contiguousRun(workset, coord, axis);
    if (run.length < length) continue;
    const start = Math.max(0, run.findIndex((cell) => sameCoord(cell, coord)) - (length - 1));
    const cells = run.slice(start, start + length);
    if (cells.some((cell) => sameCoord(cell, coord))) return cells;
  }
  return [coord];
}

/** Folds the result of the AI's own shot into a new AI state. */
export function observe(state: AIState, result: ShotResult): AIState {
  const tried = new Set(state.tried).add(coordKey(result.coord));

  switch (result.outcome) {
    case 'miss':
      return { ...state, tried, misses: new Set(state.misses).add(coordKey(result.coord)) };

    case 'hit':
      return { ...state, tried, hits: [...state.hits, result.coord] };

    case 'sunk': {
      const length = FLEET.find((ship) => ship.name === result.sunkShip)?.length ?? 1;
      const remaining = [...state.remaining];
      const index = remaining.indexOf(length);
      if (index >= 0) remaining.splice(index, 1);

      const cells = sunkShipCells(state.hits, result.coord, length);
      const resolved = new Set(state.resolved);
      for (const cell of cells) resolved.add(coordKey(cell));

      return {
        ...state,
        tried,
        resolved,
        hits: state.hits.filter((hit) => !cells.some((cell) => sameCoord(cell, hit))),
        // Keep a nominal length so parity hunting still has a spacing to use.
        remaining: remaining.length > 0 ? remaining : [1],
      };
    }
  }
}

import { createAI, nextShot, observe, type AIState } from '../game/ai';
import { clampOrigin, coordLabel } from '../game/board';
import { applyShot, isFleetDestroyed } from '../game/engine';
import { placeShip, randomFleet } from '../game/place';
import { mulberry32, randomSeed } from '../game/rng';
import {
  FLEET,
  type Board,
  type Coord,
  type Difficulty,
  type Orientation,
  type ShotResult,
} from '../game/types';

export type Phase = 'placement' | 'playing' | 'gameOver';
export type Side = 'player' | 'ai';

export interface LogEntry {
  readonly side: Side;
  readonly text: string;
}

export interface GameState {
  readonly phase: Phase;
  readonly difficulty: Difficulty;
  readonly seed: number;
  readonly playerBoard: Board;
  readonly enemyBoard: Board;
  readonly ai: AIState;
  readonly orientation: Orientation;
  readonly placedCount: number;
  readonly turn: Side;
  readonly log: readonly LogEntry[];
  readonly winner: Side | null;
  readonly notice: string | null;
}

export type Action =
  | { type: 'setDifficulty'; difficulty: Difficulty }
  | { type: 'setSeed'; seed: number }
  | { type: 'rotate' }
  | { type: 'placeShip'; origin: Coord }
  | { type: 'randomPlacement' }
  | { type: 'resetPlacement' }
  | { type: 'startGame' }
  | { type: 'playerShot'; coord: Coord }
  | { type: 'aiShot' }
  | { type: 'newGame' };

export function initialState(difficulty: Difficulty = 'hard', seed: number = randomSeed()): GameState {
  return {
    phase: 'placement',
    difficulty,
    seed,
    playerBoard: { ships: [], shots: [] },
    enemyBoard: { ships: [], shots: [] },
    ai: createAI(difficulty, seed),
    orientation: 'horizontal',
    placedCount: 0,
    turn: 'player',
    log: [],
    winner: null,
    notice: null,
  };
}

export function activeSpec(state: GameState) {
  return FLEET[state.placedCount];
}

function describe(side: Side, result: ShotResult): LogEntry {
  const who = side === 'player' ? 'You' : 'AI';
  const label = coordLabel(result.coord);
  const outcome =
    result.outcome === 'sunk' ? `sunk ${result.sunkShip}` : result.outcome;
  return { side, text: `${who} → ${label}: ${outcome}` };
}

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'setDifficulty':
      return { ...state, difficulty: action.difficulty, ai: createAI(action.difficulty, state.seed) };

    case 'setSeed':
      return { ...state, seed: action.seed, ai: createAI(state.difficulty, action.seed) };

    case 'rotate':
      return {
        ...state,
        orientation: state.orientation === 'horizontal' ? 'vertical' : 'horizontal',
      };

    case 'placeShip': {
      const spec = activeSpec(state);
      if (!spec) return state;
      const origin = clampOrigin(action.origin, spec.length, state.orientation);
      const board = placeShip(state.playerBoard, spec, origin, state.orientation);
      if (!board) return { ...state, notice: 'That placement overlaps another ship.' };
      return { ...state, playerBoard: board, placedCount: state.placedCount + 1, notice: null };
    }

    case 'randomPlacement':
      return {
        ...state,
        playerBoard: { ships: randomFleet(mulberry32(randomSeed())), shots: [] },
        placedCount: FLEET.length,
        notice: null,
      };

    case 'resetPlacement':
      return { ...state, playerBoard: { ships: [], shots: [] }, placedCount: 0, notice: null };

    case 'startGame': {
      if (state.placedCount < FLEET.length) return state;
      return {
        ...state,
        phase: 'playing',
        enemyBoard: { ships: randomFleet(mulberry32(state.seed ^ 0x5bf03635)), shots: [] },
        ai: createAI(state.difficulty, state.seed),
        turn: 'player',
        log: [],
        winner: null,
        notice: null,
      };
    }

    case 'playerShot': {
      if (state.phase !== 'playing' || state.turn !== 'player') return state;
      const applied = applyShot(state.enemyBoard, action.coord);
      if (!applied) return { ...state, notice: 'You already fired there.' };
      const enemyBoard = applied.board;
      const log = [...state.log, describe('player', applied.result)];
      if (isFleetDestroyed(enemyBoard)) {
        return { ...state, enemyBoard, log, phase: 'gameOver', winner: 'player', notice: null };
      }
      return { ...state, enemyBoard, log, turn: 'ai', notice: null };
    }

    case 'aiShot': {
      if (state.phase !== 'playing' || state.turn !== 'ai') return state;
      const shot = nextShot(state.ai);
      const applied = applyShot(state.playerBoard, shot.coord);
      if (!applied) return state;
      const ai = observe(shot.state, applied.result);
      const playerBoard = applied.board;
      const log = [...state.log, describe('ai', applied.result)];
      if (isFleetDestroyed(playerBoard)) {
        return { ...state, ai, playerBoard, log, phase: 'gameOver', winner: 'ai', notice: null };
      }
      return { ...state, ai, playerBoard, log, turn: 'player', notice: null };
    }

    case 'newGame':
      return initialState(state.difficulty);
  }
}

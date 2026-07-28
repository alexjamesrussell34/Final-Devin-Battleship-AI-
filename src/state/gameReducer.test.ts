import { describe, expect, it } from 'vitest';
import { FLEET } from '../game/types';
import { gameReducer, initialState, type GameState } from './gameReducer';

function placedState(): GameState {
  return gameReducer(initialState('hard', 1234), { type: 'randomPlacement' });
}

describe('gameReducer placement phase', () => {
  it('starts in the placement phase with an empty board', () => {
    const state = initialState('hard', 1);
    expect(state.phase).toBe('placement');
    expect(state.playerBoard.ships).toHaveLength(0);
    expect(state.placedCount).toBe(0);
  });

  it('places ships one at a time in fleet order', () => {
    let state = initialState('hard', 1);
    state = gameReducer(state, { type: 'placeShip', origin: { row: 0, col: 0 } });
    expect(state.playerBoard.ships[0]?.name).toBe('Carrier');
    expect(state.placedCount).toBe(1);
  });

  it('slides a placement near the edge back onto the board', () => {
    let state = gameReducer(initialState('hard', 1), {
      type: 'placeShip',
      origin: { row: 0, col: 9 },
    });
    expect(state.placedCount).toBe(1);
    expect(state.playerBoard.ships[0]?.cells).toEqual([
      { row: 0, col: 5 },
      { row: 0, col: 6 },
      { row: 0, col: 7 },
      { row: 0, col: 8 },
      { row: 0, col: 9 },
    ]);

    state = gameReducer(gameReducer(initialState('hard', 1), { type: 'rotate' }), {
      type: 'placeShip',
      origin: { row: 9, col: 0 },
    });
    expect(state.playerBoard.ships[0]?.cells).toEqual([
      { row: 5, col: 0 },
      { row: 6, col: 0 },
      { row: 7, col: 0 },
      { row: 8, col: 0 },
      { row: 9, col: 0 },
    ]);
  });

  it('rejects an overlapping placement with a notice', () => {
    let state = gameReducer(initialState('hard', 1), {
      type: 'placeShip',
      origin: { row: 0, col: 0 },
    });
    state = gameReducer(state, { type: 'placeShip', origin: { row: 0, col: 0 } });
    expect(state.placedCount).toBe(1);
    expect(state.notice).toMatch(/overlaps/i);
  });

  it('rotates the active orientation', () => {
    const state = gameReducer(initialState('hard', 1), { type: 'rotate' });
    expect(state.orientation).toBe('vertical');
  });

  it('random placement fills the fleet and reset clears it', () => {
    let state = placedState();
    expect(state.playerBoard.ships).toHaveLength(FLEET.length);
    state = gameReducer(state, { type: 'resetPlacement' });
    expect(state.playerBoard.ships).toHaveLength(0);
  });

  it('will not start until every ship is placed', () => {
    expect(gameReducer(initialState('hard', 1), { type: 'startGame' }).phase).toBe('placement');
    expect(gameReducer(placedState(), { type: 'startGame' }).phase).toBe('playing');
  });

  it('changes difficulty and seed before the game starts', () => {
    let state = gameReducer(initialState('hard', 1), { type: 'setDifficulty', difficulty: 'easy' });
    expect(state.difficulty).toBe('easy');
    expect(state.ai.level).toBe('easy');
    state = gameReducer(state, { type: 'setSeed', seed: 77 });
    expect(state.seed).toBe(77);
  });
});

describe('gameReducer play phase', () => {
  const started = (): GameState => gameReducer(placedState(), { type: 'startGame' });

  it('alternates turns and logs each shot', () => {
    let state = started();
    state = gameReducer(state, { type: 'playerShot', coord: { row: 0, col: 0 } });
    expect(state.turn).toBe('ai');
    expect(state.log).toHaveLength(1);
    state = gameReducer(state, { type: 'aiShot' });
    expect(state.turn).toBe('player');
    expect(state.log).toHaveLength(2);
    expect(state.log[1]?.text).toMatch(/^AI → [A-J]\d+: (miss|hit|sunk .+)$/);
  });

  it('is pure, so a double-invoked aiShot (React StrictMode) yields the same shot', () => {
    let state = started();
    state = gameReducer(state, { type: 'playerShot', coord: { row: 0, col: 0 } });
    const first = gameReducer(state, { type: 'aiShot' });
    const second = gameReducer(state, { type: 'aiShot' });
    expect(second.playerBoard.shots).toEqual(first.playerBoard.shots);
    expect(second.log).toEqual(first.log);
    expect(state.ai.tried.size).toBe(0);
  });

  it('ignores a repeated player shot and warns', () => {
    let state = started();
    state = gameReducer(state, { type: 'playerShot', coord: { row: 3, col: 3 } });
    state = gameReducer(state, { type: 'aiShot' });
    const before = state.enemyBoard.shots.length;
    state = gameReducer(state, { type: 'playerShot', coord: { row: 3, col: 3 } });
    expect(state.enemyBoard.shots).toHaveLength(before);
    expect(state.notice).toMatch(/already fired/i);
  });

  it('ignores shots taken out of turn', () => {
    let state = started();
    state = gameReducer(state, { type: 'playerShot', coord: { row: 1, col: 1 } });
    const outOfTurn = gameReducer(state, { type: 'playerShot', coord: { row: 2, col: 2 } });
    expect(outOfTurn).toBe(state);
  });

  it('declares the player winner once the enemy fleet is destroyed', () => {
    let state = started();
    const enemyCells = state.enemyBoard.ships.flatMap((ship) => ship.cells);
    for (const coord of enemyCells) {
      state = gameReducer({ ...state, turn: 'player' }, { type: 'playerShot', coord });
      if (state.phase === 'gameOver') break;
    }
    expect(state.phase).toBe('gameOver');
    expect(state.winner).toBe('player');
  });

  it('declares the AI winner when it clears the player fleet', () => {
    let state = started();
    for (let turn = 0; turn < 100 && state.phase === 'playing'; turn += 1) {
      state = gameReducer({ ...state, turn: 'ai' }, { type: 'aiShot' });
    }
    expect(state.phase).toBe('gameOver');
    expect(state.winner).toBe('ai');
  });

  it('new game returns to placement keeping the difficulty', () => {
    const state = gameReducer(started(), { type: 'newGame' });
    expect(state.phase).toBe('placement');
    expect(state.difficulty).toBe('hard');
  });
});

import { useEffect, useReducer, useState } from 'react';
import { Board } from './components/Board';
import { DifficultyPicker, GameOverBanner } from './components/Screens';
import { ShipTray } from './components/ShipTray';
import { ShotLog } from './components/ShotLog';
import { canPlace, shipCells } from './game/board';
import { FLEET, type Coord } from './game/types';
import { boardView } from './state/boardView';
import { activeSpec, gameReducer, initialState } from './state/gameReducer';

const AI_DELAY_MS = 550;

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => initialState());
  const [hover, setHover] = useState<Coord | null>(null);

  const spec = activeSpec(state);
  const placing = state.phase === 'placement';

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key.toLowerCase() === 'r') dispatch({ type: 'rotate' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (state.phase !== 'playing' || state.turn !== 'ai') return;
    const timer = window.setTimeout(() => dispatch({ type: 'aiShot' }), AI_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.turn, state.log.length]);

  const preview =
    placing && hover && spec ? shipCells(hover, spec.length, state.orientation) : [];
  const previewValid =
    placing && hover && spec
      ? canPlace(state.playerBoard.ships, hover, spec.length, state.orientation)
      : true;

  const playerCells = boardView(state.playerBoard, {
    hideShips: false,
    preview,
    previewValid,
  });
  const enemyCells = boardView(state.enemyBoard, {
    hideShips: state.phase !== 'gameOver',
  });

  return (
    <main className="app">
      <header>
        <h1>Battleship AI</h1>
        <p className="tagline">
          Sink the fleet before the AI sinks yours. Ships may touch; 10×10 board; 5 ships.
        </p>
      </header>

      {state.notice && <p className="notice">{state.notice}</p>}

      {placing && (
        <>
          <DifficultyPicker
            difficulty={state.difficulty}
            seed={state.seed}
            disabled={false}
            onDifficulty={(difficulty) => dispatch({ type: 'setDifficulty', difficulty })}
            onSeed={(seed) => dispatch({ type: 'setSeed', seed })}
          />
          <section className="placement-actions">
            <p>
              {spec ? (
                <>
                  Placing <strong>{spec.name}</strong> ({spec.length}) —{' '}
                  {state.orientation}. Press <kbd>R</kbd> to rotate.
                </>
              ) : (
                'Fleet ready. Start the game when you are.'
              )}
            </p>
            <div className="button-row">
              <button type="button" onClick={() => dispatch({ type: 'rotate' })}>
                Rotate
              </button>
              <button type="button" onClick={() => dispatch({ type: 'randomPlacement' })}>
                Random
              </button>
              <button type="button" onClick={() => dispatch({ type: 'resetPlacement' })}>
                Reset
              </button>
              <button
                type="button"
                className="primary"
                disabled={state.placedCount < FLEET.length}
                onClick={() => dispatch({ type: 'startGame' })}
              >
                Start game
              </button>
            </div>
          </section>
        </>
      )}

      {state.phase === 'playing' && (
        <p className="turn" role="status">
          {state.turn === 'player' ? 'Your turn — fire at the enemy board.' : 'AI is aiming…'}
        </p>
      )}

      {state.phase === 'gameOver' && state.winner && (
        <GameOverBanner
          winner={state.winner}
          playerShots={state.enemyBoard.shots.length}
          aiShots={state.playerBoard.shots.length}
          seed={state.seed}
          difficulty={state.difficulty}
          onPlayAgain={() => dispatch({ type: 'newGame' })}
        />
      )}

      <div className="boards">
        <div className="board-column">
          <Board
            title="Your fleet"
            cells={playerCells}
            interactive={placing}
            onCell={(origin) => dispatch({ type: 'placeShip', origin })}
            onHover={setHover}
          />
          <ShipTray
            title="Your ships"
            board={state.playerBoard}
            placingIndex={placing ? state.placedCount : null}
          />
        </div>

        {state.phase !== 'placement' && (
          <div className="board-column">
            <Board
              title="Enemy waters"
              cells={enemyCells}
              interactive={state.phase === 'playing' && state.turn === 'player'}
              onCell={(coord) => dispatch({ type: 'playerShot', coord })}
            />
            <ShipTray title="Enemy ships" board={state.enemyBoard} />
          </div>
        )}

        {state.phase !== 'placement' && <ShotLog entries={state.log} />}
      </div>
    </main>
  );
}

import { useEffect, useReducer, useState } from 'react';
import { Board } from './components/Board';
import { DifficultyPicker, GameOverBanner, Logo, ResultOverlay } from './components/Screens';
import { ShipTray } from './components/ShipTray';
import { ShotLog } from './components/ShotLog';
import { canPlace, clampOrigin, isSunk, shipCells } from './game/board';
import { FLEET, type Coord } from './game/types';
import { boardView } from './state/boardView';
import { activeSpec, gameReducer, initialState } from './state/gameReducer';

const AI_DELAY_MS = 550;

/** `?seed=123` replays a specific game; otherwise each game picks its own seed. */
function seedFromUrl(): number | undefined {
  const raw = new URLSearchParams(window.location.search).get('seed');
  if (raw === null) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value >>> 0 : undefined;
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    initialState('hard', seedFromUrl()),
  );
  const [hover, setHover] = useState<Coord | null>(null);
  const [resultSeen, setResultSeen] = useState(false);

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
    if (state.phase !== 'gameOver') setResultSeen(false);
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'playing' || state.turn !== 'ai') return;
    const timer = window.setTimeout(() => dispatch({ type: 'aiShot' }), AI_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.turn, state.log.length]);

  const previewOrigin =
    placing && hover && spec ? clampOrigin(hover, spec.length, state.orientation) : null;
  const preview =
    previewOrigin && spec ? shipCells(previewOrigin, spec.length, state.orientation) : [];
  const previewValid =
    previewOrigin && spec
      ? canPlace(state.playerBoard.ships, previewOrigin, spec.length, state.orientation)
      : true;

  const playerCells = boardView(state.playerBoard, {
    hideShips: false,
    preview,
    previewValid,
  });
  const enemyCells = boardView(state.enemyBoard, {
    hideShips: state.phase !== 'gameOver',
  });
  const playerWrecks = state.playerBoard.ships.filter(isSunk);
  const enemyWrecks = state.enemyBoard.ships.filter(isSunk);

  return (
    <main className={placing ? 'app app-placement' : 'app'}>
      <header>
        <Logo />
        <p className="tagline">
          Sink the fleet before the AI sinks yours. Ships may touch; 10×10 board; 5 ships.
        </p>
      </header>

      {state.notice && <p className="notice">{state.notice}</p>}

      {placing && (
        <>
          <DifficultyPicker
            difficulty={state.difficulty}
            disabled={false}
            onDifficulty={(difficulty) => dispatch({ type: 'setDifficulty', difficulty })}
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
            sunkShips={playerWrecks}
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
              sunkShips={enemyWrecks}
              onCell={(coord) => dispatch({ type: 'playerShot', coord })}
            />
            <ShipTray title="Enemy ships" board={state.enemyBoard} />
          </div>
        )}

        {state.phase !== 'placement' && <ShotLog entries={state.log} />}
      </div>

      {state.phase === 'gameOver' && state.winner && !resultSeen && (
        <ResultOverlay
          winner={state.winner}
          playerShots={state.enemyBoard.shots.length}
          aiShots={state.playerBoard.shots.length}
          onPlayAgain={() => dispatch({ type: 'newGame' })}
          onDismiss={() => setResultSeen(true)}
        />
      )}
    </main>
  );
}

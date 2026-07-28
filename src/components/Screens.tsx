import { useEffect, useRef } from 'react';
import type { Difficulty } from '../game/types';
import { DIFFICULTIES } from '../game/types';
import type { Side } from '../state/gameReducer';
import { ShipProfile } from './ShipArt';

const DIFFICULTY_BLURB: Record<Difficulty, string> = {
  easy: 'Fires blindly at random cells.',
  medium: 'Random search, then hunts neighbours after a hit.',
  hard: 'Parity search weighted by ship placements, with axis locking.',
};

interface ControlsProps {
  readonly difficulty: Difficulty;
  readonly disabled: boolean;
  readonly onDifficulty: (difficulty: Difficulty) => void;
}

export function DifficultyPicker({ difficulty, disabled, onDifficulty }: ControlsProps) {
  return (
    <section className="controls">
      <fieldset>
        <legend>AI difficulty</legend>
        <div className="difficulty-options">
          {DIFFICULTIES.map((level) => (
            <label key={level} className={difficulty === level ? 'selected' : ''}>
              <input
                type="radio"
                name="difficulty"
                value={level}
                checked={difficulty === level}
                disabled={disabled}
                onChange={() => onDifficulty(level)}
              />
              <span className="difficulty-name">{level}</span>
            </label>
          ))}
        </div>
        <p className="hint">{DIFFICULTY_BLURB[difficulty]}</p>
      </fieldset>
    </section>
  );
}

export function Logo() {
  return (
    <div className="logo">
      <ShipProfile name="Battleship" length={4} className="logo-art" />
      <h1>Battleship AI</h1>
    </div>
  );
}

interface GameOverProps {
  readonly winner: Side;
  readonly playerShots: number;
  readonly aiShots: number;
  readonly seed: number;
  readonly difficulty: Difficulty;
  readonly onPlayAgain: () => void;
}

export function GameOverBanner({
  winner,
  playerShots,
  aiShots,
  seed,
  difficulty,
  onPlayAgain,
}: GameOverProps) {
  return (
    <section className={`banner ${winner === 'player' ? 'win' : 'lose'}`} role="status">
      <h2>{winner === 'player' ? 'You win!' : 'The AI wins.'}</h2>
      <p>
        Your shots: <strong>{playerShots}</strong> · AI shots: <strong>{aiShots}</strong> ·
        Difficulty: <strong>{difficulty}</strong> · Seed: <code>{seed}</code>
      </p>
      <button type="button" className="primary" onClick={onPlayAgain}>
        Play again
      </button>
    </section>
  );
}

interface ResultOverlayProps {
  readonly winner: Side;
  readonly playerShots: number;
  readonly aiShots: number;
  readonly onPlayAgain: () => void;
  readonly onDismiss: () => void;
}

/** Full-screen result curtain; dismiss it to inspect the final boards. */
export function ResultOverlay({
  winner,
  playerShots,
  aiShots,
  onPlayAgain,
  onDismiss,
}: ResultOverlayProps) {
  const playAgain = useRef<HTMLButtonElement>(null);
  const won = winner === 'player';

  useEffect(() => {
    playAgain.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  return (
    <div
      className={`result-overlay ${won ? 'win' : 'lose'}`}
      role="alertdialog"
      aria-modal="true"
      aria-label={won ? 'You are victorious' : 'You lost'}
    >
      <div className="result-card">
        <ShipProfile name="Carrier" length={5} className="result-art" />
        <p className="result-headline">{won ? 'You are Victorious!' : 'You Lost'}</p>
        <p className="result-detail">
          {won ? 'Enemy fleet destroyed in' : 'Your fleet was destroyed after'}{' '}
          <strong>{won ? playerShots : aiShots}</strong> shots.
        </p>
        <div className="button-row result-actions">
          <button type="button" className="primary" ref={playAgain} onClick={onPlayAgain}>
            Play again
          </button>
          <button type="button" onClick={onDismiss}>
            View the boards
          </button>
        </div>
      </div>
    </div>
  );
}

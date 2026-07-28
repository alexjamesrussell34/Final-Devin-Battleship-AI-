import type { Difficulty } from '../game/types';
import { DIFFICULTIES } from '../game/types';
import type { Side } from '../state/gameReducer';

const DIFFICULTY_BLURB: Record<Difficulty, string> = {
  easy: 'Fires blindly at random cells.',
  medium: 'Random search, then hunts neighbours after a hit.',
  hard: 'Parity search weighted by ship placements, with axis locking.',
};

interface ControlsProps {
  readonly difficulty: Difficulty;
  readonly seed: number;
  readonly disabled: boolean;
  readonly onDifficulty: (difficulty: Difficulty) => void;
  readonly onSeed: (seed: number) => void;
}

export function DifficultyPicker({
  difficulty,
  seed,
  disabled,
  onDifficulty,
  onSeed,
}: ControlsProps) {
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
      <label className="seed-field">
        Seed
        <input
          type="number"
          value={seed}
          disabled={disabled}
          onChange={(event) => onSeed(Number(event.target.value) >>> 0)}
        />
      </label>
    </section>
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

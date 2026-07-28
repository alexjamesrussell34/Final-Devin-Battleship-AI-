import { createAI, nextShot, observe } from '../game/ai';
import { applyShot, isFleetDestroyed } from '../game/engine';
import { randomBoard } from '../game/place';
import { mulberry32 } from '../game/rng';
import { DIFFICULTIES, type Board, type Difficulty } from '../game/types';

export interface BenchResult {
  readonly level: Difficulty;
  readonly games: number;
  readonly mean: number;
  readonly median: number;
  readonly p95: number;
  readonly max: number;
  readonly completed: number;
}

export function simulateGame(level: Difficulty, seed: number): number {
  let board: Board = randomBoard(mulberry32(seed * 7919 + 13));
  let ai = createAI(level, seed);
  let shots = 0;
  while (!isFleetDestroyed(board) && shots < 100) {
    const shot = nextShot(ai);
    const applied = applyShot(board, shot.coord);
    if (!applied) throw new Error('AI repeated a shot');
    board = applied.board;
    ai = observe(shot.state, applied.result);
    shots += 1;
  }
  if (!isFleetDestroyed(board)) throw new Error('AI failed to clear the board in 100 shots');
  return shots;
}

export function benchmark(level: Difficulty, games: number): BenchResult {
  const results: number[] = [];
  for (let seed = 1; seed <= games; seed += 1) results.push(simulateGame(level, seed));
  const sorted = [...results].sort((a, b) => a - b);
  const at = (fraction: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
  return {
    level,
    games,
    mean: results.reduce((sum, value) => sum + value, 0) / games,
    median: at(0.5),
    p95: at(0.95),
    max: sorted[sorted.length - 1] ?? 0,
    completed: results.length,
  };
}

function parseArgs(argv: readonly string[]): { games: number; levels: Difficulty[] } {
  const gamesFlag = argv.indexOf('--games');
  const levelFlag = argv.indexOf('--level');
  const games = gamesFlag >= 0 ? Number(argv[gamesFlag + 1]) : 1000;
  const level = levelFlag >= 0 ? (argv[levelFlag + 1] as Difficulty) : undefined;
  return { games, levels: level ? [level] : [...DIFFICULTIES] };
}

const isMain = process.argv[1]?.includes('simulate');
if (isMain) {
  const { games, levels } = parseArgs(process.argv.slice(2));
  // eslint-disable-next-line no-console
  console.log(`level   games   mean  median  p95  max`);
  for (const level of levels) {
    const result = benchmark(level, games);
    // eslint-disable-next-line no-console
    console.log(
      `${result.level.padEnd(7)} ${String(result.games).padEnd(7)} ${result.mean.toFixed(1).padEnd(5)} ${String(result.median).padEnd(7)} ${String(result.p95).padEnd(4)} ${result.max}`,
    );
  }
}

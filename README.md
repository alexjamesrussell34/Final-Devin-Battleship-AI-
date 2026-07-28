# Battleship AI

Browser Battleship against a deterministic AI opponent. React + TypeScript, with
the game logic kept pure so the same code drives the UI and a headless benchmark.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | typecheck + production build to `dist/` |
| `npm test` | Vitest suite |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run bench -- --games 1000 [--level hard]` | headless AI benchmark |

## Rules

- 10×10 board, columns A–J, rows 1–10.
- Fleet per side: Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2 (17 cells).
- Ships are horizontal or vertical, may touch, never overlap.
- The human fires first; players then alternate single shots. Firing at a cell you
  have already tried is rejected without consuming a turn.
- Feedback is `miss`, `hit`, or `sunk <Ship>`. Enemy ships stay hidden (fog of
  war) until the game ends, then the whole enemy fleet is revealed.

## Difficulty levels

| Level | Strategy |
| --- | --- |
| Easy | Uniform random shot among untried cells; no follow-up after a hit. |
| Medium | Random hunt, then fires at neighbours of unresolved hits. |
| Hard | Parity hunt ranked by placement count, target mode with axis locking. |

### How hard mode works

1. **Hunt** — only cells on a parity lattice (`(row + col) % shortestRemaining === 0`)
   are considered. No ship of the shortest remaining length can straddle that
   lattice without covering one of its cells, so this halves the search space for
   free. Among those cells, the AI fires at the one with the highest *placement
   count*: how many ways any still-afloat ship could sit over that cell without
   covering known water or already-sunk cells. Ties are broken by the seeded PRNG.
2. **Target** — every hit that has not yet been attributed to a sunk ship goes
   into a workset. While the workset is non-empty the AI fires adjacent to it.
3. **Axis lock** — as soon as two unresolved hits line up, only the two open ends
   of that run are considered, so the AI walks the ship instead of poking around it.
4. **On sunk** — the sunk ship's cells are inferred from the contiguous run
   through the killing shot, removed from the workset, and marked as resolved
   water. Any leftover hits stay in the workset, which is what lets the AI keep
   chasing a second ship that happened to be touching the first.

### Benchmark (1,000 seeded games per level)

| Level | Mean shots | Median | p95 | Max |
| --- | --- | --- | --- | --- |
| Easy | 95.4 | 97 | 100 | 100 |
| Medium | 61.0 | 61 | 86 | 100 |
| Hard | 43.9 | 44 | 58 | 64 |

Reproduce with `npm run bench -- --games 1000`.

## Determinism

All randomness flows through one seeded PRNG (`mulberry32`), and `AIState` carries
its seed so `gameReducer` stays pure. Each game picks a random seed and shows it on
the game-over banner; reopening the app with `?seed=<n>` replays that game exactly
— same enemy layout and same AI shots for the same human shots.

## Layout

```
src/game/     pure domain: types, rng, board geometry, placement, engine, AI
src/state/    reducer (placement → playing → gameOver) and render-side board view
src/components/ Board, ShipTray, ShotLog, Screens
src/bench/    headless benchmark harness
```

`src/game/**` and `src/state/**` import nothing from React or the DOM.

## Accessibility

Both boards are ARIA grids of buttons: arrow keys move focus, Enter/Space fires,
and every cell is labelled (e.g. "B4, miss"). `R` rotates the ship being placed.

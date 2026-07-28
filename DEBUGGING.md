# Battleship AI — Debugging Document

Repository: [alexjamesrussell34/Final-Devin-Battleship-AI-](https://github.com/alexjamesrussell34/Final-Devin-Battleship-AI-) · PR [#1](https://github.com/alexjamesrussell34/Final-Devin-Battleship-AI-/pull/1) · Live: https://final-devin-battleship-ai.vercel.app

Scope: every defect found between the initial implementation and the merged revision (`dcca467`), how it was found, why it happened, and what was changed. Eleven entries: 2 found by build-time checks, 6 by browser testing, 2 raised by the user, 1 by unit test; plus 1 design mistake rather than a defect.

---

## Summary table

| # | Defect | Found by | Class | Fixed in |
|---|--------|----------|-------|----------|
| 1 | `tsc` could not resolve `process` in the benchmark CLI | Typecheck | Build config | `2d3d30c` |
| 2 | `isFleetDestroyed` used global fleet health instead of the board's own ships | Unit test | Domain logic | `2d3d30c` |
| 3 | Vercel rejected the inferred project name | Deploy | Tooling | n/a (deploy config) |
| 4 | Placement preview skipped the cell under the cursor | Browser test | CSS specificity | `c8882fe` |
| 5 | Hard AI stopped chasing hits **on the dev server only** | Browser test | State mutation / React StrictMode | `c8882fe` |
| 6 | Keyboard focus lost after every shot | Browser test | Accessibility | `c8882fe` |
| 7 | Ships appeared to hang off the bottom/right edge in red; top/left never rejected | User report | UX / coordinate anchoring | `bc893f5` |
| 8 | Mobile cells not filled edge to edge | User report | CSS / mobile WebKit | `4a55021` |
| 9 | Viewport-driven cell size shrank desktop boards below the old fixed 30px | Browser test | Responsive CSS | `60d3430` |
| 10 | Vertical sunk-ship art drawn one cell to the right of its ship | Browser test | CSS transform / overflow alignment | `2009a73` |
| 11 | Tray and logo ship art unreadable at small sizes | Browser test | SVG detail colour / scale | `2009a73` |
| — | Seed input exposed in the player UI | User question | Design mistake | `bbb8407` |

---

## 1. `tsc` could not resolve `process` in the benchmark CLI

**Symptom.** First `npm run typecheck` failed: `Cannot find name 'process'. Do you need to install type definitions for node?`

**Root cause.** `src/bench/simulate.ts` is a Node CLI (it reads `process.argv` and prints to stdout) but the project was scaffolded with browser-only lib/types, so Node globals were not declared.

**Fix.** Installed `@types/node` and added `"node"` to `compilerOptions.types` in `tsconfig.json`.

**Verification.** `npm run typecheck` clean; `npm run bench -- --games 1000` runs.

**Prevention.** Keep Node-only code confined to `src/bench/**`; everything under `src/game/**` and `src/state/**` must remain environment-agnostic.

---

## 2. `isFleetDestroyed` used global fleet health instead of the board's own ships

**Symptom.** A unit test that hit both cells of a board containing only a Destroyer expected the fleet to be destroyed; it wasn't.

**Root cause.** The implementation compared total hits on the board against the constant `FLEET_HEALTH` (17). That is only correct for a full 5-ship board, so any partial board — exactly what tests and future variants use — could never be "destroyed".

**Fix.**

```ts
// before
return totalHits(board) >= FLEET_HEALTH;
// after
return board.ships.length > 0 && board.ships.every(isSunk);
```

**Verification.** Unit tests for both a partial board and a full fleet.

**Prevention.** Derive predicates from the data actually present in the argument, not from global constants that happen to match the default configuration. The test was written before the fix and was **not** relaxed to accommodate the implementation.

---

## 3. Vercel rejected the inferred project name

**Symptom.** First `vercel deploy` failed: project names must be lowercase and cannot contain invalid trailing characters.

**Root cause.** The repository name ends in a hyphen (`Final-Devin-Battleship-AI-`) and the CLI derives the project name from it.

**Fix.** Linked the repo to an explicit valid project: `vercel link --yes --project final-devin-battleship-ai`.

**Verification.** Production deploys succeed; asset hashes served by the live URL are compared against the local `dist/` build after every deploy.

---

## 4. Placement preview skipped the cell under the cursor

**Symptom.** Hovering to place a 5-cell Carrier highlighted only 4 cells in green — the cell directly under the cursor stayed water-blue. The DOM was correct (`aria-label="C6, valid placement"`), so this was purely visual.

**Root cause.** A generic rule, `button:hover:not(:disabled) { background: var(--water); }`, applied to grid cells too. It has a pseudo-class and therefore higher specificity than `.cell-preview`, so the hovered cell's preview colour was overridden — and only ever the hovered cell, which is why the preview looked one short.

**Fix.** Excluded grid cells from the generic hover rule: `button:hover:not(:disabled):not(.cell)`.

**Verification.** Browser test re-checked the cursor cell at multiple positions; later confirmed by pixel sampling.

**Prevention.** Do not let broad element-level hover rules reach components that own their own state colours; scope them with `:not()` or class-based selectors.

---

## 5. Hard AI stopped chasing hits — on the dev server only

**Symptom.** In the production build the Hard AI hit a ship then correctly worked along its axis. On the Vite dev server the same AI scattered its shots after a hit. Same code, same seed, different behaviour — the most valuable bug of the project.

**Root cause.** `gameReducer`'s `aiShot` case mutated AI state: `nextShot(ai)` advanced a PRNG held in a closure and `observe(ai, result)` mutated the `tried`/`misses` Sets and the `hits` array in place. React 18 **StrictMode double-invokes reducers in development**, so every shot was observed twice — the second call saw its own effects, corrupting the target queue and desynchronising the PRNG. Production builds don't double-invoke, so the bug was invisible there. Testing only the production build would have shipped a latent, order-dependent AI.

**Fix.** Made the AI purely functional:

```ts
nextRandom(seed) -> { value, seed }      // PRNG seed threaded through state, no closure
nextShot(state)  -> { coord, state }     // returns the advanced state
observe(state, result) -> AIState        // returns a new state; copies the Sets
```

`AIState` is now fully `readonly` and the reducer threads the returned state:

```ts
const shot = nextShot(state.ai);
const applied = applyShot(state.playerBoard, shot.coord);
const ai = observe(shot.state, applied.result);
```

**Verification.** Regression tests assert that calling `nextShot`/`observe` twice on the same input yields identical results and leaves the input untouched, and that a double-invoked `aiShot` produces the same shot and log. Re-tested in the browser on **both** dev and preview builds; the benchmark (1,000 seeded games) is unchanged, confirming no strength regression.

**Prevention.** Two rules, both now enforced by tests: reducers and the domain layer must be pure (no mutation, no closure state), and **any AI/behavioural change must be exercised on the dev server *and* the production build** — a discrepancy between them is itself the signal.

---

## 6. Keyboard focus lost after every shot

**Symptom.** Firing with `Enter` moved focus to `<body>`, so arrow keys stopped working and a keyboard-only player had to re-tab into the grid after every shot.

**Root cause.** Enemy cells were rendered with `disabled` during the AI's turn. Browsers remove focus from an element that becomes disabled.

**Fix.** Use `aria-disabled="true"` instead, guard the click and key handlers on `interactive`, and update the CSS selectors (`.cell[aria-disabled='true']`). The cell stays focusable but inert.

**Verification.** Browser test asserted `document.activeElement` is still the grid cell button immediately after firing.

**Prevention.** For transiently-inert interactive controls prefer `aria-disabled` + handler guards over `disabled`, unless removing the control from the tab order is genuinely intended.

---

## 7. Ships appeared to hang off the bottom/right edge in red; top/left never rejected

**Symptom.** Placing near the bottom of the grid appeared to let part of the ship sit off the board, shown in red; near the top, the board simply refused to go off the edge and never showed red. Two inconsistent experiences.

**Root cause.** One asymmetry with two symptoms. The hovered cell is the ship's **top/left anchor** and `shipCells` extends `+row`/`+col`, so overflow can only ever happen downward/rightward. `canPlace` correctly rejected those placements, but `boardView` only paints cells that exist in the 10×10 grid, so the off-board portion of the preview was never drawn — a rejected placement *looked* like a ship hanging half off the board. At the top/left edge the ship always extended inward, always fit, and so could never turn red.

**Fix.** New pure helper, applied to both the preview (`App.tsx`) and the actual placement (`placeShip` case in `gameReducer`), so mouse and keyboard agree:

```ts
clampOrigin({ row: 9, col: 0 }, 5, 'vertical') // -> { row: 5, col: 0 }
```

Hovering near an edge now slides the ship back onto the board instead of overflowing, and invalid-red is reserved for a genuine overlap (notice text changed to "That placement overlaps another ship.").

**Verification.** Unit tests for the clamp at all four edges plus an exhaustive check that no coordinate/length/orientation combination yields an off-board origin; reducer tests that the placed cells are the clamped ones. Browser test confirmed exactly 5 valid cells and 0 invalid at `A1`, `A10`, `J1`, `J10` and vertically, and that clicking places exactly the previewed cells.

**Prevention.** When a UI shows a preview of a validated action, the preview and the action must derive from **one** shared, pure origin calculation — and any coordinate anchoring choice should be checked at every edge and corner, not just one.

---

## 8. Mobile cells not filled edge to edge

**Symptom.** On a mobile device, a placed ship's colour did not cover the whole box; cells looked patchy rather than a consistent bold colour.

**Root cause.** Two compounding causes. (a) Cells are `<button>` elements, and mobile WebKit applies its own button chrome unless `appearance` is reset, so the custom background did not reach the edges. (b) Each filled state kept a 1px border in a *different* colour from its fill (`#5d7f8c` for ships, the default `#22496f` elsewhere); at the 26px mobile cell size that ring is a large fraction of the cell, reading as an inset patch rather than a solid block.

**Fix.** Reset `appearance` / `-webkit-appearance` on buttons (plus `-webkit-tap-highlight-color: transparent` and `touch-action: manipulation` to remove the grey tap flash), set every filled state's `border-color` to match its own `background`, added `background-clip: border-box`, and bolded the ship fill from `#43606b` to `#4a7f92`.

**Verification.** Because a screenshot cannot prove the *absence* of a 1px ring, fills were verified by sampling pixel runs from screenshots at a measured 388px viewport and at desktop width: each cell is one uninterrupted colour run separated by the 2px grid gap (so a 5-cell Carrier still reads as 5 boxes), with no `#5d7f8c`/`#22496f` ring anywhere. Also checked no horizontal overflow (`scrollWidth === clientWidth`) and that the focus ring is still visible over the red and orange fills.

**Known limitation.** The narrow viewport was 388px, not exactly 380px (Chrome enforces a ~500px minimum window, so window resize was combined with page zoom), and no physical touch device was available — tap behaviour was inferred from clicks plus the computed `-webkit-tap-highlight-color` and `appearance` values.

**Prevention.** Reset `appearance` on any element repurposed as a coloured tile; keep a filled tile's border colour equal to its fill so it renders as one block at any size; verify colour claims by pixel sampling rather than eyeballing.

---

## 9. Viewport-driven cell size shrank desktop boards below the old fixed size

**Symptom.** After making `--cell` viewport-derived, measured cell sizes regressed on several layouts: 768×1024 fell to the clamp floor, and on some desktop widths the placement board's cells were *smaller* than the playing board's and smaller than the previous fixed 30px.

**Root cause.** A single divisor was used for all layouts. It assumed two boards plus the shot log always share one row, which is only true above the 1100px breakpoint — on phones, small tablets and the placement screen a board owns its row, so dividing by the two-board share made every cell roughly half the space actually available.

**Fix.** Two divisors selected by layout: `(100vw - 60px)/11` when a board owns its row (including the placement screen, tagged `.app-placement`), the two-board share only above 1100px; boards stack below 1100px; a `100vh` term keeps a whole board on screen; and a 30px floor above the desktop breakpoint guarantees no desktop layout is smaller than the previous fixed size.

**Verification.** CDP viewport emulation at eight sizes, reading the computed `--cell` in both phases and asserting `scrollWidth === clientWidth`: 375×667 28.6, 390×844 30, 768×1024 52, 1024×768 42.5, 1280×800 45.5 | 34.5, 1600×1069 52 | 45.3, 844×390 landscape 30 — every one previously 30px (26px mobile), zero horizontal overflow.

**Prevention.** When a size is derived from the viewport, measure it at every breakpoint in both phases rather than reasoning about the formula; a responsive formula is only correct for the layout it assumes.

---

## 10. Vertical sunk-ship art drawn one cell to the right of its ship

**Symptom.** With sunk ships rendered as one continuous red ship, vertical wrecks were visibly offset — the art sat about a cell right of the sunk cells it was meant to cover, while horizontal wrecks were correct.

**Root cause.** The wreck wrapper is sized to the ship's footprint, so for a vertical ship it is one cell wide. The artwork is drawn horizontally and rotated 90°, so *before* rotation it is `length` cells wide — much wider than its wrapper. The wrapper centred it with `display: grid; place-items: center`, but a grid item larger than its track is aligned from the start edge rather than centred, so the rotation pivoted around the wrong point.

**Fix.** Position the art absolutely and centre it on the wrapper independently of its own size, composing the rotation onto the centring transform:

```css
.wreck-art { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); }
.wreck-vertical .wreck-art { transform: translate(-50%, -50%) rotate(90deg); }
```

**Verification.** Measured rather than eyeballed: for every `.wreck`, compare its bounding rect against the rects and `aria-label`s of the cells whose centres fall inside it. Across desktop (45.27px cells) and phone (30px, production build), both boards and both orientations — including the bottom-row Carrier and right-column Cruiser — the covered cell count equals the ship length, every covered cell reads `sunk`, their union equals the wreck rect, and the art stays inside the grid.

**Prevention.** Never rely on flex/grid centring for content that overflows its box; centre with `translate(-50%, -50%)` and compose further transforms onto it. Verify overlay geometry by comparing rects to the elements it claims to cover — a screenshot cannot distinguish a one-cell offset from correct art.

---

## 11. Tray and logo ship art unreadable at small sizes

**Symptom.** The first pass reused the compact top-down silhouettes (drawn for board overlays) in the ship tray and header. At tray scale they read as anonymous blobs — the five classes were not distinguishable, which was the whole point of the feature.

**Root cause.** Two compounding issues: a top-down outline carries almost no class-identifying information at ~20px tall, and the detail elements were painted in a dark fixed colour (`rgba(4, 20, 38, 0.45)`) that disappeared against the pale, amber and red state fills.

**Fix.** Added a separate `ShipProfile` side-profile drawing per class (carrier's flat deck and island, battleship's turrets, cruiser's smaller superstructure, submarine's capsule hull and conning tower, destroyer's compact hull), raised tray art to 26px, and switched detail fills to `currentColor` so the whole silhouette inherits the row's state colour. The top-down `ShipIcon` is kept for board wrecks, where a plan view is correct.

**Verification.** Inspected in the browser at desktop, tablet and phone widths; the testing pass confirmed five distinct silhouettes (85/68/51/51/34px wide) with the ship being placed amber and sunk ships red.

**Prevention.** Icon artwork must be reviewed at the size it will actually render, not at authoring size, and state-coloured art should inherit `currentColor` rather than hard-coding fills.

---

## Design mistake (not a defect): seed input in the player UI

**Symptom.** The user asked what "Seed" on the placement screen was supposed to mean.

**Root cause.** The spec required a seeded PRNG so games are reproducible and the AI benchmarkable. That is a sound engineering requirement, but exposing the raw seed as an editable number input put a developer control into a player-facing UI with no explanation of its purpose.

**Fix.** Removed the input. Each game picks its own seed, the game-over banner still reports it, and reopening the app with `?seed=<n>` replays that exact game. A test asserts no seed control renders, so it cannot silently return.

**Prevention.** Reproducibility hooks belong in a URL parameter, a debug panel, or the test harness — not in the default player UI.

---

## What the process caught, and what it didn't

- **Unit tests / typecheck caught** the domain and build-config defects (#1, #2) before any UI existed.
- **Browser testing caught** everything visual and environment-dependent (#4, #5, #6). #5 in particular was invisible to the test suite as it stood and only appeared as a **dev-vs-production discrepancy** — which is why both are now tested every run.
- **Browser testing also caught** the responsive and artwork geometry defects (#9, #10, #11), none of which the unit tests could see: two were only visible as *measurements* (computed cell size, overlay rect vs. covered cells), and one only as a judgement about legibility at render size.
- **Neither caught** #7 or #8: an unstated UX expectation about edge behaviour, and a mobile rendering issue on a device class not represented in the test environment. Both came from the user. The gaps were closed by adding regression tests (clamp) and a pixel-sampling technique (fills) so they cannot silently return.

## Current state

54 unit/component tests, ESLint and `tsc --noEmit` clean, production build green, CI green on PR #1 (now merged as `dcca467`), and a 1,000-game benchmark (hard 43.9 mean shots / 64 max, medium 61.0, easy 95.4) that has not moved across any of these fixes. Production serves the tested build and a full deterministic game (`?seed=12345`) reaches the victory curtain there.

The AI-win path, previously unverified, has since been observed in the browser by playing deliberate misses against the hard AI: the red "You Lost" curtain renders with focus on *Play again*, over a banner reading `The AI wins.`

Still unverified: exact 380px layout (Chrome's minimum window is ~500px; 390×844 is emulated) and real touch input on a physical device.

One known cosmetic issue, unfixed: after game over, revealed **enemy** ship cells carry the `aria-label` `"H2, your ship"` on the Enemy waters board, because the cell-state label text is shared between the two boards. Wording only — sunk cells read `sunk` correctly.

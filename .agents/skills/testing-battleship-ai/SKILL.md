---
name: testing-battleship-ai
description: How to run and E2E-test the Battleship AI Vite/React SPA (deterministic seeds, fog-of-war checks, difficulty observation, narrow-viewport testing).
---

# Testing the Battleship AI SPA

## Running it
- `npm install`, then `npm run dev` → http://localhost:5173. No auth, no backend.
- Production check: `npm run build && npx vite preview --port 4173` → http://localhost:4173.
- **Test both dev and preview when AI behaviour is in scope.** `gameReducer` is pure and `AIState` is immutable (its PRNG seed lives in state), so dev and preview should now behave identically. If the "hard" AI stops chasing hits on 5173 but not on the preview build, purity has regressed — React 18 `StrictMode` double-invokes reducers in dev, so any mutation inside `aiShot` makes the AI observe each shot twice.

## Deterministic setup (makes fog-of-war/hit-miss testing strong)
Load the app with `?seed=12345` (there is no seed input in the UI). The enemy fleet is `randomFleet(mulberry32(seed ^ 0x5bf03635))`.
For seed `12345` the enemy fleet is:
Carrier `C10 D10 E10 F10 G10`, Battleship `E8 F8 G8 H8`, Cruiser `J8 J9 J10`, Submarine `D4 D5 D6`, Destroyer `H2 H3`.
Grid labels are column letter + row number (`C10` = column C, row 10). Knowing the layout lets you (a) prove fog of war (those cells must read `…, unknown`), (b) predict every hit/miss, and (c) finish a game in ~18 clicks.

## Useful UI facts
- Board cells are `<button>` with `aria-label="<coord>, <state>"` (`unknown` / `miss` / `hit` / `sunk` / `your ship` / `valid placement` / `invalid placement`) — read the annotated DOM instead of eyeballing colours.
- Enemy cells carry `aria-disabled="true"` during the AI turn (~550ms, `AI_DELAY_MS`) rather than `disabled`, so clicks are ignored while keyboard focus stays on the grid — arrows + `Enter`/`Space` keep working across turns. If focus jumps to `<body>` after firing, the board went back to using `disabled`.
- The placement preview must colour the cell under the cursor too. It previously did not, because the generic `button:hover:not(:disabled)` rule outranked `.cell-preview`; that rule now excludes `.cell`. A preview that looks one cell short means the exclusion was lost.
- "Play again" keeps the difficulty but generates a NEW random seed (`initialState(state.difficulty)`), ignoring `?seed=` — reload the URL to replay the same layout.
- The game-over banner reports the seed that was actually used, so any manual bug repro can be replayed with `?seed=<that value>`.

## Narrow-viewport (mobile) testing on Linux
Chrome enforces a ~500px minimum window width, so `xdotool windowsize <id> 380 1100` cannot reach 380px. Two options:
1. Preferred, exact: drive **CDP `Emulation.setDeviceMetricsOverride`** (`{width, height, deviceScaleFactor: 1, mobile: true}`) on the visible tab over the remote-debugging port, and `Emulation.clearDeviceMetricsOverride` afterwards. This reaches exact 375/390/414/844 widths and, with `mobile: true`, gives overlay scrollbars so `clientWidth === 100vw` like a real phone. With `mobile: false` Chrome adds a classic ~15px scrollbar, so `clientWidth` is 1009 at a 1024 viewport — that is not overflow; compare `scrollWidth === clientWidth` instead.
2. Fallback: resize as small as allowed then page-zoom (`ctrl+equal` ×2 ≈ 125%) and read back `window.innerWidth`.

## Measuring responsive board geometry
Board size is viewport-driven: `--cell` is a `clamp()` on `.app` (and a separate, larger formula on `.app-placement`, the class `App.tsx` adds only during placement), consumed by `.cell`, `.grid-label`, `.grid-corner`, with `border-radius: max(2px, cell*0.1)` and label font `max(0.55rem, cell*0.4)`. When verifying a sizing change:
- Compute the expected `--cell` per viewport/phase by hand from the CSS first, then compare with `getComputedStyle(app).getPropertyValue('--cell')` and the measured `.cell` `getBoundingClientRect()`. A wired-up-wrong implementation shows a flat value instead.
- Per viewport record: `innerWidth/Height`, `documentElement.scrollWidth/clientWidth` (horizontal overflow), `scrollHeight/clientHeight` (whether board + ship tray needs vertical scrolling — likely on phones and on short landscape), each `.grid` right edge vs its container, and row/column label alignment (`label.top ≈ row.top`, `header.left ≈ column.left`).
- Watch for clamp **floors**: the playing formula divides the width by 22 (two boards), so ~768px-wide viewports fall to the 22px floor and the board can get *smaller* than on a phone; the placement formula's `(100vh - 600px)/11` term floors at 24px on 768–800px-tall desktops, so placement cells can end up smaller than playing cells. Assert monotonic growth and placement-vs-playing explicitly rather than assuming.
- Sweep both phases per viewport by navigating `?seed=12345`, measuring, clicking `Random` then `Start game`, measuring again; then `Play again` to confirm the phase class and cell size revert.

## Proving cell colours are solid (mobile styling regressions)
A screenshot cannot prove the absence of a 1px border ring, so sample pixels out of the screenshot instead of eyeballing it:
```python
from PIL import Image; from itertools import groupby
im = Image.open('shot.png').convert('RGB'); px = im.load()
row = [px[x, y] for x in range(x0, x1)]          # y = centre line of a cell row
print([(len(list(g)), '#%02x%02x%02x' % c) for c, g in groupby(row)])
```
Screenshots are captured at ~1.5625× the tool's coordinate space, so multiply screenshot coordinates by 1.5625. Cell size is now viewport-derived, so derive the expected run length from the measured `.cell` width rather than assuming 30px/26px (e.g. 45px runs at a 1600×1069 viewport). For crisp edges grab a full-resolution frame with `import -window root /tmp/full.png` instead of a downscaled tool screenshot.
Expected palette: ship `#4a7f92`, valid preview `#4caf50`, invalid/sunk `#c1121f`, miss `#7d97ad` (with an intentional `#0a1f38` centre dot from `.cell-miss::after`), hit `#ff8c42`, grid gap/background `#0a1f38`, unplayed cell `#13315c`/`#22496f` border, focus outline `#ffd166`.
- PASS = one uninterrupted colour run per cell plus a 2px `#0a1f38` separator between adjacent same-state cells (so a 5-cell ship still reads as 5 boxes).
- FAIL = a `#5d7f8c` or `#22496f` edge inside a filled cell (the fill is inset in a contrasting border) — that is the mobile bug users report as "the colour is not applied to the whole box".
Also assert the mobile chrome resets on a cell: `getComputedStyle(cell).webkitTapHighlightColor === 'rgba(0, 0, 0, 0)'` and `appearance === 'none'`; without them WebKit draws its own button chrome and a grey tap flash.

## Verifying sunk-ship (wreck) art geometry
Sunk ships are drawn as one absolutely-positioned red ship per ship, offset with `6px` grid padding + a label gutter and sized in `var(--cell)`/`var(--cell-gap)`, rotated 90° when vertical. Off-by-one/drift bugs live exactly here (a vertical-wreck one-cell-right offset has already happened once), and a screenshot cannot reliably distinguish a 1-cell drift at 30px cells. Measure instead: for each `.wreck`, take its client rect, collect the aria-labels of every `.cell` whose centre falls inside it, and assert
1. covered-cell count == ship length, 2. every covered label ends in `sunk`, 3. the union of covered cell rects equals the wreck rect (±0.75px), 4. the wreck rect is inside the grid box, 5. per board, total covered cells == number of `sunk` cells.
Cover both orientations, both boards (player wrecks come from AI hits), and at least one bottom-row/right-column ship (e.g. seed 12345's Carrier `C10–G10` and Cruiser `J8–J10`), at desktop and at a phone width.

## Result curtain (`ResultOverlay`) and forcing the AI-win path
The game-over curtain is `position: fixed; inset: 0`, `role="alertdialog"`, `aria-modal="true"`, autofocuses “Play again”, and is dismissed by “View the boards” or Escape (the stats banner stays underneath). Check `document.activeElement` **while the curtain is still visible** — after dismissal it is `BODY`, which is easy to misreport as a focus bug. After dismissal, assert `document.elementFromPoint(innerWidth/2, innerHeight/2)` is a board element (the overlay must not intercept clicks).
To see the red “You Lost” curtain without faking it, deliberately never sink the enemy fleet: with `?seed=12345` fire only at cells that are empty for that seed (all of rows 1 and 7, and rows 5/9 except `D5`/`J9`) and let hard AI work. This ends in an AI win in roughly 35–55 AI shots (34 and 53 observed), i.e. ~2–4 minutes of clicking with ~2.2s between shots to let the AI reply.

## Supporting non-UI evidence
`npx tsx src/bench/simulate.ts --games 300` prints mean shots per difficulty (expect roughly easy ~95, medium ~61, hard ~43). Use it to back up, never to replace, UI observation.

## Devin Secrets Needed
None — the app has no auth or backend.

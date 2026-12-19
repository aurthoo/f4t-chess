# Task 4: Canonical FEN Board Projection

## Status

DONE — board rendering now uses canonical chess.js FEN projections, with opponent MOVE validation and stale/duplicate rejection.

## Work performed

- Added focused `test/board-projection.test.js` coverage for projection order and canonical opponent MOVE rendering.
- Added `BoardUI.projectPosition(fen, lastMove)`; position update occurs before stale markers are cleared and reapplied.
- Routed network snapshot reconciliation and persisted snapshot reconciliation through canonical FEN projection.
- Updated opponent MOVE handling to require canonical payload FEN, validate chess.js's resulting state, roll back mismatches, and avoid stale/duplicate renders.
- Made cm-chessboard loading asynchronous so Node tests can load `BoardUI` without resolving browser CDN imports.

## Checks

- TDD red: focused projection test failed because `BoardUI.projectPosition` did not exist; canonical opponent projection test also failed because no projection occurred.
- Targeted: `npm test -- test/board-projection.test.js` — 3 passed.
- Full suite: `npm test` — 58 passed.
- `node --check app.js`, `node --check lib/board-ui.js`, `node --check lib/network.js` — passed.
- `git diff --check` — passed.

## Constraints

- Only canonical payload FEN accepted for MOVE/snapshot rendering.
- Invalid moves and mismatched canonical state roll back or are ignored.
- Stale sequences and duplicate/current-position state are not rendered.

# Reconnect wiring fix report

## Changes

- Routed undo/redo setup-control updates through `deps.updateSetupControls` with the
  complete UI-control arguments. The dependency wrapper forwards supplied arguments
  and otherwise derives the normal app values.
- Added `deps.resetGameState` as a wrapper over `deps.applyNewGameState`, and remote
  `NEW_GAME` continues to call it with `announce=false`. This uses the existing local
  new-game path without recursively broadcasting.
- Added focused static wiring regressions in `test/reconnect-wiring.test.js`.

## Verification

- `npm test`: 87 tests passed.
- Owner reconnect Playwright (`npx playwright test e2e/multiplayer.spec.js --grep "owner reconnect" --project=chromium`): failed. The harness reported `ownerReconnect=true` but `priorMatchRestored=false`, `recoverableMatchSnapshot=false`, and owner runtime remained `LOBBY` (guest remained `STARTED`); `boardParity=true`.

## Concern

The owner reconnect acceptance failure is outside the two wiring blockers directly changed here: the owner reload did not restore a recoverable match snapshot and did not regain STARTED runtime state. No unrelated reconnect/persistence code was changed per scope. Browser console/network evidence would be needed to determine whether this is timing, snapshot persistence/restore, or a separate runtime-reconnect issue.

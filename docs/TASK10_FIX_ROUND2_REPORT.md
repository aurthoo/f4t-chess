# Task 10 Fix Round 2

## Changes

- Updated realtime decline/cancel acceptance to use the guest app control, so the
  guest action crosses the same match transport to the owner instead of injecting
  a synthetic owner-frame envelope. The scenario asserts guest and owner lobby states.
- Strengthened owner reconnect acceptance assertions to cover prior match/state
  restoration and owner/guest board parity after reconnect.
- Added an acceptance-frame source check in the harness report bridge.
- Removed the nonexistent `undoRedo` named singleton import from
  `lib/game-management.js`; reset, apply, and new-game paths now use `deps.undoRedo`.
- Added ES-module exports for `DISPLAY_MODE` and `ROLE` from the Free4Talk client,
  resolving the remaining named-import module blocker in `free4talk-handler.js`.

## Validation

- `npm test`: 84 tests passed.
- Targeted Playwright:
  `npx playwright test e2e/multiplayer.spec.js --grep "realtime acceptance" --reporter=line`
  — 9 passed.

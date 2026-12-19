# Task 4 Fix Round 1

## Changes

- Added stale-sequence rejection to `handleGameState` before state loading.
- Added pre-sync FEN rollback for failed or non-canonical `GAME_STATE` loads.
- Made board position projection await cm-chessboard's asynchronous `setPosition`, then clear/reapply markers.
- Added focused tests for stale state sync, canonical mismatch rollback, and async marker ordering.

## Validation

- `npm test`: 61 tests passed.
- Targeted `node --test test/board-projection.test.js`: 5 tests passed.
- `npm run test:e2e -- --reporter=line`: 5 passed / 15 failed. Failures were in existing persistence/variant/draw/resign scenarios; owner/guest persistence paths passed. No dedicated browser marker-order scenario was added because the E2E harness/suite is already failing broadly and lacks a focused projection seam.

## Diff Summary

- `lib/network.js`: stale `GAME_STATE` guard and canonical mismatch rollback.
- `lib/board-ui.js`: await position update before marker work.
- `test/board-projection.test.js`: async and rollback regression coverage.

# Task 4 Fix Round 2

## Changes

- Restored the pre-sync variant after failed or canonically mismatched `GAME_STATE` application, before restoring the rollback FEN.
- Serialized board projections and made concurrent requests latest-wins: stale queued requests are skipped, while an in-flight request finishes before the latest request is applied.
- Added regressions for snapshot mismatch rollback across variants and concurrent asynchronous projections.

## Validation

- Targeted `node --test test/board-projection.test.js`: 7 tests passed.
- `npm test`: 63 tests passed.

## Diff Summary

- `lib/network.js`: variant/FEN rollback for failed and mismatched snapshot application.
- `lib/board-ui.js`: serialized, latest-wins `projectPosition`.
- `test/board-projection.test.js`: concurrent projection and variant rollback coverage.

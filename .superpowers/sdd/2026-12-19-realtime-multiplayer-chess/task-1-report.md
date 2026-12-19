# Task 1: Capture Realtime Clock Evidence

## Status

DONE_WITH_CONCERNS — the diagnostic harness and trace template/spec integration are present, but production and valid application clock evidence could not be captured in this environment.

## Work performed

- Created `test-fixtures/clock-trace-harness.html`, clearly marked diagnostic and temporary.
- Integrated `e2e/multiplayer.spec.js` with a focused Playwright check that the harness loads and emits a structured trace report.
- Created `docs/clock-trace-template.md` for cadence, jitter, thresholds, timeout attribution, and environment/production availability.

## Attempted production/browser capture

1. Started the repository Playwright web server and opened the harness under Chromium.
2. Loaded owner and guest app iframes through the harness's local origin bridge.
3. Sent ME, PARTICIPANT_LIST, DISPLAY_MODE, and READY messages and exercised the harness authority-loss/reconnect sequence.
4. Attempted normal-move and clock trace collection.

The local app did not initialize because the browser reported the pre-existing module error:

`The requested module './undo-redo.js' does not provide an export named 'undoRedo'`.

This is outside Task 1's permitted files and prevented owner/guest app initialization, normal move capture, and meaningful `Clock.getTime()`/chess-turn/status snapshots. The harness therefore reports attempted trace plumbing rather than fabricated app evidence.

## Evidence gaps

- No production Free4Talk or production hardware access was available.
- No measured production clock cadence or payload delivery jitter.
- No established responsive/paused thresholds.
- No valid normal move trace.
- No valid owner-disconnect/reconnect application trace.
- Timeout candidates could not be attributed from a live initialized app: owner clock, guest clock, and local `gameState.checkTimeLoss()` attribution remains unverified.

## Timeout source verification

No timeout candidates can be claimed from the blocked run. The harness/template are structured to classify a candidate by owner clock reaching zero, guest clock reaching zero, or timeout/local-loss status inconsistent with both displayed clocks, but those classifications require an initialized application and should not be inferred from the blocked current run.

## Checks

- Focused Playwright check: `npx playwright test e2e/multiplayer.spec.js -g "diagnostic realtime clock trace harness" --reporter=line` — passed (harness loads and emits diagnostic report structure).
- Browser console/module blocker noted above.

## Constraints

The harness uses origin/source checks for external app postMessage routing. READY is treated as app/protocol initialization, not player readiness. No permanent participant IDs are stored. Names/avatars/profile presentation were not used or changed.

## Follow-up review fixes (2026-12-19)

The harness was corrected after review of the initial Task 1 attempt:

- Parent/child `postMessage` capture now accepts the actual harness parent source on the child WindowProxy listener; it rejects mismatched origins, mismatched child WindowProxy relationships, and sources other than the harness parent. `payload-app-received` is emitted only for that validated relationship.
- The harness records structured `payload-event` observations for `CLOCK_STATE`, `STATE_SNAPSHOT`, `DISPLAY_MODE`, and `MOVE`, plus structured `authority-event` records for authority loss/reconnect. When no valid payload of an expected type is captured, the harness records that protocol type as `status: "unavailable"` rather than treating DOM/status text as payload evidence.
- Normal-move evidence is now based only on captured app/bridge `MOVE` payload events. DOM position/status changes and status regexes are not used to set `normalMoveObserved` or `moveSeen`.

### Follow-up attempted run and evidence boundary

Attempted the focused diagnostic harness test in this worktree:

- Command: `npx playwright test e2e/multiplayer.spec.js -g "diagnostic realtime clock trace harness" --reporter=line`
- Result: `1 passed (21.5s)`.

This verifies the harness/spec integration and report structure. It is not, by itself, a claim of initialized-app, normal-move, clock, or authority live evidence. The harness's own report must be interpreted from its structured `payload-event` records and unavailable markers; no live evidence was fabricated in this follow-up report. The earlier report's app initialization/module blocker remains applicable to the prior attempted run unless a later successful run demonstrates otherwise. No production Free4Talk or production-hardware capture was claimed.

### Concerns

- The 2026-12-19 prior report referenced a module initialization blocker for `undo-redo.js`; the follow-up focused test passed this worktree's harness integration, but this report does not use it as proof of app initialization or live protocol capture.
- Valid app initialization, real `Clock.getTime()` snapshots, normal `MOVE` payload capture, and owner disconnect/reconnect application evidence still require an observed successful initialized-app run.
- If live evidence is unavailable or blocked, downstream cadence, jitter, thresholds, and timeout attribution remain unknown.

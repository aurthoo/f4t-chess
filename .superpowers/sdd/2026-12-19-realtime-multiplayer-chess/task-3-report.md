# Task 3: Match State Machine and Broadcast Challenge Locking

## Status

DONE — match lifecycle state machine, challenge locking, app controls, lobby status copy, and pre-start move-input gating were implemented.

## Work performed

- Added `lib/match-controller.js` with lobby/challenge/pending/started/paused/finished states, challenge offer/accept/decline/cancel/start/pause/resume operations, participant eligibility filtering, and broadcast envelope emission.
- Added focused `test/match-controller.test.js` coverage for lifecycle states, eligible roles, challenge cancellation, and first-accept opponent locking.
- Wired challenge controls and match state/status handling into `app.js` and added lobby controls/status copy to `index.html`.
- Kept board move input disabled outside `STARTED`; `Free4Talk` board initialization now starts with move input disabled.

## Checks

- TDD red phase: `npm test -- test/match-controller.test.js` failed because `lib/match-controller.js` did not exist.
- Targeted: `npm test -- test/match-controller.test.js` — 4 passed.
- Full suite: `npm test` — 51 passed.
- `node --check app.js` — passed.
- `git diff --check` — passed.

## Constraints

- Only OWNER/GUEST roles are eligible for match opponents; spectators cannot offer or accept matches.
- OWNER is the match authority and the owner locks the first eligible acceptance.
- Subsequent accepts are ignored while an opponent is locked.
- READY remains integration-only and no match is started by READY.

## Concerns

- Match protocol envelopes from `Free4Talk` application messages are handed to `MatchController`; production participants and sequence context should be connected consistently with the existing network match context before stricter match transport is enabled.

## Fix round 1

- Match-controller emissions now pass `validateMatchEnvelope` before broadcasting, and controller construction/emission was aligned with mandatory match and protocol versions.
- Broadcast challenge handling now accepts eligible OWNER/GUEST senders and receivers; guest-originated challenges can be received and processed by the OWNER, while challenge senders and receivers are not rejected solely by receiver role.
- Added centralized BoardUI move-input guarding. Board initialization no longer enables input, and `enableMoveInput`/`handleMoveInput` require the app guard (match `STARTED` plus `gameState.canMove()`), preventing app, game-management, or network enable calls from bypassing match and turn gating.
- Expanded controller tests for emitted envelope validity, guest challenges received by OWNER, broadcast receive/accept locking, decline/cancel, pause/resume/finished, and subsequent accepts.
- Verification: `npm test` passes all 55 tests and `git diff --check` passes.

## Fix round 2

- Added a controller regression test that broadcasts one OWNER challenge to two distinct eligible GUEST participants, delivers both GUEST accept envelopes to the OWNER, and proves the first accept locks exactly one opponent while the second accept is ignored.
- The existing controller locking behavior satisfies the scenario; no production-code adjustment was required.
- Verification: focused `npm test -- test/match-controller.test.js` — 9 passed; full `npm test` — 56 passed.

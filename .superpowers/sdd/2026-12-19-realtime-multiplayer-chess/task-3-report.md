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

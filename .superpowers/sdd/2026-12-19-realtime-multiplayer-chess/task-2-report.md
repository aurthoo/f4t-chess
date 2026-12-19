# Task 2: Match Protocol Contracts and Envelope Validation

## Status

DONE — match protocol contracts, validation, tests, and network boundary integration were implemented.

## Work performed

- Added `lib/match-protocol.js` with `createMatchEnvelope`, `validateMatchEnvelope`, `nextMatchSequence`, and match-envelope detection.
- Added match kinds and protocol version exports in `lib/constants.js`.
- Integrated match-envelope validation into `NetworkManager.handleMessage({ from, data })` before legacy message-type handling; valid envelopes have their payload merged into the existing handler payload.
- Added `test/match-protocol.test.js` covering valid envelopes, wrong sender, wrong match, stale and duplicate sequences, malformed payloads, and sequence advancement.

## Envelope behavior

- Envelopes contain `matchId`, `matchVersion`, `senderId`, `seq`, `type`, and `payload`.
- Validation checks object shape, kind, payload object shape, sequence, active match, protocol version, Free4Talk `from`/sender consistency, optional participant membership, and stale/duplicate sequence context.
- Existing legacy chess messages remain handled for compatibility; match envelopes are identified by match envelope fields and return before normal handling if invalid.

## Checks

- TDD red phase: `npm test -- test/match-protocol.test.js` failed because `lib/match-protocol.js` did not yet exist.
- Targeted: `npm test -- test/match-protocol.test.js test/network-clock.test.js` — 10 passed.
- Full suite: `npm test` — 39 passed.
- `git diff --check` — passed.

## Constraints

- Match sender identity is validated against `MESSAGE.from` and optional room participant context; no permanent participant identity is stored.
- Participant IDs remain room-session scoped.
- No UDP transport or source/origin changes were introduced.
- `READY` is not interpreted as player readiness.
- Free4Talk profile iframe handling was not changed.

## Concerns

- `NetworkManager` currently has match context only through `setMatchContext`; production participant-list/match lifecycle wiring will need to supply active match ID, participant IDs, and sequence tracking as those controllers are implemented.
- Legacy network payloads remain accepted for compatibility; strict all-envelope use should be enabled when match lifecycle integration replaces legacy messages.

## Follow-up Review Fixes

- `NetworkManager` now establishes match context only from a trusted, active context containing a match ID and participant IDs. Envelope handling does not derive the expected match ID from the incoming envelope, and envelopes are rejected without active context or for another match.
- Match envelopes now require both `matchVersion` and `protocolVersion`, require a non-empty `senderId`, and validate sender membership when participant context is supplied. Protocol and sender requirements no longer depend on optional context defaults.
- Replay handling rejects sequences at or below `lastSequence` by default; replay remains available only through an explicit `sequencePolicy: 'allow-replay'` or `allowSequenceReplay: true` policy.
- Envelope and payload plain-object checks now accept only `Object.prototype` and null prototypes, rejecting arrays and objects with Date, Map, or custom prototypes.
- Added focused `handleMessage`/`setMatchContext` coverage and protocol edge-case tests.

## Follow-up Verification

- Focused: `npm test -- test/match-protocol.test.js test/network-clock.test.js test/network-match-context.test.js` — 18 passed.
- Full suite: `npm test` — 47 passed.
- `git diff --check` — passed.

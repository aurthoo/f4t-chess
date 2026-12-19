# Realtime Multiplayer Chess Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement reliable owner-authoritative multiplayer chess with mutual confirmation, canonical board projection, owner clock authority, and Free4Talk-compliant identity presentation.

**Architecture:** Keep vanilla ES modules and existing chess.js/cm-chessboard/Free4Talk integration. Add focused match/protocol/clock modules around the existing monolithic app wiring, preserve owner authority for the lifetime of a match, and make all visual board changes projection of canonical FEN.

**Tech Stack:** Vanilla JavaScript ES modules, chess.js, cm-chessboard, Free4Talk postMessage, Node `node:test`, Playwright.

**Spec:** [Realtime Multiplayer Chess Design](../specs/2026-12-19-realtime-multiplayer-chess-design.md)

## Global Constraints

- External app iframe communication must validate `event.source === window.parent` and the configured Free4Talk parent origin.
- `ME` is `{ id, role }`; raw names/account data must not be assumed.
- Names and avatars must use Free4Talk profile iframes.
- `PARTICIPANT_LIST` is app-session membership, not complete voice-room membership.
- Free4Talk `READY` initializes the app integration and is not player readiness.
- TCP is authoritative for important actions/state; UDP is not used for authoritative match state.
- OWNER is the match authority; no automatic ownership transfer.
- Board move input is disabled until mutual confirmation and `STARTED`.
- A guest must not independently publish normal timeout or active-match final result.
- Participant IDs are room-scoped and must not be persisted as permanent identities.
- Use existing chess.js/cm-chessboard dependencies unless a task identifies a justified need.

## Review Focus

- A stale/duplicate/out-of-order move must not alter board or sequence; prove in `test/match-protocol.test.js` via stale sequence and wrong-match payloads.
- A challenged room with concurrent accepts must lock exactly one opponent; prove in `test/match-controller.test.js` via broadcast challenge followed by two accepts.
- Owner disconnect must produce pause/no false timeout and owner reconnect resume; prove in `test/match-controller.test.js` and `test/network-clock.test.js`.
- A receiving opponent move must project canonical FEN, not just markers; prove in `test/board-projection.test.js` and multiplayer Playwright.
- Owner/guest clocks may have latency but must not let guest publish normal timeout; prove in `test/clock-authority.test.js`.

---

### Task 1: Capture Realtime Clock Evidence

**Files:**

- Create: `test-fixtures/clock-trace-harness.html` (temporary diagnostic harness)
- Modify: `e2e/multiplayer.spec.js`
- Create: `docs/clock-trace-template.md`

**Interfaces:**

- Consumes: existing app Free4Talk postMessage bridge and clock messages.
- Produces: a timestamped trace artifact containing owner/guest clock snapshots, move events, display-mode events, authority loss/reconnect, and payload send/receive timestamps.

- [ ] **Step 1: Add a clock trace harness that records owner and guest `Clock.getTime()`, chess turn, and status every tick and at every `MOVE`, `CLOCK_STATE`, `STATE_SNAPSHOT`, `DISPLAY_MODE`, and authority lifecycle event.**
- [ ] **Step 2: Run the harness through the existing multiplayer bridge and capture at least one normal move and one owner-disconnect/reconnect sequence.**
- [ ] **Step 3: Verify the trace identifies the source of each timeout candidate: owner clock, guest clock, or local `gameState.checkTimeLoss()`.**
- [ ] **Step 4: Record measured cadence, delivery jitter, and responsive/paused thresholds in `docs/clock-trace-template.md`, or document that production hardware unavailable.**
- [ ] **Step 5: Keep the harness clearly marked diagnostic and do not use it as a production test unless the trace proves stable.**
- [ ] **Step 6: Commit the trace harness, template, and observations with `chore: add realtime clock trace evidence`.**

### Task 2: Add Match Protocol Contracts and Envelope Validation

**Files:**

- Create: `lib/match-protocol.js`
- Create: `test/match-protocol.test.js`
- Modify: `lib/constants.js`
- Modify: `lib/network.js`

**Interfaces:**

- Consumes: sender ID from Free4Talk `MESSAGE.from`, participant list, and application payload.
- Produces: `createMatchEnvelope(senderId, matchId, seq, type, payload)`, `validateMatchEnvelope(envelope, context) -> {valid, reason}`, and `nextMatchSequence(current) -> number`.

- [ ] **Step 1: Write failing tests for valid envelope, wrong sender, wrong match, stale sequence, duplicate sequence, and malformed payload.**
- [ ] **Step 2: Run `npm test -- test/match-protocol.test.js` and verify the tests fail.**
- [ ] **Step 3: Implement `createMatchEnvelope(...)` and `validateMatchEnvelope(...)` in `lib/match-protocol.js`; define message kinds `MATCH_CHALLENGE`, `MATCH_ACCEPT`, `MATCH_DECLINE`, `MATCH_CANCEL`, `MATCH_START`, `MATCH_START_ACK`, `MOVE`, `STATE_SNAPSHOT`, `CLOCK_SNAPSHOT`, `SYNC_REQUEST`, `GAME_RESULT`, `MATCH_PAUSE`, and `MATCH_RESUME`.**
- [ ] **Step 4: Integrate envelope validation at the `NetworkManager.handleMessage({from,data})` boundary before message-type handling.**
- [ ] **Step 5: Run `npm test -- test/match-protocol.test.js test/network-clock.test.js` and verify pass.**
- [ ] **Step 6: Commit with `feat: add match protocol validation`.**

### Task 3: Add Match State Machine and Broadcast Challenge Locking

**Files:**

- Create: `lib/match-controller.js`
- Create: `test/match-controller.test.js`
- Modify: `app.js`
- Modify: `index.html`

**Interfaces:**

- Consumes: local identity/role, participant list, protocol envelopes.
- Produces: `MatchController.offerChallenge(settings)`, `acceptChallenge(matchId, participantId)`, `declineChallenge(...)`, `cancelChallenge(...)`, `startMatch()`, `pauseMatch()`, `resumeMatch()`, and `getState()`.

- [ ] **Step 1: Write failing tests for states `LOBBY`, `CHALLENGE_SENT`, `CHALLENGE_RECEIVED`, `START_PENDING`, `STARTED`, `PAUSED`, and `FINISHED`; test broadcast challenge followed by two accepts locks exactly one opponent.**
- [ ] **Step 2: Run `npm test -- test/match-controller.test.js` and verify fail.**
- [ ] **Step 3: Implement the state machine and challenge locking in `lib/match-controller.js`; OWNER remains authority and only app-participant roles OWNER/GUEST are eligible.**
- [ ] **Step 4: Wire challenge send/accept/cancel/start controls in `app.js`; do not start any match or enable move input in `LOBBY`, `CHALLENGE_*`, or `START_PENDING`.**
- [ ] **Step 5: Add lobby/status copy and disabled pre-start controls in `index.html`.**
- [ ] **Step 6: Run focused unit tests and `npm test`; commit with `feat: add mutual-match confirmation lifecycle`.**

### Task 4: Make Board Rendering a Canonical FEN Projection

**Files:**

- Create: `test/board-projection.test.js`
- Modify: `lib/board-ui.js`
- Modify: `lib/network.js`
- Modify: `app.js`

**Interfaces:**

- Consumes: canonical FEN and move metadata.
- Produces: `BoardUI.projectPosition(fen, lastMove)` and `NetworkManager.handleOpponentMove(data)`.
- `projectPosition(fen, lastMove)` must call cm-chessboard position update, then clear/reapply last-move markers.

- [ ] **Step 1: Add a focused test seam for `projectPosition(fen,lastMove)` that verifies FEN is passed to board update and stale highlights are cleared before reapplied.**
- [ ] **Step 2: Add an opponent-MOVE unit/integration test asserting receiving board position update uses the payload canonical FEN and e2→e4 yields e4 pawn/e2 empty.**
- [ ] **Step 3: Run targeted tests and verify they fail before implementation.**
- [ ] **Step 4: Implement `BoardUI.projectPosition(...)` and call it after every successful opponent move and snapshot reconciliation.**
- [ ] **Step 5: Update `handleOpponentMove` to reject invalid/duplicate state and render only after canonical chess.js state succeeds.**
- [ ] **Step 6: Run targeted tests and `npm test`; commit with `fix: project canonical position for opponent moves`.**

### Task 5: Add Owner Move Authority and State Snapshots

**Files:**

- Modify: `lib/network.js`
- Modify: `lib/game-state.js`
- Modify: `app.js`
- Create: `test/match-sync.test.js`

**Interfaces:**

- Consumes: match participant/turn/sequence state.
- Produces: owner `STATE_SNAPSHOT`, guest `SYNC_REQUEST`, and ack/sequence reconciliation.

- [ ] **Step 1: Write failing tests for owner accepts legal move, guest sync request receives full snapshot, late join position/turn/history matches, and stale snapshot cannot regress sequence.**
- [ ] **Step 2: Run `npm test -- test/match-sync.test.js` and verify fail.**
- [ ] **Step 3: Implement owner snapshot payload containing canonical FEN/PGN/history, turn, clocks, increment, variant, match state, and sequence.**
- [ ] **Step 4: Implement guest `SYNC_REQUEST` handling and full snapshot projection; a sequence gap causes sync instead of local continuation.**
- [ ] **Step 5: Run targeted tests and `npm test`; commit with `feat: add authoritative match snapshots`.**

### Task 6: Make Clocks Owner-Authoritative

**Files:**

- Create: `lib/clock-authority.js`
- Create: `test/clock-authority.test.js`
- Modify: `lib/clock.js`
- Modify: `lib/network.js`
- Modify: `app.js`

**Interfaces:**

- Consumes: owner clock ticks, match turn, and timestamped `CLOCK_SNAPSHOT`.
- Produces: `ClockAuthority.createSnapshot(matchId,seq,white,black,turn,timestamp)`, owner result broadcast, guest reconciliation.

- [ ] **Step 1: Use Task 1 trace to pin snapshot cadence and authority-responsiveness threshold; if unavailable, make the plan wait rather than guess.**
- [ ] **Step 2: Write failing tests for guest clock drift, owner timeout as sole normal-timeout publisher, owner disconnect pause, and owner reconnect resume.**
- [ ] **Step 3: Implement owner-only timeout adjudication and timestamped snapshot reconciliation; guests never publish normal active-match timeout.**
- [ ] **Step 4: Remove/minimize guest local timeout end-state so authority loss/UI pause cannot become false winner.**
- [ ] **Step 5: Run `npm test -- test/clock-authority.test.js test/network-clock.test.js` and `npm test`; commit with `fix: make match clocks owner-authoritative`.**

### Task 7: Reconcile Owner Disconnect and Reconnect Persistence

**Files:**

- Modify: `app.js`
- Modify: `lib/persistence.js`
- Create: `test/authority-reconnect.test.js`

**Interfaces:**

- Consumes: recoverable canonical match snapshot and participant role events.
- Produces: owner pause on authority loss, owner recover/resume, and abandonment if snapshot invalid/unrecoverable.

- [ ] **Step 1: Write failing tests for owner snapshot persistence, invalid snapshot, owner reconnect resume, and no guest promotion.**
- [ ] **Step 2: Implement snapshot save/recovery for active match state without using participant IDs as permanent identity.**
- [ ] **Step 3: On authority loss pause match and clocks; on valid owner reconnect automatically resume, or keep paused/abandoned if unrecoverable.**
- [ ] **Step 4: Run targeted tests and `npm test`; commit with `feat: add owner reconnect recovery`.**

### Task 8: Add Free4Talk Profile Iframe Identity

**Files:**

- Create: `lib/player-identity.js`
- Create: `test/player-identity.test.js`
- Modify: `app.js`
- Modify: `index.html`

**Interfaces:**

- Produces: `createProfileIframe(participantId, type, styleOptions)` using `https://www.free4talk.com/external-app-client.html`.
- Type allows `name` or `avatar`; arbitrary CSS properties are rejected.

- [ ] **Step 1: Write failing tests for name/avatar URL construction, participant-ID escaping, allowed style parameters, and rejection of arbitrary style properties.**
- [ ] **Step 2: Implement `lib/player-identity.js` and replace truncated-ID-only player presentation with official profile iframes.**
- [ ] **Step 3: Verify no raw name/account field is read or persisted.**
- [ ] **Step 4: Run targeted tests and `npm test`; commit with `feat: render Free4Talk participant profiles`.**

### Task 9: Harden Participant and postMessage Boundaries

**Files:**

- Modify: `assets/free4talk-client.js`
- Create: `test/free4talk-participant.test.js`

**Interfaces:**

- Consumes: `window.parent`, configured parent origin, `from`, and `PARTICIPANT_LIST`.
- Produces: reject controls or application messages from wrong source/origin/nonparticipant sender.

- [ ] **Step 1: Write failing tests for wrong source, wrong origin, unknown sender, sender inside payload mismatch, and participant leave.**
- [ ] **Step 2: Implement boundary checks and ensure participant list is re-read on updates.**
- [ ] **Step 3: Run targeted tests and `npm test`; commit with `fix: harden Free4Talk message boundaries`.**

### Task 10: Multiplayer End-to-End Acceptance

**Files:**

- Modify: `e2e/multiplayer.html`
- Modify: `e2e/multiplayer.spec.js`
- Modify: `e2e/harness.html`

- [ ] **Step 1: Add E2E scenarios for broadcast challenge, exactly-one accept, decline/cancel, pre-start move blocking, owner and guest board parity after e2→e4, sync join, stale/duplicate move, clock authority, and owner reconnect.**
- [ ] **Step 2: Run `npm run test:e2e` and verify failures before fixes; correct test bridge rather than mutating app to pass.**
- [ ] **Step 3: Implement/adjust only surfaces required by the acceptance failures.**
- [ ] **Step 4: Run `npm run test:e2e` and `npm test`; expected both suites pass.**
- [ ] **Step 5: Commit with `test: cover realtime match lifecycle`.**

## Execution handoff

After saving and self-reviewing, implementation is not to start until the plan is reviewed and an execution approach is selected.

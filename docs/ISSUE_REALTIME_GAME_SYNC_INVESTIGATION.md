# Issue: Realtime Multiplayer Chess Synchronization and Start Lifecycle

Status: investigation complete; implementation not started

## Executive Summary

The reported receiving-player symptom is reproduced in the local browser:
after a synthetic `MOVE` for `e2` to `e4`, the receiving guest's internal move
path runs, but the cm-chessboard DOM still has a pawn on e2 and no pawn on e4.
This makes a destination highlight possible while the rendered position remains
stale. The direct static and runtime evidence confirms that
`handleOpponentMove()` does not call `boardUI.setPosition(...)` for opponent
moves.

The false or premature time-loss result is not sufficiently proven by the
available evidence to assign a single confirmed root cause. The screenshot and
current clock architecture make independent client clocks and authority
handling important suspects, and the game currently allows each guest to run
and declare timeout locally. A red, long-duration clock reproduction with
captured owner/guest clock state is still needed before changing clock
implementation.

Two additional scope gaps are confirmed:

- The app does not implement mutual player confirmation before starting.
  The owner automatically calls `newGame()` from the Free4Talk `READY`
  callback, and the board is not gated by both-player acceptance.
- The app uses participant IDs for identity and can display Free4Talk-managed
  names/avatars only through the official profile iframe. It does not read a
  raw name from the documented protocol data and must not attempt to scrape or
  infer account data.
- `ME` and `PARTICIPANT_LIST` only provide room-session participant IDs and
  roles. `PARTICIPANT_LIST` includes participants who opened the app and sent
  `READY`; it is not the complete voice-room participant list.

## Reported Screenshot

The attached screenshot shows:

- A two-player view with White on the left and Black on the right.
- White's move e2 to e4 reflected visually on the White view.
- The Black view highlighting e4 while the pawn is still not displayed at e4.
- A "Time loss! Black wins on time!" result shown on the Black view shortly
  after the move.

The screenshot alone cannot establish the timeout's exact cause or elapsed
time. It is consistent with independent-clock drift or authority handling,
but that hypothesis requires a trace.

## Scope and Method

Investigation-only. No implementation changes were made.

Evidence sources:

- Repository source under `app.js`, `lib/`, `assets/free4talk-client.js`, and
  `e2e/`.
- Repository integration documentation under `docs/`.
- Unit tests: `npm test`.
- A temporary headless browser harness that sent a synthetic
  `MESSAGE/MOVE` to a guest iframe and inspected cm-chessboard DOM pieces.

## Confirmed Findings

### 1. Receiving board is not rendered from opponent move state

`handleOpponentMove(data)` in `lib/network.js`:

1. Applies `data.from`/`data.to` to the local chess.js game.
2. Clears highlights.
3. Highlights `move.from` and `move.to`.
4. Updates clocks and UI callbacks.
5. Does not call `boardUI.setPosition(...)`.

The local move-input path updates the board through cm-chessboard's move-input
mechanism. The opponent path is not the same path and lacks an explicit board
position update.

Runtime reproduction:

- Before synthetic move: e2 `[data-piece]` count = 1, e4 = 0.
- After synthetic move: e2 `[data-piece]` count = 1, e4 = 0.
- The board DOM changed to include move/highlight-related markup, but pieces
  did not move.

This directly matches the screenshot symptom: a destination can be highlighted
while the actual pawn remains on e2.

### 2. No mutual-confirmation game-start lifecycle

`app.js`'s Free4Talk `READY` handler starts the game on the owner side:

- Owner: automatically calls `newGame()`.
- Guest: receives `NEW_GAME` and applies the setup.

There is no:

- challenge/offer state,
- guest accept state,
- mutual-confirmation state,
- lobby or ready gate,
- or board move-input gate tied to both confirmations.

The Free4Talk `READY` event is an app initialization event, not a player
agreement to start chess.

### 3. Identity is ID-based at the app integration boundary

The documented integration supplies participant IDs and roles, not raw
account/profile data to the app. The repository's integration guide states
that names/avatars are displayed through
`external-app-client.html?type=name&id=<participant-id>` (and avatar
equivalent). [Free4Talk profile iframes](./Integration-Protocol.md)

The app has no name display based on the profile iframe. It also currently
shows a truncated participant ID where identity is surfaced.

### 4. Unit baseline passes, but realtime board coverage is insufficient

`npm test` passes 32 unit tests. The suite does not contain a focused
two-client board-rendering regression that would catch an opponent move
without a board position update.

## Clock and Time-Loss Findings

### Confirmed architecture risk

The owner is described as clock authority, but both players construct and run
local `Clock` instances:

- Owner ticks locally and broadcasts `CLOCK_STATE`.
- Guest also starts/resumes a local clock from game-state and clock-state
  handlers.
- A guest timeout is handled locally in `onTimeLoss()` and can set guest
  game-over UI even though only owner timeout results are broadcast.
- `NetworkManager.checkGameOver()` also checks `gameState.checkTimeLoss()`
  locally after moves.

This permits independent clocks and multiple timeout sources instead of one
single authoritative timeout decision.

### Suspected screenshot behavior

The "Black wins on time" text may be caused by one of these, or a combination:

- Guest and owner clock state diverging, causing guest to evaluate timeout
  differently.
- Local guest timeout firing and setting a false result.
- Clock/game-turn mismatch while inbound state or moves are being applied.
- A stale or incorrect clock payload/new-game payload.
- Time being exhausted in the observed session rather than immediately after
  the first move; the screenshot timestamp alone cannot establish elapsed
  duration.

No single clock hypothesis is confirmed yet.

### Required clock evidence

For a definitive conclusion, capture a red long-duration or accelerated-clock
trace containing:

- Owner/guest FEN and turn after every move.
- Owner/guest `Clock.getTime()` each tick.
- `CLOCK_STATE` payload and receive timestamp.
- `NEW_GAME`/`GAME_STATE` payload and receive timestamp.
- Each timeout callback and caller.
- Tab visibility/display mode transitions.
- Whether the timeout originated in owner `Clock`, guest `Clock`, or
  `gameState.checkTimeLoss()`.

Until that trace exists, the production fix should not assume that one
specific timeout branch is the sole root cause.

## Move Data Flow

### Initiating player

1. Board move input calls `handleMoveInput()`.
2. `gameState.makeMove()` validates/applies move to chess.js.
3. Local increment is awarded.
4. Sequence is incremented.
5. cm-chessboard move input updates the board locally.
6. `networkManager.sendMove(move)` broadcasts TCP move and clocks.
7. Local game-over/time-loss checks run.

### Receiving player

1. Free4Talk delivers `MESSAGE` to `networkManager.handleMessage()`.
2. Stale sequence is checked.
3. `gameState.applyOpponentMove(data)` validates/applies move to chess.js.
4. cm-chessboard is highlighted, but `setPosition()` is not called.
5. Clock is aligned or incremented.
6. UI callbacks run.
7. Local game-over/time-loss checks run.

The failing component boundary is receiving game-state application to visual
board rendering.

## Root-Cause Assessment

### Confirmed

- Opponent moves are not explicitly rendered on the receiving board.
- Start is owner-auto-started rather than mutually confirmed.
- The app is not using official profile iframe names for player identity.
- Timeout authority is not single-source/cleanly isolated.

### High-confidence board cause

The missing `boardUI.setPosition(...)` in `handleOpponentMove()` explains the
partially received board: local chess.js and marker state can update while
cm-chessboard remains stale.

### Unresolved timeout cause

Independent clocks and local timeout authority are credible risks, but there
is not enough captured evidence to claim the exact condition that produced
the screenshot. It should remain a prioritized clock investigation rather
than a speculative one-line fix.

## Production-Grade Solution Recommendations

These are recommendations for the subsequent specification/brainstorm phase,
not implementation instructions.

### 1. State authority and protocol

Use a single authoritative game-state model for a started match:

- Prefer a server/host-authoritative accepted game state with monotonically
  increasing match and move sequence numbers.
- Every move should carry match ID, sequence, player identity, move, resulting
  FEN/position, turn, and clocks.
- Receiving clients should validate sequence and/or FEN and reject stale,
  duplicate, or illegal events deterministically.
- Define whether the owner or another chosen host is the game authority;
  document failover/reconciliation behavior.

Given Free4Talk postMessage constraints, a production client should assume
messages can arrive reordered or duplicated and should not rely on TCP labels
alone for correctness.

### 2. Board rendering as a projection

Treat cm-chessboard as a visual projection of canonical game state:

- Apply/validate the move in canonical chess.js state.
- Set the board to canonical FEN/position after every opponent move.
- Apply animation/highlights only after successful canonical projection.
- Reconcile board position after sync and reconnect.
- Add a board/FEN invariant check in tests.

### 3. Start lifecycle

Implement a lobby/confirmation lifecycle:

1. Room entry and participant identity resolution.
2. One participant challenges/selects settings.
3. Opponent receives challenge.
4. Both participants enter explicit Ready/Accept states.
5. Authority creates/announces immutable match configuration.
6. Both clients enter `STARTED` only after acknowledgement.
7. Board move input is disabled until `STARTED`.

Move/clock messages from a pre-start or mismatched match should be ignored.

### 4. Clock authority

Choose one timeout authority and make it explicit:

- Preferred: owner/host sends a timestamped authoritative clock snapshot;
  guests display and reconcile rather than independently deciding normal
  timeout.
- If a Free4Talk relay/server is available, move the authoritative countdown
  and timeout adjudication there.
- Send monotonic timestamps and latency-compensated estimates; avoid trusting
  only decremented integer payloads.
- Only the authority may broadcast final timeout results.
- Every client should remain able to terminate or reconcile if authority
  disappears.

### 5. Identity and names

- Use Free4Talk participant ID only for room-session identity.
- Resolve display names only through the official profile iframe mechanism.
- Store no persistent identity assumptions based on room-scoped IDs.
- Display names only through the supported profile iframe; do not try to scrape
  account pages or add separate login.
- Include participant ID and display name (if available) in match/player
  presentation, but use ID for protocol correlation.

### 6. Security and trust boundaries

- Validate `event.source` and `event.origin` for every postMessage boundary.
- Validate sender identity against participant IDs.
- Validate payload shape and allowed values.
- Apply idempotency and replay protection.
- Prevent unauthorized clients from declaring game over or changing settings.
- Do not trust a client-only name or identity field.

## Spec and Test Requirements for Later Work

The following should be acceptance criteria in a future spec:

1. Two players start only after both confirm.
2. Before confirmation, board move input is disabled.
3. After e2→e4, both canonical game states and both rendered boards show the
   pawn on e4 and no pawn on e2.
4. Board/FEN/turn remain identical after reconnect and sync.
5. Duplicate, stale, and out-of-order moves are rejected and logged.
6. Only the designated clock authority adjudicates timeout.
7. A guest cannot independently end an active match due to clock drift.
8. Name and avatar presentation use the official Free4Talk mechanism.
9. Participant role changes and disconnect/reconnect do not create a second
   match or mutate the wrong color.
10. All outcomes (checkmate, draw, resign, timeout) have one authoritative
    result and are rendered consistently.

## Open Questions

1. Can Free4Talk delivery guarantee ordered TCP for application messages in
   this external-app context, or must sequence reconciliation be fully
   client-side?
2. Is the owner always the intended match authority, and if owner disconnects,
   should the game pause or authority migrate?
3. What exact clock time-control and screenshot elapsed-time data were used?
4. What name fields, if any, are present in `ME` or participant list beyond
   the documented ID/role boundary?
5. Is automatic start expected to remain for 2-player rooms, or should every
   match require mutual acceptance as requested?
6. Is the postMessage integration itself capable of authoritative server-side
   clock adjudication, or must timeout remain host-authoritative?

## Next Step

Before implementation approval, review this document and capture the clock
trace described above. Then proceed to:

1. Brainstorm/specification,
2. final technical spec,
3. implementation plan,
4. test-first implementation only after explicit approval.

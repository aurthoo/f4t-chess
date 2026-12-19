# Realtime Multiplayer Chess Design

Date: 2026-12-19

Status: proposed; awaiting human approval

## Intent and why

Build a reliable, fully playable two-player chess experience inside
Free4Talk rooms. The investigation identified a receiving-board rendering
failure, an owner-auto-start lifecycle, and an unclear/duplicated timeout
authority. The design should make the position, match lifecycle, and clock
authoritative enough that two clients cannot independently produce materially
different active games.

Success means:

- both confirmed players see the same canonical position after every move;
- moves are legal and rendered consistently;
- neither player can move before both confirm;
- one designated authority owns active match state and timeout adjudication;
- reconnect/sync cannot silently regress or fork the match;
- room participant IDs and official Free4Talk profile rendering are used as
  intended.

## Goals

- Mutual confirmation before a match starts.
- Owner/host-authoritative match state using the existing Free4Talk
  postMessage integration.
- Canonical chess.js/FEN state projected consistently to cm-chessboard.
- Ordered, duplicate-resistant, sender-validated move and state messages.
- A single timeout authority and consistent timeout result.
- Explicit reconciliation for late join, reconnect, and sync.
- Official Free4Talk name/avatar/profile iframe usage.
- Regression coverage for board projection and multiplayer lifecycle.

## Non-goals

- Persistent account authentication or permanent identity storage.
- Scraping or inferring personal Free4Talk account data.
- A dedicated backend in this phase.
- Cross-room matchmaking or rated matchmaking.
- Automatic owner migration in this phase.
- Replacing chess.js or cm-chessboard without evidence of a need.

## Anti-goals

- Each client independently declaring game over or timeout.
- Starting or continuing from an unconfirmed/new-match setup.
- Using a board highlight as evidence that canonical state changed.
- Trusting participant names supplied in application protocol payloads.
- Treating Free4Talk app `READY` as player readiness to play.

## Constraints

- External app is iframe-hosted and communicates through Free4Talk
  `window.postMessage`.
- `ME` contains only `{ id, role }`; `PARTICIPANT_LIST` contains
  `{ id, role }` entries for participants who opened the app and sent
  `READY`. It is not the complete voice-room participant list.
- Names and avatars must be presented through Free4Talk's profile iframe;
  they are not provided as raw app-identity fields.
- The OWNER opens/creates the app session and manages shared application
  state. Free4Talk provides no automatic ownership transfer.
- No dedicated backend is currently available or planned.
- Participant IDs are room-scoped, temporary, and must not be used as
  permanent identities.
- The app should use Free4Talk's supported profile iframe mechanism for
  display names and avatars.
- Free4Talk TCP provides reliable and ordered delivery while connected.
  Clients must still handle reconnection, sequence gaps, duplication, and
  reconciliation defensively; UDP must not carry authoritative state.
- Browser clocks and postMessage delivery have latency and scheduling drift;
  no wall-clock-perfect real-time guarantee is possible in this architecture.
- The app should not add a separate login or collect personal information.
  A random application/device ID may be used only for non-identity app
  preferences/storage, not as Free4Talk identity or cross-room tracking.

## Approaches considered

### A. Owner-authoritative postMessage — selected

The room owner/host is the match authority. It validates and applies moves,
publishes canonical snapshots, owns timeout adjudication, and sends results.
Guests validate acknowledgements and reconcile their board/state to snapshots.

Tradeoffs:

- Fits the existing integration and no-backend constraint.
- Stronger than independent peer clocks/state.
- Owner disconnect pauses and requires a failover policy.
- Owner can become the security trust boundary, but there is no server to
  authenticate it cryptographically.

### B. Dedicated backend/WebSocket relay

A neutral service would hold match state, validate moves, sequence messages,
and adjudicate clocks/results.

Tradeoffs:

- Strongest production guarantees and clean authority/failover design.
- Requires infrastructure not confirmed available in this phase.
- Adds deployment and integration work beyond the existing External App
  protocol.

### C. Replicated peer clients

All peers independently apply moves and resolve clocks/results via agreement.

Tradeoffs:

- No server or host trust dependency.
- More complex conflict handling.
- Worse fit for authoritative timeout/results and postMessage delivery.

The selected approach is A because it is the only listed approach compatible
with the stated no-backend constraint and existing architecture. B should be
revisited if Free4Talk/room infrastructure or a dedicated service becomes
available.

## Selected architecture

### Authority

- The Free4Talk `OWNER` role is the initial match authority.
- The protocol and UX should treat this role as the authority defined by
  Free4Talk's shared-state responsibility, not an application-provided name
  or account identity.
- Authority is stable for the lifetime of a match.
- Only the authority may:
  - accept and apply active moves;
  - publish authoritative snapshots;
  - adjudicate timeout;
  - publish final game results;
  - advance active match state.
- Clients may validate and display, but cannot declare an active match over
  solely from local state.
- If the authority disconnects or is unavailable, the match pauses rather
  than a guest being promoted automatically in this phase.
- Free4Talk's `PARTICIPANT_LIST` is session-app membership: a participant
  closing the app is removed. Closing and reopening the OWNER app in the same
  room preserves IDs, but this design does not assume or implement ownership
  transfer.
- A reconnecting authority resumes automatically from a recoverable canonical
  match snapshot. The authoritative snapshot must be recoverable after iframe
  or app-process reload, for example via app/session persistence; exact
  storage/recovery implementation is left to the builder.
- If the authority cannot recover a valid snapshot, the match remains paused
  or abandoned and must not be reconstructed by guesswork or guest promotion.

### Challenge scope

- A challenge is broadcast to current app participants.
- Exactly one eligible player may accept and the match participants are locked
  against concurrent acceptance.
- Additional accepts are ignored or reported as already accepted.
- The current Free4Talk OWNER remains match authority after a challenge is
  accepted. If the challenger is the owner, normal OWNER=White assignment
  applies; if the challenger is a guest and the owner accepts, the owner
  remains White and the accepting guest is Black unless the match
  configuration explicitly assigns/challenges colors.
- Spectators do not appear as eligible challengers/acceptors.

### Match identity

Every protocol envelope intended for a match has:

- `matchId`;
- `matchVersion` or protocol version;
- monotonically increasing `seq`;
- sender participant ID;
- message kind;
- payload.

The challenge/match invitation creates the match ID. Stale or mismatched
match envelopes are ignored and optionally reported.

### Canonical state

The owner maintains canonical chess.js state and canonical FEN/PGN.
The board is a projection:

1. validate or apply move in canonical state;
2. derive canonical FEN and next turn;
3. publish move/snapshot;
4. receiving clients validate/acknowledge;
5. receiving clients set cm-chessboard position from canonical FEN;
6. apply last-move/highlight/animation as UI metadata only.

No opponent move path should rely on cm-chessboard move-input internals to
change pieces. Every receiving board reconciliation uses canonical FEN.

### Player identity

- Participant ID is used for protocol sender/target correlation.
- Role is used for match-side assignment: OWNER = White and GUEST = Black for
  the initial two-player model, with spectator handling unchanged.
- Display name/avatar is resolved with
  `external-app-client.html?type=name&id=<participant-id>` or avatar
  equivalent.
- A raw name field is not assumed in `ME` or participant-list payloads.
- Protocol payloads must not treat a display name as identity or authorization.

## Mutual-confirmation lifecycle

States:

- `LOBBY`
- `CHALLENGE_SENT`
- `CHALLENGE_RECEIVED`
- `START_PENDING`
- `STARTED`
- `PAUSED`
- `FINISHED`

Flow:

1. A player broadcasts a challenge containing match configuration and match ID
   to current app participants.
2. Exactly one eligible opponent accepts; the OWNER locks the match participants
   and reports/ignores subsequent accepts.
3. The selected opponent reviews settings and sends explicit accept or decline.
4. Both clients enter `START_PENDING` and show waiting/accepted state.
5. Owner publishes `MATCH_START` only after both confirmations are recorded.
6. Both clients acknowledge `MATCH_START`.
7. Owner may publish `STARTED`/initial snapshot after required acknowledgements.
8. Move input is enabled only while each client is in `STARTED` and it is that
   player's turn.

Free4Talk `READY` means app integration initialization only. It must not
start chess or imply player readiness.

The owner UI should not require two independent "ready" labels to disappear
silently. Both sides should show challenge, accepted/waiting, and started
states.

## Message and validation rules

Minimum application messages:

- `MATCH_CHALLENGE`
- `MATCH_ACCEPT`
- `MATCH_DECLINE`
- `MATCH_CANCEL`
- `MATCH_START`
- `MATCH_START_ACK`
- `MOVE`
- `STATE_SNAPSHOT`
- `CLOCK_SNAPSHOT`
- `SYNC_REQUEST`
- `GAME_RESULT`
- `MATCH_PAUSE`
- `MATCH_RESUME`

Envelope rules:

- validate envelope object and allowed fields;
- validate `event.source === window.parent` and expected Free4Talk origin;
- validate sender participant ID against the current participant list;
- challenge/start payloads include expected participants and match settings;
- MOVE includes move from/to/promotion plus resulting canonical FEN/turn;
- ignore replayed or stale sequence numbers;
- track applied/acknowledged sequences separately;
- a receiving player can request snapshot reconciliation for an unknown,
  invalid, or sequence-gap state.

Moves are accepted only when sender is the side to move and sender ID matches
the assigned player. The owner applies and broadcasts canonical state. Guests
that receive a MOVE should validate it against local state or snapshot and
request sync if it cannot be reconciled.

## Clock design

- The owner is the only active timeout authority.
- Clock state is timestamped and includes match ID and sequence.
- Owner runs the match clock and publishes snapshot updates at a bounded cadence
  and on move/state changes.
- Guests display reconciled clock estimates and never independently declare
  normal timeout while connected to a responsive owner.
- Guests may show a local "authority not responsive" warning but must not publish
  a final timeout result.
- Timeout result is owner-created `GAME_RESULT` with reason `time loss`, winner,
  and match/sequence identity.
- Display mode/minimized/tab-hidden behavior must pause or reconcile by policy;
  hidden tabs must not create false timeout solely due to throttled JS timers.
- Owner disconnect pauses; clock is not allowed to keep decreasing without
  an active authority/UI policy.

The exact transport clock protocol and latency compensation remain
implementation details to verify from Free4Talk delivery behavior. The final
implementation should prefer monotonic timestamps for elapsed UI intervals
and owner snapshots for authoritative remaining times.

Before implementation, the plan should include an instrumentation/reproduction
phase that captures owner/guest clock snapshots and timestamps, payload
delivery timestamps, turn changes, move events, display-mode changes, and
authority loss/reconnect. The exact clock cadence and responsiveness
threshold should be calibrated from that trace rather than guessed.

## Synchronization and reconnect

- Guest join requests `SYNC_REQUEST`.
- Owner responds with `STATE_SNAPSHOT` containing canonical FEN/PGN/history,
  turn, match state, clocks, increment, and sequence.
- Clients replace or reconcile local state only from a valid snapshot.
- Snapshot application is a full projection, not just FEN if history/repetition
  state matters.
- A client receiving an unknown/invalid sequence requests sync instead of
  continuing locally.
- Authority reconnect uses match snapshot and resumes only according to the
  pause/resume policy.
- Spectators follow snapshots and authoritative clocks but never send moves.

## UI behavior

- Lobby/pre-start board move input disabled.
- Clear challenge/confirmation statuses on both sides.
- Disabled controls and clear waiting text while owner or guest confirmation
  is incomplete.
- Position and last move reconcile after every snapshot/move.
- Active game status, clocks, and final result use authoritative state.
- Official profile iframe name/avatar presentation in player panels.
- On authority loss, show "Match paused: host disconnected" rather than a
  timeout or winner.

## Security and trust boundaries

- Free4Talk postMessage origin/source validation remains mandatory.
- Application payload sender IDs must match Free4Talk participant identity.
- Participant IDs are room-scoped and should not be persisted as accounts.
- Display names are presentation only.
- Payload shape/ranges/types are validated.
- Match configuration and active participant set are immutable after start.
- Replay/stale/sequence mismatch handling is deterministic.
- No client-only message can change settings or final result except when sender
  is the designated authority.

This is not cryptographic authority. Production hardening beyond an External
App-only owner model would require a dedicated backend or stronger transport.

## Testing and acceptance

1. Two clients show lobby and cannot move until both confirm.
2. Decline/cancel returns both clients to lobby safely.
3. White e2→e4 is reflected canonically and visually on both boards:
   e4 has the pawn and e2 is empty.
4. Board orientation for White/Black is correct and FEN projection is
   identical.
5. Stale, duplicate, out-of-order, wrong-match, wrong-sender, and illegal
   moves are handled without state corruption.
6. Guest late join receives a snapshot and reaches identical position/turn.
7. Reconnect does not fork or regress active state.
8. Owner-only timeout is authoritative; guest cannot independently publish
   normal timeout.
9. Owner disconnect pauses and produces no false time-loss winner.
10. Final checkmate/draw/resign/time-loss is consistent on both clients.
11. Spectator mode remains read-only and follows snapshots/clocks.
12. Name/avatar UI uses official profile iframe and no private/raw-name
    assumptions.
13. Existing unit/E2E suites remain passing.

The current investigation's exact timeout screenshot cause should be
confirmed with a timestamped owner/guest clock trace before clock
implementation details are finalized.

## Open items for builder/spec review

- Owner disconnect UX: the selected policy is to pause and automatically resume
  after OWNER reconnect if a valid snapshot can be recovered; invalid/unrecoverable
  state remains paused/abandoned.
- Challenge scope: broadcast, exactly one eligible acceptance, and participant
  locking are selected.
- Authority model assumes OWNER role remains stable for match lifetime.
- Free4Talk exact participant payload fields for names should remain an
  integration assumption; official profile iframe is the supported display path.
- Clock cadence, snapshot timestamp fields, and authority-responsiveness
  timeout should be calibrated from measured postMessage/room behavior.

## Builder-decided items

Unless review or conversation changes them, the builder may choose:

- concrete internal message field names and validation helpers;
- transport envelope serialization and module boundaries;
- UI layout for lobby/challenge states;
- exact snapshot cadence within the bounded cadence requirement;
- test harness implementation.

## Document status

This is a design proposal, not an implementation authorization.

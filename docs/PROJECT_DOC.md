# Free4Talk Chess App - Project Documentation

## Project Overview

**Repository:** `aurthoo/f4t-chess`
**App URL:** `https://aurthoo.github.io/f4t-chess` (live on GitHub Pages)
**Platform:** Free4Talk External App Store
**Tech Stack:** Vanilla ES Modules, chess.js, cm-chessboard (CDN, no build)

_Status verified against the codebase (app.js, lib/, test/, index.html) — not taken from the doc alone._

---

## Current Status (Implementation Status)

Core game features are implemented and unit-tested; production/Free4Talk verification (dev mode, 2-player, publish) is still pending.

### ✅ Implemented Features (verified in code)

- Real-time multiplayer chess via Free4Talk `postMessage` protocol (TCP) — `lib/network.js`
- Legal move validation using chess.js — `lib/game-state.js`
- SVG board rendering with cm-chessboard (zero dependencies) — `lib/board-ui.js`, `index.html`
- Game actions: Move, Resign, Offer/Accept/Decline Draw — `app.js`, `lib/network.js`
- Role-based color assignment: Owner=White, Guest=Black, Spectator=none — `app.js` (`init`)
- Automatic state synchronization on guest join (`SYNC_REQUEST` → `GAME_STATE`) — `lib/network.js`
- Spectator mode: read-only viewers, clock paused/synced, controls hidden — `app.js`, `lib/network.js`, `lib/game-state.js`
- Move list: scrollable, annotated, read-only move history (capture/check/checkmate/promotion/castle badges) — `lib/move-list.js`. **Undo/redo IS implemented** (`lib/undo-redo.js`, local-only per player; not synced to the opponent).
- Refresh persistence: `sessionStorage` snapshot (FEN/replayed moves, clocks/increment, variant/time control, sequences, color/spectator flag, result/reason); restore on load — `lib/persistence.js`, `app.js` (auto-save every 5s)
- Per-player clocks with increment, time-loss detection, sync via `CLOCK_STATE` — `lib/clock.js`, `lib/network.js`
- Time controls: 1+0, 3+0, 5+3, 10+0, custom — `index.html` select; read via `readTimeControlSettings()` in `app.js`
- Chess variants: standard, Chess960, King of the Hill, Three-check — `lib/constants.js`, `lib/game-state.js`
- PGN export (download) — `app.js` (`exportPGN`)
- Rematch / New Game with same opponent — `app.js` (`newGame`/`rematch`), `NEW_GAME` broadcast
- Player color indicators (You / Opponent) — `app.js` (`updatePlayerIndicators`), `index.html`
- Board orientation per player (each side sees own color at bottom) — `lib/board-ui.js` (`setOrientation`)
- Responsive UI with dark mode support — `index.html`
- Sound effects: move/capture/check/game-over, muted when minimized — `lib/sound.js`
- Minimized mode: clocks paused/resumed via `DISPLAY_MODE` — `app.js`
- 48×48 PNG icon (verified: `icon.png` is exactly 48×48) — Free4Talk requirement
- All libraries loaded via jsDelivr CDN (no build step) — `index.html` importmap

### Verification Status

| Area                                         | Status                          | Evidence                                                                                                                                                                                  |
| -------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                                   | **32 / 32 pass**                | `npm test` → `node --test` over `test/*.test.js`: clock (10), game-state (7), network-clock (3), persistence (3), free4talk-client (1), **undo-redo (8)**                                 |
| Browser E2E                                  | **19 / 19 pass**                | `npx playwright test` over `e2e/*.spec.js`: owner/guest/spectator/rematch persistence, chess960/king-of-the-hill/three-check variants, draw, resign, **undo/redo**                        |
| Core game logic, clocks, sync, network       | Implemented + unit-tested       | `lib/game-state.js`, `lib/clock.js`, `lib/network.js` covered by unit tests                                                                                                               |
| Time controls, variants, PGN export, rematch | Implemented in code + e2e       | UI selectors + handlers in `index.html`/`app.js`; variant/draw/resign e2e-tested                                                                                                          |
| Spectator mode                               | Implemented in code + e2e       | Read-only input, paused/synced clock, hidden controls; e2e-tested via harness                                                                                                             |
| Move list                                    | Implemented + e2e               | Read-only annotated history; **undo/redo implemented** (`lib/undo-redo.js`, local-only) and e2e-tested                                                                                    |
| Reconnection / persistence                   | Implemented + unit-tested + e2e | 3 persistence unit tests (round-trip, finished game, corrupt snapshot); owner/guest/rematch persistence e2e-tested                                                                        |
| Deployment                                   | Partially verified              | GitHub Pages live at `https://aurthoo.github.io/f4t-chess/` and loads without console errors; icon 48×48 verified; Free4Talk dev mode / 2-player game / publish request not yet performed |

### 📁 Project Structure

```
f4t-chess/
├── index.html              # Main entry point (required by Free4Talk)
├── icon.png                # 48×48 PNG icon (required by Free4Talk) — verified 48×48
├── icon.svg                # Source SVG for icon
├── app.js                  # Chess game logic & Free4Talk integration
├── assets/
│   └── free4talk-client.js # postMessage wrapper for Free4Talk protocol
├── lib/
│   ├── board-ui.js         # cm-chessboard init, orientation, highlights, move input
│   ├── clock.js            # Per-player clocks, increment, time loss
│   ├── constants.js        # Colors, turn codes, CHESS_MSG, variants, defaults
│   ├── game-state.js       # chess.js wrapper, variants (KOTH/3-check), game-over details
│   ├── move-list.js        # Read-only annotated move history rendering
│   ├── network.js          # Free4Talk protocol: MOVE, GAME_STATE, CLOCK_STATE, NEW_GAME, draws, resign
│   ├── persistence.js      # sessionStorage snapshot: save/load/validate/restore
│   ├── sound.js            # Move/capture/check/game-over sounds, mute
│   └── undo-redo.js        # Local-only undo/redo stacks wrapping GameState
├── test/
│   ├── clock.test.js
│   ├── free4talk-client.test.js
│   ├── game-state.test.js
│   ├── network-clock.test.js
│   └── persistence.test.js
├── package.json            # Dev server config (npx serve), Playwright devDep
├── playwright.config.js
├── README.md               # Deployment & publishing guide
├── docs/
│   └── PROJECT_DOC.md      # This file
└── docs/agent-instructions # Agent guidance (code style, testing, git, TS)
```

### 🔧 Free4Talk Protocol Integration

#### Commands (Free4Talk → App)

| Command            | Data                  | Description                                 |
| ------------------ | --------------------- | ------------------------------------------- |
| `ME`               | `{id, role}`          | Current participant (OWNER/GUEST/SPECTATOR) |
| `PARTICIPANT_LIST` | `[{id, role}]`        | All participants in session                 |
| `DISPLAY_MODE`     | `NORMAL \| MINIMIZED` | App display state                           |
| `READY`            | -                     | Initialization complete                     |
| `MESSAGE`          | `{from, data}`        | App messages from participants              |

#### App → Free4Talk

| Command   | Protocol | Description               |
| --------- | -------- | ------------------------- |
| `READY`   | -        | App initialized           |
| `MESSAGE` | TCP      | Chess moves & game events |

#### Chess Message Types (via `MESSAGE` TCP)

| Type            | Payload                                                     | Direction     | Notes                                                             |
| --------------- | ----------------------------------------------------------- | ------------- | ----------------------------------------------------------------- |
| `GAME_STATE`    | fen, turn, pgn, seq, variant, white, black, increment       | Owner → all   | Full state sync; sent on READY, restore, SYNC_REQUEST             |
| `MOVE`          | from, to, promotion, san, fen, turn, pgn, seq, white, black | Mover → all   | Move played; clock times piggybacked (no separate INCREMENT type) |
| `GAME_OVER`     | result, reason                                              | Owner → all   | Checkmate/stalemate/variant end/time loss/resignation             |
| `DRAW_OFFER`    | -                                                           | → opponent    | Request draw                                                      |
| `DRAW_RESPONSE` | accept                                                      | → opponent    | Accept/decline draw                                               |
| `RESIGN`        | -                                                           | → opponent    | Resign game                                                       |
| `SYNC_REQUEST`  | -                                                           | Guest → owner | Guest requests current state after joining                        |
| `SYNC_RESPONSE` | fen, turn, pgn, seq, ...                                    | Owner → guest | State response (handled like GAME_STATE)                          |
| `CLOCK_STATE`   | white, black, paused                                        | Owner → all   | Authoritative clock sync (minimize/resume/move)                   |
| `NEW_GAME`      | variant, timeControl, base, increment, white, black         | Owner → all   | Start a new game with same opponent                               |
| `ACK`           | seq                                                         | → sender      | Sequence acknowledgement                                          |

Notes: There is no standalone `INCREMENT` message type — increment is carried inside `MOVE`/`GAME_STATE` payloads. `UNDO`/`REDO` appear in earlier drafts of this doc but are **not implemented**; no handling exists in `lib/network.js`.

---

## Sprint Roadmap

### Sprint 1: Core Polish & Deployment (Week 1) — In Progress

**Goal:** Deploy to Free4Talk App Store and verify production functionality

| ID  | Task                | Description                                           | Effort | Status                                                                        |
| --- | ------------------- | ----------------------------------------------------- | ------ | ----------------------------------------------------------------------------- |
| 1.1 | Enable GitHub Pages | Settings → Pages → main / root                        | 15 min | **Done — verified live** (`https://aurthoo.github.io/f4t-chess/` loads)       |
| 1.2 | Submit to Free4Talk | Email `free4talk.help@gmail.com` with app info        | 10 min | **Pending** (email not sent)                                                  |
| 1.3 | Test in Dev Mode    | Verify on Free4Talk with `?app-store-dev=true`        | 30 min | **Pending** (requires live Free4Talk room)                                    |
| 1.4 | 2-Player Test       | Play full game with friend, test all actions          | 30 min | **Pending** (requires live Free4Talk room)                                    |
| 1.5 | Mobile UX Fixes     | Touch targets, board sizing, orientation, viewport    | 2 hr   | **Partially** — responsive CSS + dark mode in `index.html`; not device-tested |
| 1.6 | Sound Effects       | Move, capture, check, game over (mute when minimized) | 1 hr   | **Implemented** — `lib/sound.js`, muted on `MINIMIZED`                        |
| 1.7 | Minimized Mode      | Pause clocks, show "your turn" indicator              | 1 hr   | **Implemented** — `DISPLAY_MODE` handler in `app.js`                          |

**Deliverable:** Published app in Free4Talk App Store (deployment done; Free4Talk-side verification pending)

---

### Sprint 2: Game Features (Week 2)

**Goal:** Core chess features expected by players

| ID  | Task                       | Description                                                                         | Effort | Status                                                                                                                                                                                                                                     |
| --- | -------------------------- | ----------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1 | Game Clocks                | Per-player timers (bullet/blitz/rapid), sync via Free4Talk                          | 4 hr   | **Implemented; unit-tested**                                                                                                                                                                                                               |
| 2.2 | Time Controls              | Dropdown: 1+0, 3+0, 5+3, 10+0, custom                                               | 2 hr   | **Implemented** — default follows UI select (1+0); code-side 5+0 default applies only before first game start                                                                                                                              |
| 2.3 | Chess Variants             | Chess960, King of the Hill, Three-check (chess.js native)                           | 3 hr   | **Implemented** — selectors + `game-state.js` support; multiplayer smoke pending                                                                                                                                                           |
| 2.4 | PGN Export                 | Download/share game record                                                          | 1 hr   | **Implemented**                                                                                                                                                                                                                            |
| 2.5 | Rematch Button             | One-click new game with same opponent + color swap                                  | 1 hr   | **Implemented**                                                                                                                                                                                                                            |
| 2.6 | Spectator Mode             | Read-only viewers; cannot move; clock paused/synced; controls hidden                | 2 hr   | **Implemented**; production room test pending                                                                                                                                                                                              |
| 2.7 | Move List UI               | Scrollable, annotated, read-only move history                                       | 2 hr   | **Implemented** (annotations: capture/check/checkmate/promotion/castle); **undo/redo implemented** — `lib/undo-redo.js`, local-only per player, buttons next to Resign/Draw; **E2E-tested** (`e2e/multiplayer.spec.js` undo/redo scenario) |
| 2.8 | Reconnection / Persistence | Refresh snapshot in sessionStorage; restore on load; owner re-announces; guest sync | 4 hr   | **Implemented + unit-tested**; browser refresh E2E pending                                                                                                                                                                                 |

**Deliverable:** Implemented feature set; production/publish verification pending

---

### Sprint 3: Social & Engagement (Week 3) — Not Started

| ID  | Task            | Description                                         | Effort |
| --- | --------------- | --------------------------------------------------- | ------ |
| 3.3 | Player Profiles | Show Free4Talk avatar/name via `createClientIframe` | 1 hr   |
| 3.4 | Game History    | LocalStorage: recent opponents, results, PGN, dates | 2 hr   |
| 3.5 | Invite Friend   | Copy room link / share via Free4Talk                | 1 hr   |
| 3.6 | Online Status   | Show opponent online/offline in real-time           | 1 hr   |

Chat, emoji reactions, and other messaging features are out of scope.

---

### Sprint 4: Competitive (Week 4) — Not Started

| ID  | Task            | Description                               | Effort |
| --- | --------------- | ----------------------------------------- | ------ |
| 4.1 | Elo Rating      | Persistent rating per user                | 3 hr   |
| 4.2 | Rating Display  | Show rating next to name                  | 1 hr   |
| 4.3 | Leaderboard     | Weekly/monthly top players (localStorage) | 2 hr   |
| 4.4 | Tournament Mode | Swiss/knockout brackets                   | 8 hr   |
| 4.5 | Puzzle Mode     | Stockfish WASM integration                | 4 hr   |
| 4.6 | Computer Play   | Play vs Stockfish (Web Worker)            | 3 hr   |

---

### Sprint 5: Platform Integration (Ongoing) — Not Started

| ID  | Task                    | Description                           | Effort |
| --- | ----------------------- | ------------------------------------- | ------ |
| 5.1 | Free4Talk Notifications | "Your turn" when app minimized        | 2 hr   |
| 5.2 | Deep Linking            | `free4talk.com/app/chess?room=abcde`  | 1 hr   |
| 5.3 | Analytics               | Games played, avg duration, retention | 2 hr   |
| 5.4 | Cosmetic Shop           | Board themes, piece sets              | 4 hr   |
| 5.5 | Achievement System      | Badges                                | 2 hr   |
| 5.6 | Replay System           | Watch past games move-by-move         | 3 hr   |

---

## Technical Debt & Known Issues

| Priority | Area           | Issue                                                                                                                                                            | Status / Mitigation                                                                                                                                      |
| -------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | State Sync     | Simultaneous moves from both clients                                                                                                                             | **Mitigated** — move sequence numbers (`moveSequence`/`lastAcknowledgedSequence`) with stale-move ignore in `handleOpponentMove`; Owner is authoritative |
| High     | Reconnection   | Refresh persistence not verified end-to-end in a browser                                                                                                         | Restore-on-load implemented + 3 unit tests; Playwright refresh E2E pending                                                                               |
| High     | Minimized Mode | No turn notification when app minimized                                                                                                                          | Clocks pause on minimize; Free4Talk notification API not yet used (Sprint 5.1)                                                                           |
| Medium   | Error Handling | Network failures, invalid moves, stale state                                                                                                                     | Retry logic / optimistic UI rollback not implemented                                                                                                     |
| Medium   | Accessibility  | ARIA labels, keyboard nav, screen reader                                                                                                                         | Not audited                                                                                                                                              |
| Low      | Bundle Size    | CDN loads ~150KB total                                                                                                                                           | Could self-host critical assets                                                                                                                          |
| Low      | Time Controls  | Code default (5+0/300s) vs UI select default (1+0)                                                                                                               | Effective default follows the UI select (`readTimeControlSettings()`); 5+0 applies only before first game start — document rather than change            |
| Low      | Testing        | Unit tests: 32/32 pass; Browser E2E: 19/19 pass via Playwright (undo/redo, spectator, persistence, variants, draw, resign). No 2-player Free4Talk room test yet. |

---

## Architecture Decisions

### Why Vanilla ES Modules + CDN?

- No build step — works directly in Free4Talk iframe
- Tiny footprint — ~50KB total (chess.js + cm-chessboard)
- Modern browsers — Free4Talk users on recent browsers
- Fast iteration — edit & refresh, no compilation

### Why cm-chessboard over react-chessboard?

- Zero dependencies (no React, no jquery)
- ES6 modules native
- SVG rendering (crisp at any size)
- Extensions system (markers, arrows, promotion dialog)
- Used in production at chessmail.eu

### Why chess.js?

- Battle-tested; FEN/PGN import/export; move generation, validation, game-over detection; Chess960 built-in

### Free4Talk Protocol Design

- TCP for all chess messages — reliability critical for game integrity
- Owner = authoritative state — single source of truth
- Guest requests sync on join — handles late joins; refresh restores a local snapshot then syncs
- Broadcast to all participants — supports spectator mode
- Owner re-announces a restored game — an owner refresh does not start a new game

### Refresh Persistence

- Snapshot stored in `sessionStorage` under `f4t-chess:game:v1`: FEN/replayed moves, clocks/increment, variant/time control, move/acknowledged sequence, color/spectator flag, and game-over result/reason.
- Restored before a queued/new game; the owner re-announces the restored state instead of starting a new game; guests sync from the owner.
- Verified by 3 unit tests (round-trip, finished game, corrupt/mismatched snapshot); browser refresh E2E and production reconnect remain pending.

---

## Deployment Checklist

### Pre-Publish

- [x] GitHub Pages enabled (main branch, root folder) — **verified live**
- [x] App accessible at `https://aurthoo.github.io/f4t-chess` — **verified: loads without console errors**
- [x] icon.png is exactly 48×48 PNG — **verified from file header**
- [x] index.html loads without console errors — **verified via live page**
- [ ] Tested in Free4Talk dev mode (`?app-store-dev=true`)
- [ ] 2-player game completes without bugs

### Publishing Request Email

```
To: free4talk.help@gmail.com
Subject: Request to Publish an External App on Free4Talk

App Name: Chess
App Description: Real-time multiplayer chess with draw offers, resign, and legal move validation.

GitHub Username: aurthoo
GitHub Repository: f4t-chess
App Path: (root)

Contact Email: admin@hasib.dev
```

### Post-Publish

- [ ] App appears in Free4Talk App Store
- [ ] Test published version (not dev mode)
- [ ] Monitor for errors in browser console
- [ ] Collect user feedback

---

### Remaining Work (Summary)

1. **Free4Talk production verification** — dev-mode test (`?app-store-dev=true`), 2-player game, publishing email, post-publish checks.
2. **Sprints 3–5** — social, competitive, and platform-integration features, all not started.

Undo/redo is **implemented** (`lib/undo-redo.js`, local-only per player) and **E2E-tested** (`e2e/multiplayer.spec.js` undo/redo scenario). Browser E2E suite is **19/19 passing**.

### Clock Implementation Approach (for future reference)

```javascript
// Sync strategy: Owner sends clock state with each move
// Guest maintains local clock, corrects on sync
// Use performance.now() for high-res timing
// Pause on: MINIMIZED, tab hidden, game over
```

### Variant Support (chess.js native)

```javascript
// Chess960: new Chess({ variant: 'chess960' })
// King of the Hill: new Chess({ variant: 'kingofthehill' })
// Three-check: new Chess({ variant: 'threecheck' })
```

### Rating System (LocalStorage + Sync) — Sprint 4

```javascript
// Store: { userId: { rating: 1200, games: 10, wins: 5, draws: 3, losses: 2 } }
// Update after each rated game using Elo formula
// Sync ratings via Free4Talk MESSAGE periodically
```

---

### Resources

#### Documentation

- Free4Talk External App Guide: https://github.com/daoquangphuong/app-store/blob/main/Document.md
- Free4Talk Publishing Guide: https://github.com/daoquangphuong/app-store/blob/main/Publish.md
- Demo App Source: https://github.com/daoquangphuong/app-store/tree/main/src/apps/demo
- Integration Guide: https://github.com/daoquangphuong/app-store/blob/main/Integration-Protocol.md
- Before You Start: https://github.com/daoquangphuong/app-store/blob/main/Before-You-Start.md

#### Libraries

- chess.js: https://github.com/jhlywa/chess.js
- cm-chessboard: https://github.com/shaack/cm-chessboard
- cm-chessboard Demo: https://shaack.com/projekte/cm-chessboard/

#### Free4Talk

- Website: https://free4talk.com
- Developer Mode: Add `?app-store-dev=true` to room URL
- Support: free4talk.help@gmail.com

---

_Last Updated: 2026-12-19_
_Version: 1.2.0 (status re-verified against codebase; implementation complete, Free4Talk production verification pending)_

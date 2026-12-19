# Free4Talk Chess App - Project Documentation

## Project Overview

**Repository:** `aurthoo/f4t-chess`
**App URL:** `https://aurthoo.github.io/f4t-chess` (after GitHub Pages enabled)
**Platform:** Free4Talk External App Store
**Tech Stack:** Vanilla ES Modules, chess.js, cm-chessboard (CDN, no build)

---

## Current Status (Implementation Status)

Core features are implemented; production/Free4Talk verification is still pending.

### ✅ Implemented Features

- Real-time multiplayer chess via Free4Talk `postMessage` protocol (TCP)
- Legal move validation using chess.js
- SVG board rendering with cm-chessboard (zero dependencies, ~25KB)
- Game actions: Move, Resign, Offer/Accept/Decline Draw
- Role-based color assignment: Owner=White, Guest=Black
- Automatic state synchronization on guest join
- Spectator mode: read-only viewers; clock paused/synced; controls hidden
- Move list: scrollable, annotated, read-only history with undo/redo
- Refresh persistence: sessionStorage snapshot with FEN/history, clocks, sequences, settings; restore on load
- Responsive UI with dark mode support
- 48×48 PNG icon (Free4Talk requirement)
- All libraries loaded via jsDelivr CDN (no build step)

### Verification Status

| Area | Status | Evidence |
| --- | --- | --- |
| Core game logic, clocks, sync, network | Implemented | `npm test` 22/22 (including clock/game-state/network unit tests) |
| Time controls, variants, PGN export, rematch | Implemented | App UI/code; production multiplayer smoke still pending |
| 2.6 Spectator | Implemented | Local browser harness verified read-only input, paused/synced clock, hidden controls; production room not run |
| 2.7 Move list | Implemented | Read-only/annotated history; Playwright E2E pending |
| 2.8 Reconnection/Persistence | Implemented + unit-tested | 3 persistence tests; browser refresh E2E pending (harness handshake) |
| Deployment | Partial | GitHub Pages/icon/index checks; Free4Talk dev/2-player/publish pending |

### 📁 Project Structure

```
f4t-chess/
├── index.html              # Main entry point (required by Free4Talk)
├── icon.png                # 48×48 PNG icon (required by Free4Talk)
├── icon.svg                # Source SVG for icon
├── app.js                  # Chess game logic & Free4Talk integration
├── assets/
│   └── free4talk-client.js # postMessage wrapper for Free4Talk protocol
├── lib/
│   ├── board-ui.js
│   ├── clock.js
│   ├── constants.js
│   ├── game-state.js
│   ├── move-list.js
│   ├── network.js
│   ├── persistence.js
│   └── sound.js
├── test/
│   ├── clock.test.js
│   ├── free4talk-client.test.js
│   ├── game-state.test.js
│   ├── network-clock.test.js
│   └── persistence.test.js
├── package.json            # Dev server config (npx serve)
├── README.md               # Deployment & publishing guide
└── docs/
    └── PROJECT_DOC.md      # This file
```

### 🔧 Free4Talk Protocol Integration

#### Commands (Free4Talk → App)

| Command            | Data                  | Description                       |
| ------------------ | --------------------- | --------------------------------- |
| `ME`               | `{id, role}`          | Current participant (OWNER/GUEST) |
| `PARTICIPANT_LIST` | `[{id, role}]`        | All participants in session       |
| `DISPLAY_MODE`     | `NORMAL \| MINIMIZED` | App display state                 |
| `READY`            | -                     | Initialization complete           |
| `MESSAGE`          | `{from, data}`        | App messages from participants    |

#### App → Free4Talk

| Command   | Protocol | Description               |
| --------- | -------- | ------------------------- |
| `READY`   | -        | App initialized           |
| `MESSAGE` | TCP      | Chess moves & game events |

#### Chess Message Types (via `MESSAGE` TCP)

```typescript
{
  type: 'GAME_STATE', fen, turn, pgn;
} // Full state sync (Owner→Guest)
{
  type: 'MOVE', from, to, promotion, san;
} // Move played
{
  type: 'GAME_OVER', result, reason;
} // Checkmate/draw/stalemate
{
  type: 'DRAW_OFFER';
} // Request draw
{
  type: 'DRAW_RESPONSE', accept;
} // Accept/decline draw
{
  type: 'RESIGN';
} // Resign game
{
  type: 'SYNC_REQUEST';
} // Guest requests state
{
  type: 'SYNC_RESPONSE', fen, turn, pgn;
} // State response
{
  type: 'INCREMENT', increment;
} // Add increment to the opponent's clock
{
  type: 'UNDO' / 'REDO';
} // Undo/redo request/response
```

---

## Sprint Roadmap

### Sprint 1: Core Polish & Deployment (Week 1) — _In Progress_

**Goal:** Deploy to Free4Talk App Store and verify production functionality

| ID  | Task                | Description                                                            | Effort |
| --- | ------------------- | ---------------------------------------------------------------------- | ------ |
| 1.1 | Enable GitHub Pages | Settings → Pages → main / root → `https://aurthoo.github.io/f4t-chess` | 15 min |
| 1.2 | Submit to Free4Talk | Email `free4talk.help@gmail.com` with app info                         | 10 min |
| 1.3 | Test in Dev Mode    | Verify on Free4Talk with `?app-store-dev=true`                         | 30 min |
| 1.4 | 2-Player Test       | Play full game with friend, test all actions                           | 30 min |
| 1.5 | Mobile UX Fixes     | Touch targets, board sizing, orientation, viewport                     | 2 hr   |
| 1.6 | Sound Effects       | Move, capture, check, game over (mute when minimized)                  | 1 hr   |
| 1.7 | Minimized Mode      | Pause clocks, show "your turn" indicator                               | 1 hr   |

**Deliverable:** Published app in Free4Talk App Store (deployment/publish verification pending)

---

### Sprint 2: Game Features (Week 2)

**Goal:** Core chess features expected by players

| ID  | Task           | Description                                                | Effort | Status |
| --- | -------------- | ---------------------------------------------------------- | ------ | ------ |
| 2.1 | Game Clocks    | Per-player timers (bullet/blitz/rapid), sync via Free4Talk | 4 hr   | Implemented; unit-tested |
| 2.2 | Time Controls  | Dropdown: 1+0, 3+0, 5+3, 10+0, custom                      | 2 hr   | Implemented; default-value note below |
| 2.3 | Chess Variants | Chess960, King of the Hill, Three-check (chess.js native)  | 3 hr   | Implemented; multiplayer smoke pending |
| 2.4 | PGN Export     | Download/share game record                                 | 1 hr   | Implemented |
| 2.5 | Rematch Button | One-click new game with same opponent + color swap         | 1 hr   | Implemented |
| 2.6 | Spectator Mode | Additional users join as read-only viewers; cannot move; clock paused/synced; controls hidden | 2 hr | Implemented; local harness verified; production room pending |
| 2.7 | Move List UI   | Scrollable, annotated, read-only move history with undo/redo | 2 hr | Implemented; Playwright E2E pending |
| 2.8 | Reconnection / Persistence | Refresh snapshot in sessionStorage (FEN/history, clocks, sequences, settings, result); restore on load; owner re-announces; guest sync | 4 hr | Implemented + unit-tested; browser E2E pending |

**Deliverable:** Implemented feature set; production/publish verification pending

---

### Sprint 3: Social & Engagement (Week 3)

**Goal:** Increase retention through social features

| ID  | Task            | Description                                                    | Effort |
| --- | --------------- | -------------------------------------------------------------- | ------ |
| 3.3 | Player Profiles | Show Free4Talk avatar/name via `createClientIframe`            | 1 hr   |
| 3.4 | Game History    | LocalStorage: recent opponents, results, PGN, dates            | 2 hr   |
| 3.5 | Invite Friend   | Copy room link / share via Free4Talk                           | 1 hr   |
| 3.6 | Online Status   | Show opponent online/offline in real-time                      | 1 hr   |

Chat, emoji reactions, and other messaging features are out of scope.

**Deliverable:** Social chess experience

---

### Sprint 4: Competitive (Week 4)

**Goal:** Competitive features for serious players

| ID  | Task            | Description                                         | Effort |
| --- | --------------- | --------------------------------------------------- | ------ |
| 4.1 | Elo Rating      | Persistent rating per user (localStorage + sync)    | 3 hr   |
| 4.2 | Rating Display  | Show rating next to name, rating change after game  | 1 hr   |
| 4.3 | Leaderboard     | Weekly/monthly top players (localStorage aggregate) | 2 hr   |
| 4.4 | Tournament Mode | Swiss/knockout brackets (multi-room coordination)   | 8 hr   |
| 4.5 | Puzzle Mode     | Single-player tactics (Stockfish WASM integration)  | 4 hr   |
| 4.6 | Computer Play   | Play vs Stockfish (Web Worker)                      | 3 hr   |

**Deliverable:** Competitive platform foundation

---

### Sprint 5: Platform Integration (Ongoing)

**Goal:** Deep Free4Talk integration & monetization

| ID  | Task                    | Description                                         | Effort |
| --- | ----------------------- | --------------------------------------------------- | ------ |
| 5.1 | Free4Talk Notifications | "Your turn" when app minimized                      | 2 hr   |
| 5.2 | Deep Linking            | `free4talk.com/app/chess?room=abcde`                | 1 hr   |
| 5.3 | Analytics               | Games played, avg duration, retention, drop-off     | 2 hr   |
| 5.4 | Cosmetic Shop           | Board themes, piece sets (Free4Talk revenue share?) | 4 hr   |
| 5.5 | Achievement System      | Badges: "First Win", "10 Games", "Draw Master"      | 2 hr   |
| 5.6 | Replay System           | Watch past games move-by-move                       | 3 hr   |

**Deliverable:** Platform-native experience

---

## Technical Debt & Known Issues

| Priority | Area           | Issue                                        | Mitigation                                                 |
| -------- | -------------- | -------------------------------------------- | ---------------------------------------------------------- |
| High     | State Sync     | No conflict resolution if simultaneous moves | Add move sequence numbers, server-authoritative (Owner)    |
| High (verification) | Reconnection | Refresh persistence implemented via sessionStorage; browser E2E/production multi-client reconnect not yet verified | Restore on load; owner re-announces; guest sync; fix harness handshake and add Playwright E2E |
| High     | Minimized Mode | Clocks pause on minimize; no turn notification | Use Free4Talk notification API for "your turn" |
| Medium   | Error Handling | Network failures, invalid moves, stale state | Add retry logic, optimistic UI with rollback               |
| Medium   | Accessibility  | ARIA labels, keyboard nav, screen reader     | Audit with axe-core, add keyboard shortcuts                |
| Low      | Bundle Size    | CDN loads ~150KB total                       | Consider self-hosting critical assets                      |
| Low      | Time Controls  | UI default select (1+0) differs from code default (5+0/300) | Align the default or document the intended default |
| Low      | Testing        | No browser E2E; 22 unit tests cover clock/game-state/network/persistence | Add Playwright E2E for spectator, move list, rematch, and persistence refresh |

---

## Architecture Decisions

### Why Vanilla ES Modules + CDN?

- **No build step** — works directly in Free4Talk iframe
- **Tiny footprint** — ~50KB total (chess.js + cm-chessboard)
- **Modern browsers** — Free4Talk users on recent browsers
- **Fast iteration** — edit & refresh, no compilation

### Why cm-chessboard over react-chessboard?

- Zero dependencies (no React, no jquery)
- ES6 modules native
- SVG rendering (crisp at any size)
- Extensions system (markers, arrows, promotion dialog)
- Used in production at chessmail.eu

### Why chess.js?

- Battle-tested (Lichess, Chess.com use variants)
- TypeScript source, full type definitions
- FEN/PGN import/export
- Move generation, validation, game over detection
- Chess960 support built-in

### Free4Talk Protocol Design

- **TCP for all chess messages** — reliability critical for game integrity
- **Owner = authoritative state** — single source of truth
- **Guest requests sync on join** — handles late joins; refresh restores a local snapshot and then syncs
- **Broadcast to all participants** — supports spectator mode
- **Owner re-announces a restored game** — an owner refresh does not start a new game

### Refresh Persistence

- Snapshot stored in `sessionStorage` under `f4t-chess:game:v1`: FEN/replayed moves, clocks/increment, variant/time control, move/acknowledged sequence, color/spectator flag, and game-over result/reason.
- Restored before a queued/new game; the owner re-announces the restored state instead of starting a new game; guests sync from the owner.
- Verified by 3 unit tests (round-trip, finished game, corrupt/mismatched snapshot); browser refresh E2E and production reconnect remain pending.

---

## Deployment Checklist

### Pre-Publish

- [x] GitHub Pages enabled (main branch, root folder)
- [x] App accessible at `https://aurthoo.github.io/f4t-chess`
- [x] icon.png is exactly 48×48 PNG
- [x] index.html loads without console errors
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

Contact Email: [admin@hasib.dev]
```

### Post-Publish

- [ ] App appears in Free4Talk App Store
- [ ] Test published version (not dev mode)
- [ ] Monitor for errors in browser console
- [ ] Collect user feedback

---

## Resources

### Documentation

- Free4Talk External App Guide: https://github.com/daoquangphuong/app-store/blob/main/Document.md
- Free4Talk Publishing Guide: https://github.com/daoquangphuong/app-store/blob/main/Publish.md
- Demo App Source: https://github.com/daoquangphuong/app-store/tree/main/src/apps/demo
- Integration Guide: https://github.com/daoquangphuong/app-store/blob/main/Integration-Protocol.md
- Before You Start: https://github.com/daoquangphuong/app-store/blob/main/Before-You-Start.md

### Libraries

- chess.js: https://github.com/jhlywa/chess.js
- cm-chessboard: https://github.com/shaack/cm-chessboard
- cm-chessboard Demo: https://shaack.com/projekte/cm-chessboard/

### Free4Talk

- Website: https://free4talk.com
- Developer Mode: Add `?app-store-dev=true` to room URL
- Support: free4talk.help@gmail.com

---

## Notes for Future Sprints

### Clock Implementation Approach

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
// Need UI for variant selection before game start
```

### Rating System (LocalStorage + Sync)

```javascript
// Store: { userId: { rating: 1200, games: 10, wins: 5, draws: 3, losses: 2 } }
// Update after each rated game using Elo formula
// Sync ratings via Free4Talk MESSAGE periodically
```

### Tournament Coordination

- Use Free4Talk rooms as tournament "tables"
- Tournament director creates rooms, assigns pairings
- Results reported back to director via MESSAGE
- Swiss pairing algorithm in app.js

---

_Last Updated: 2026-12-19_
_Version: 1.1.0 (implementation status; production verification pending)_

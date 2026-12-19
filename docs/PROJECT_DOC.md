# Free4Talk Chess App - Project Documentation

## Project Overview

**Repository:** `aurthoo/f4t-chess`
**App URL:** `https://aurthoo.github.io/f4t-chess` (after GitHub Pages enabled)
**Platform:** Free4Talk External App Store
**Tech Stack:** Vanilla ES Modules, chess.js, cm-chessboard (CDN, no build)

---

## Current Status (MVP Complete)

### ✅ Implemented Features

- Real-time multiplayer chess via Free4Talk `postMessage` protocol (TCP)
- Legal move validation using chess.js
- SVG board rendering with cm-chessboard (zero dependencies, ~25KB)
- Game actions: Move, Resign, Offer/Accept/Decline Draw
- Role-based color assignment: Owner=White, Guest=Black
- Automatic state synchronization on guest join
- Responsive UI with dark mode support
- 48×48 PNG icon (Free4Talk requirement)
- All libraries loaded via jsDelivr CDN (no build step)

### 📁 Project Structure

```
f4t-chess/
├── index.html              # Main entry point (required by Free4Talk)
├── icon.png                # 48×48 PNG icon (required by Free4Talk)
├── icon.svg                # Source SVG for icon
├── app.js                  # Chess game logic & Free4Talk integration
├── assets/
│   └── free4talk-client.js # postMessage wrapper for Free4Talk protocol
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
```

---

## Sprint Roadmap

### Sprint 1: Core Polish (Week 1) — _Ready to Start_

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

**Deliverable:** Published app in Free4Talk App Store

---

### Sprint 2: Game Features (Week 2)

**Goal:** Core chess features expected by players

| ID  | Task           | Description                                                | Effort |
| --- | -------------- | ---------------------------------------------------------- | ------ |
| 2.1 | Game Clocks    | Per-player timers (bullet/blitz/rapid), sync via Free4Talk | 4 hr   |
| 2.2 | Time Controls  | Dropdown: 1+0, 3+0, 5+3, 10+0, custom                      | 2 hr   |
| 2.3 | Chess Variants | Chess960, King of the Hill, Three-check (chess.js native)  | 3 hr   |
| 2.4 | PGN Export     | Download/share game record                                 | 1 hr   |
| 2.5 | Rematch Button | One-click new game with same opponent + color swap         | 1 hr   |
| 2.6 | Spectator Mode | Additional users join as read-only viewers                 | 2 hr   |
| 2.7 | Move List UI   | Scrollable move history with annotations                   | 2 hr   |

**Deliverable:** Feature-complete chess experience

---

### Sprint 3: Social & Engagement (Week 3)

**Goal:** Increase retention through social features

| ID  | Task            | Description                                                    | Effort |
| --- | --------------- | -------------------------------------------------------------- | ------ |
| 3.1 | In-Game Chat    | Quick messages via Free4Talk MESSAGE (gg, rematch?, good move) | 2 hr   |
| 3.2 | Emoji Reactions | On-move reactions (?, ?, ?, ?)                                 | 1 hr   |
| 3.3 | Player Profiles | Show Free4Talk avatar/name via `createClientIframe`            | 1 hr   |
| 3.4 | Game History    | LocalStorage: recent opponents, results, PGN, dates            | 2 hr   |
| 3.5 | Invite Friend   | Copy room link / share via Free4Talk                           | 1 hr   |
| 3.6 | Online Status   | Show opponent online/offline in real-time                      | 1 hr   |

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
| High     | Reconnection   | Page refresh loses game state                | Persist FEN+turn+clocks to sessionStorage, restore on load |
| High     | Minimized Mode | Clocks keep running, no turn notification    | Pause clocks, use Free4Talk notification API               |
| Medium   | Error Handling | Network failures, invalid moves, stale state | Add retry logic, optimistic UI with rollback               |
| Medium   | Accessibility  | ARIA labels, keyboard nav, screen reader     | Audit with axe-core, add keyboard shortcuts                |
| Low      | Bundle Size    | CDN loads ~150KB total                       | Consider self-hosting critical assets                      |
| Low      | Testing        | No automated tests                           | Add Playwright E2E for critical flows                      |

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
- **Guest requests sync on join** — handles late joins, reconnections
- **Broadcast to all participants** — supports future spectator mode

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

_Last Updated: 2025-12-19_
_Version: 1.0.0 (MVP)_

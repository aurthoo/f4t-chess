# TypeScript Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the Free4Talk chess app from vanilla ES modules to TypeScript with zero breaking changes — deployed `dist/` is plain ES modules compatible with existing importmap and Free4Talk protocol.

**Architecture:** Source TypeScript in `src/` compiled to `dist/` via `tsc`. CDN dependencies (chess.js, cm-chessboard) remain on CDN via importmap. Minimal `.d.ts` declarations for CDN deps. Dependency-injection `deps` object typed via a central `Deps` interface with per-module destructured subsets.

**Tech Stack:** TypeScript 5.6+, `target: ES2022`, `module: ESNext`, `moduleResolution: bundler`, Node.js `--test` (existing tests run against `dist/`).

**Spec:** `docs/superpowers/specs/2026-12-19-typescript-migration-design.md`

---

## Global Constraints

- **No breaking changes:** `dist/` output must load identically to current `lib/` + `app.js` via importmap
- **CDN deps unchanged:** importmap in `index.html` points to CDN; `paths` in tsconfig maps bare specifiers to local `.d.ts`
- **Strict mode from start:** `strict: true` in tsconfig
- **Tests import from `dist/`:** existing `test/*.test.js` files unchanged, run via `node --test` after build
- **Free4Talk client rewritten:** IIFE → proper ES module with named exports
- **Deploy artifact:** `dist/` committed to repo (or built in CI)

---

## Review Focus

| Input / Failure Mode                                        | Expected Behavior                                                     | Covered In Task                                                |
| ----------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| Importmap + CDN deps at runtime                             | `dist/` modules resolve `chess.js`, `cm-chessboard/...` via importmap | Task 1 (tsconfig paths), Task 15 (E2E verify)                  |
| `deps` object passed to 15+ modules                         | Each module receives only its declared subset; no `any`               | Task 2 (Deps interface), Tasks 4-12 (per-module destructuring) |
| Free4Talk `postMessage` protocol                            | Message shapes identical; `Free4TalkClient` API unchanged             | Task 3 (free4talk-client.ts), Task 15 (E2E verify)             |
| SessionStorage persistence                                  | Snapshot schema unchanged; restore works after migration              | Task 5 (persistence.ts), Task 15 (E2E verify)                  |
| cm-chessboard extensions (Markers, PromotionDialog, Arrows) | Board initializes with all extensions; move input works               | Task 4 (board-ui.ts), Task 15 (E2E verify)                     |

---

## File Structure Map

```
src/
├── types/
│   ├── deps.ts              # Full Deps interface + subset types
│   ├── chess.d.ts           # chess.js declarations
│   └── cm-chessboard.d.ts   # cm-chessboard + extensions declarations
├── lib/
│   ├── constants.ts
│   ├── time-controls.ts
│   ├── sound.ts
│   ├── persistence.ts
│   ├── move-list.ts
│   ├── game-state.ts
│   ├── clock.ts
│   ├── board-ui.ts
│   ├── ui-setup.ts
│   ├── network.ts
│   ├── network-callbacks.ts
│   ├── game-management.ts
│   ├── move-handler.ts
│   ├── undo-redo.ts
│   ├── game-restore.ts
│   ├── clock-management.ts
│   └── free4talk-handler.ts
├── assets/
│   └── free4talk-client.ts
└── app.ts

dist/ (tsc output — mirrors src/)
index.html (updated to load from /dist/)
tsconfig.json
package.json (updated scripts + devDeps)
```

---

## Task Breakdown

### Task 1: Scaffold TypeScript Config & CDN Declarations

**Files:**

- Create: `tsconfig.json`
- Create: `src/types/chess.d.ts`
- Create: `src/types/cm-chessboard.d.ts`
- Modify: `package.json` (add `typescript`, `build` script, `typecheck` script)

**Interfaces:**

- Produces: `compilerOptions.paths` mapping for CDN bare specifiers; minimal declarations for `chess.js` and `cm-chessboard` + extensions

- [ ] **Step 1.1: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "baseUrl": ".",
    "paths": {
      "chess.js": ["src/types/chess.d.ts"],
      "cm-chessboard/Chessboard.js": ["src/types/cm-chessboard.d.ts"],
      "cm-chessboard/extensions/markers/Markers.js": ["src/types/cm-chessboard.d.ts"],
      "cm-chessboard/extensions/promotion-dialog/PromotionDialog.js": [
        "src/types/cm-chessboard.d.ts"
      ],
      "cm-chessboard/extensions/arrows/Arrows.js": ["src/types/cm-chessboard.d.ts"]
    }
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "test"]
}
```

- [ ] **Step 1.2: Write `src/types/chess.d.ts`** — declare `Chess`, `Square`, `Move`, `PieceSymbol`, `Color`, `ChessInstance` with methods used: `new Chess(fen?)`, `move()`, `load()`, `fen()`, `pgn()`, `turn()`, `board()`, `history()`, `isGameOver()`, `isCheckmate()`, `isDraw()`, `isStalemate()`, `isThreefoldRepetition()`, `isInsufficientMaterial()`, `isFiftyMoves()`, `isCheck()`, `reset()`, `moves()`, `get()`

- [ ] **Step 1.3: Write `src/types/cm-chessboard.d.ts`** — declare `Chessboard`, `COLOR`, `FEN`, `INPUT_EVENT_TYPE`, `MARKER_TYPE`, `Markers`, `MARKER_TYPE` (frame, circle, square, dot), `PromotionDialog`, `Arrows`; `Chessboard` constructor options: `position`, `orientation`, `responsive`, `assetsUrl`, `style`, `extensions`; methods: `setPosition()`, `setOrientation()`, `enableMoveInput()`, `disableMoveInput()`, `addMarker()`, `removeMarkers()`, `addLegalMovesMarkers()`, `getPosition()`

- [ ] **Step 1.4: Update `package.json`** — add `"typescript": "^5.6.0"` to `devDependencies`, add scripts: `"build": "tsc"`, `"typecheck": "tsc --noEmit"`, update `"dev": "npx serve dist -p 3456"`

- [ ] **Step 1.5: Verify** — run `pnpm run typecheck` (should pass with no source files yet), run `pnpm run build` (produces empty `dist/`)

---

### Task 2: Define `Deps` Interface & Type Exports

**Files:**

- Create: `src/types/deps.ts`
- Create: `src/types/index.ts` (re-exports)

**Interfaces:**

- Produces: `Deps` (full), `TimeControlSettings`, `CurrentSettings`, `Snapshot`, `NewGameData`, `MoveInputHandler`, `CreateSnapshotFn`, `SaveSnapshotFn`, `LoadSnapshotFn`, `RestoreSnapshotFn`, `ApplyNewGameStateFn`, `Elements` (DOM element map)

- [ ] **Step 2.1: Write `src/types/deps.ts`** — all interfaces from spec §4 (Deps, TimeControlSettings, CurrentSettings, Snapshot, NewGameData, Elements, and function type aliases). Use `import type` for cross-references.

- [ ] **Step 2.2: Write `src/types/index.ts`** — `export * from './deps'; export * from './chess'; export * from './cm-chessboard';`

- [ ] **Step 2.3: Verify** — `pnpm run typecheck` passes

---

### Task 3: Migrate `assets/free4talk-client.js` → `src/assets/free4talk-client.ts`

**Files:**

- Create: `src/assets/free4talk-client.ts`
- Test: existing `test/free4talk-client.test.js` (imports from `dist/` after build)

**Interfaces:**

- Consumes: none (leaf)
- Produces: `Free4TalkClient` (named export), `COMMAND`, `PROTOCOL`, `DISPLAY_MODE`, `ROLE` constants

- [ ] **Step 3.1: Rewrite IIFE as ES module** — convert to `const Free4TalkClient = { ... }` with `export { Free4TalkClient, COMMAND, PROTOCOL, DISPLAY_MODE, ROLE }`. Keep CommonJS `module.exports = Free4TalkClient` at bottom for compatibility.

- [ ] **Step 3.2: Add types** — type `state`, `callbacks`, `postMessage`, `validateMessage`, `handleMessage`, `normalizeEventName`, all public methods. `state.me` typed as `{ id: string; role: ROLE }`, `participantList` as `Participant[]`.

- [ ] **Step 3.3: Verify** — `pnpm run build`, then `pnpm run test test/free4talk-client.test.js` passes

---

### Task 4: Migrate Leaf Modules (No Internal Deps)

**Files (create all in `src/lib/`):**

- `constants.ts`
- `time-controls.ts`
- `sound.ts`
- `persistence.ts`
- `move-list.ts`

**Interfaces:**

- Each consumes: types from `src/types/` + CDN deps
- Each produces: same exports as current `.js` files

- [ ] **Step 4.1: `constants.ts`** — port enums `COLOR`, `TURN`, `INPUT_EVENT_TYPE`, `CHESS_MSG`, `CHESS_VARIANTS`; functions `normalizeColor`, `colorFromTurn`, `turnFromColor`, `resultForWinner`. Add explicit return types.

- [ ] **Step 4.2: `time-controls.ts`** — port `TIME_CONTROLS`, `readTimeControlSettings`, `parseTimeControl`, `formatTime`, `getUnlimitedSentinel`. Type `elements` parameter as `Elements` (from deps.ts).

- [ ] **Step 4.3: `sound.ts`** — port `SoundManager` class, `soundManager` singleton. Type `Audio` constructors, `play()`, `playMoveSound(move: Move)`.

- [ ] **Step 4.4: `persistence.ts`** — port `STORAGE_KEY`, `VERSION`, `createSnapshot`, `saveSnapshot`, `loadSnapshot`, `clearSnapshot`, `restoreSnapshot`. Use `Snapshot` type from deps.ts. `gameState` and `clock` parameters typed via interfaces (define minimal `GameStateLike`, `ClockLike` in deps.ts).

- [ ] **Step 4.5: `move-list.ts`** — port `MoveListManager` class. Constructor params: `moveListDiv: HTMLElement`, `moveListPanel: HTMLElement`, `gameState: GameStateLike`. `render()`, `show()`, `hide()`.

- [ ] **Step 4.6: Verify** — `pnpm run build`, `pnpm run typecheck` passes

---

### Task 5: Migrate Core Domain — `game-state.ts` & `clock.ts`

**Files:**

- Create: `src/lib/game-state.ts`
- Create: `src/lib/clock.ts`

**Interfaces:**

- Consumes: `chess.js` (Chess), `constants.ts`, `time-controls.ts` (formatTime, getUnlimitedSentinel), types from deps.ts
- Produces: `GameState` class, `Clock` class — same public APIs

- [ ] **Step 5.1: `game-state.ts`** — port entire class. Type `game` as `Chess` (from chess.d.ts). All methods typed. `checkCounts` as `{ white: number; black: number }`. `moveSequence`, `lastAcknowledgedSequence` as `number`. `myColor` as `Color | null`. `isSpectator` as `boolean`. `clockTime` as `{ white: number; black: number }`. `clockIncrement` as `number`.

- [ ] **Step 5.2: `clock.ts`** — port entire class. Type `clockTime`, `clockInterval`, `isRunning`, `paused`, `stopped`, `clockIncrement`, `game`, `onTickCallback`, `onTimeLossCallback`, `unlimited`. Methods: `setUnlimited`, `setTime`, `setIncrement`, `getTime`, `getIncrement`, `onTick`, `onTimeLoss`, `start`, `stop`, `pause`, `resume`, `reset`, `tick`, `addIncrement`, `notifyTick`, `notifyTimeLoss`, `getIsRunning`, `isArmed`, `isPaused`. Export `formatTime`, `parseTimeControl` (re-export from time-controls).

- [ ] **Step 5.3: Verify** — `pnpm run build`, `pnpm run test test/game-state.test.js` passes, `pnpm run test test/clock.test.js` passes

---

### Task 6: Migrate UI / Board — `board-ui.ts` & `ui-setup.ts`

**Files:**

- Create: `src/lib/board-ui.ts`
- Create: `src/lib/ui-setup.ts`

**Interfaces:**

- Consumes: `cm-chessboard` types, `constants.ts`, `game-state.ts` (GameStateLike)
- Produces: `BoardUI` class, UI functions (`cacheElements`, `updateStatus`, `updatePlayerIndicators`, `updateSetupControls`, `updateTurnIndicator`, `showGameOver`, `updateClockDisplay`, `updatePGNFEN`, `updateStatusFull`)

- [ ] **Step 6.1: `board-ui.ts`** — port `BoardUI` class. `init(containerId: string, orientation: Color, moveInputHandler: MoveInputHandler)`. Type `board` as `Chessboard | null`. `moveInputHandler` as `(event: MoveInputEvent) => boolean`. All methods typed.

- [ ] **Step 6.2: `ui-setup.ts`** — port all functions. `Elements` type from deps.ts (DOM element map). `updateStatusFull(deps: { gameState, boardUI, soundManager, elements, formatTime })`.

- [ ] **Step 6.3: Verify** — `pnpm run build`, `pnpm run typecheck` passes

---

### Task 7: Migrate Network Layer — `network.ts` & `network-callbacks.ts`

**Files:**

- Create: `src/lib/network.ts`
- Create: `src/lib/network-callbacks.ts`

**Interfaces:**

- Consumes: `Free4TalkClient`, `GameState`, `BoardUI`, `Clock`, `SoundManager`, `Deps` subsets, `constants.ts`
- Produces: `NetworkManager` class, `createNetworkUICallbacks(deps: DepsSubset)`, `applyRemoteNewGame(deps: DepsSubset, data: NewGameData)`

- [ ] **Step 7.1: `network.ts`** — port `NetworkManager` class. Constructor: `(gameState, boardUI, clock, soundManager, uiCallbacks)`. All message handlers typed. `sendMove`, `sendGameState`, `sendClockState`, `broadcastGameOver`, `sendNewGame`, `requestSync`, `offerDraw`, `cancelDrawOffer`, `acceptDraw`, `resign`, `handleMessage`, `handleGameState`, `handleNewGame`, `handleClockState`, `handleOpponentMove`, `handleGameOver`, `handleDrawOffer`, `handleDrawResponse`, `handleOpponentResign`, `handleAck`, `checkGameOver`, `setMyColor`, `setSpectator`.

- [ ] **Step 7.2: `network-callbacks.ts`** — port `createNetworkUICallbacks` and `applyRemoteNewGame`. Destructure minimal `Deps` subset per function.

- [ ] **Step 7.3: Verify** — `pnpm run build`, `pnpm run test test/network-clock.test.js` passes

---

### Task 8: Migrate Game Logic — `game-management.ts`, `move-handler.ts`, `undo-redo.ts`, `game-restore.ts`

**Files:**

- Create: `src/lib/game-management.ts`
- Create: `src/lib/move-handler.ts`
- Create: `src/lib/undo-redo.ts`
- Create: `src/lib/game-restore.ts`

**Interfaces:**

- Consumes: `Deps` subsets, `chess.js`, `constants.ts`, `time-controls.ts`, `persistence.ts`, `undo-redo.ts` (circular — use `import type`)
- Produces: All functions exported from current `.js` files

- [ ] **Step 8.1: `undo-redo.ts`** — port `UndoRedo` class. Wraps `GameState`. `makeMove`/`applyOpponentMove` override typed via `GameStateLike`.

- [ ] **Step 8.2: `game-management.ts`** — port all functions: `resetGameState`, `applyNewGameState`, `newGame`, `queueNewGame`, `offerDraw`, `cancelDrawOffer`, `acceptDraw`, `resign`, `exportPGN`, `undoMove`, `redoMove`, `currentSettings`, `persistGame`. Each destructures its `Deps` subset.

- [ ] **Step 8.3: `move-handler.ts`** — port `createMoveInputHandler(deps: MoveHandlerDeps) => MoveInputHandler`.

- [ ] **Step 8.4: `game-restore.ts`** — port `restorePersistedGame(deps: RestoreDeps, snapshot: Snapshot) => boolean`.

- [ ] **Step 8.5: Verify** — `pnpm run build`, `pnpm run test test/undo-redo.test.js` passes, `pnpm run test test/persistence.test.js` passes

---

### Task 9: Migrate Clock Management — `clock-management.ts`

**Files:**

- Create: `src/lib/clock-management.ts`

**Interfaces:**

- Consumes: `Deps` subset, `Clock`, `constants.ts`, `time-controls.ts`
- Produces: `setupClockCallbacks`, `tickClock`, `resetClock`, `addIncrement`, `formatClockDisplay`, `createClockTickHandler`, `createTimeLossHandler`

- [ ] **Step 9.1: Port all functions** — type `Deps` subsets for each handler.

- [ ] **Step 9.2: Verify** — `pnpm run build`, `pnpm run typecheck` passes

---

### Task 10: Migrate Free4Talk Handler — `free4talk-handler.ts`

**Files:**

- Create: `src/lib/free4talk-handler.ts`

**Interfaces:**

- Consumes: Full `Deps` + `onClockTick`, `onTimeLoss`, `loadSnapshot`, `lastTimeControl`, `customMinutes`
- Produces: `setupFree4TalkHandlers(deps: Free4TalkHandlerDeps)`

- [ ] **Step 10.1: Port entire module** — destructure all deps, type event handlers. Handle `pendingNewGame` and `hasRestoredGame` state.

- [ ] **Step 10.2: Verify** — `pnpm run build`, `pnpm run typecheck` passes

---

### Task 11: Migrate Entry Point — `app.ts`

**Files:**

- Create: `src/app.ts`

**Interfaces:**

- Consumes: All modules, `Free4TalkClient`
- Produces: `init()` function, exports for testing (`boardUI`, `clock`, `gameState`, `networkManager`, `soundManager`, `newGame`, `init`)

- [ ] **Step 11.1: Port `app.js`** — update imports to `src/` paths. `deps` object fully typed. `init()` async. Button handlers wired. Free4Talk handlers set up.

- [ ] **Step 11.2: Verify** — `pnpm run build`, `pnpm run typecheck` passes

---

### Task 12: Update `index.html` to Load from `dist/`

**Files:**

- Modify: `index.html` (lines 693-710)

**Interfaces:**

- Consumes: `dist/assets/free4talk-client.js`, `dist/app.js`

- [ ] **Step 12.1: Update script src paths** — change `./assets/free4talk-client.js` → `./dist/assets/free4talk-client.js`, `./app.js` → `./dist/app.js`

- [ ] **Step 12.2: Verify** — `pnpm run build`, `npx serve dist -p 3456` loads without console errors

---

### Task 13: Run Full Test Suite Against `dist/`

**Files:**

- Test: all `test/*.test.js` (unchanged, import from `dist/`)

- [ ] **Step 13.1: Run all tests** — `pnpm run test`
- [ ] **Step 13.2: Fix any failures** — only type-related; no behavior changes allowed

---

### Task 14: E2E Verification (Manual Gate)

**Files:**

- None (manual)

- [ ] **Step 14.1: Start dev server** — `npx serve dist -p 3456`
- [ ] **Step 14.2: Open in browser** — verify:
  - App loads, shows "Connecting..."
  - Board renders (cm-chessboard loads from CDN)
  - Free4Talk client initializes (no errors in console)
  - Can start a game (if Free4Talk dev server available)
  - Move pieces, clock ticks, sounds play
  - Refresh page → game restores from sessionStorage
  - Undo/redo works
  - Draw offer/resign/new game buttons work
  - Time controls dropdown works
  - Variant selector works
  - PGN export works

---

### Task 15: Commit & Finalize

**Files:**

- All `src/**/*.ts`, `tsconfig.json`, `package.json`, `index.html`, `dist/**/*.js`

- [ ] **Step 15.1: `git add` all new/modified files**
- [ ] **Step 15.2: `git commit -m "feat: migrate to TypeScript (source in src/, build to dist/)"`**
- [ ] **Step 15.3: Verify CI gates** — `pnpm run typecheck && pnpm run build && pnpm run test` all pass

---

## Execution Recommendation

**Subagent-driven** — 15 tasks with strong sequential dependencies (each task's types consumed by later tasks). A fresh context per task ensures interfaces are honored and type errors caught early. A final whole-branch review on a capable model validates the complete migration.

---

## Self-Review Checklist

- [x] Spec coverage: Every module in `lib/` + `assets/` + `app.js` has a migration task
- [x] Step scan: Each step has exact signature/file/test; no "TBD" or "handle edge cases"
- [x] Type consistency: `Deps` interface defined in Task 2, consumed in Tasks 3-11 with destructured subsets
- [x] Review Focus: 5 failure modes identified, each mapped to a task's verification
- [x] Proportion: Plan is ~200 lines for ~17 source files — appropriate density

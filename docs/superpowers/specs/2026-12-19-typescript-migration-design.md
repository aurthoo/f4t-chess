# TypeScript Migration Design

**Date:** 2026-12-19  
**Status:** Approved  
**Approach:** Source TS → emit JS (Approach B)

---

## Intent & Why

Migrate the Free4Talk chess app from vanilla ES modules to TypeScript **without breaking changes** to the deployed artifact or Free4Talk integration.

**Goals:**

- Full static type checking (strict mode) for all game logic
- Safe refactoring of the `deps` dependency-injection pattern
- Catch protocol/message-shape bugs at compile time
- Zero runtime behavior change — deployed `dist/` is plain ES modules

**Non-Goals:**

- Bundling (keep importmap + CDN deps)
- Framework adoption (no React/Vue/Svelte)
- Changing Free4Talk postMessage protocol
- Changing cm-chessboard / chess.js versions

**Anti-Goals:**

- JSDoc-only approach (incomplete inference, verbose, eventual rewrite anyway)
- Bundled output (breaks importmap, Free4Talk may reject)

---

## Constraints

| Constraint                                               | How We Honor It                                                                                                   |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Free4Talk loads via `<script type="module">` + importmap | `dist/` mirrors source structure; importmap unchanged                                                             |
| CDN deps (chess.js, cm-chessboard) stay on CDN           | Importmap in `index.html` points to CDN; `src/` uses `"chess.js"` bare specifier resolved via `paths` in tsconfig |
| No build step in current CI                              | Add `build` script; `dist/` committed or built in CI                                                              |
| Existing tests (`node --test`) must pass                 | Tests import from `dist/` after build, or migrate to Vitest later                                                 |
| `deps` object passed everywhere                          | Define `Deps` interface; type each module's required subset                                                       |

---

## Approaches Considered

| Approach                            | Trade-off                                                          | Verdict                                      |
| ----------------------------------- | ------------------------------------------------------------------ | -------------------------------------------- |
| **A: JSDoc + `checkJs`**            | No build step, but weak inference, verbose, eventual `.ts` rewrite | ❌ Rejected — partial benefit, deferred cost |
| **B: Source TS → emit JS (chosen)** | Full TS, zero runtime risk, standard build, single migration       | ✅ **Chosen**                                |
| **C: Vite/esbuild bundle**          | Single file, but breaks importmap & Free4Talk expectations         | ❌ Rejected — high breaking risk             |
| **D: Hybrid JSDoc → TS**            | Low start, but two migrations, inconsistent codebase               | ❌ Rejected — churn without payoff           |

---

## The How (Decided)

### 1. Repository Structure

```
f4t-chess/
├── src/                          # NEW: TypeScript source
│   ├── lib/
│   │   ├── constants.ts
│   │   ├── game-state.ts
│   │   ├── board-ui.ts
│   │   ├── clock.ts
│   │   ├── clock-management.ts
│   │   ├── network.ts
│   │   ├── persistence.ts
│   │   ├── free4talk-handler.ts
│   │   ├── undo-redo.ts
│   │   ├── move-handler.ts
│   │   ├── game-management.ts
│   │   ├── network-callbacks.ts
│   │   ├── time-controls.ts
│   │   ├── ui-setup.ts
│   │   ├── sound.ts
│   │   ├── move-list.ts
│   │   └── game-restore.ts
│   ├── assets/
│   │   └── free4talk-client.ts   # Rewritten as proper ES module
│   ├── app.ts                    # Entry point
│   └── types/
│       ├── chess.d.ts            # chess.js declarations
│       ├── cm-chessboard.d.ts    # cm-chessboard + extensions declarations
│       └── deps.ts               # Deps interface
├── dist/                         # NEW: tsc output (deploy this)
│   ├── lib/*.js
│   ├── assets/*.js
│   └── app.js
├── index.html                    # UPDATED: load from /dist/
├── tsconfig.json                 # NEW
├── package.json                  # UPDATED: build script, devDeps
└── test/                         # UNCHANGED (imports from dist/)
```

### 2. TypeScript Configuration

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
  "exclude": ["node_modules", "dist"]
}
```

### 3. CDN Dependency Declarations

Create minimal `.d.ts` for:

- `chess.js` — `Chess`, `Square`, `Move`, `PieceSymbol`, `Color`
- `cm-chessboard` — `Chessboard`, `COLOR`, `FEN`, `INPUT_EVENT_TYPE`, `MARKER_TYPE`, extensions (Markers, PromotionDialog, Arrows)

Only declare what the codebase actually uses.

### 4. `Deps` Interface Strategy

Define a **full** `Deps` interface in `src/types/deps.ts`, then each module imports and destructures only what it needs:

```typescript
// src/types/deps.ts
export interface Deps {
  // Core modules
  gameState: GameState;
  boardUI: BoardUI;
  clock: Clock;
  networkManager: NetworkManager;
  soundManager: SoundManager;
  elements: Elements;
  moveListManager: MoveListManager;
  undoRedo: UndoRedo;

  // Time control
  readTimeControlSettings: (elements: Elements, customMinutes?: number) => TimeControlSettings;
  formatTime: (seconds: number) => string;

  // Persistence
  createSnapshot: CreateSnapshotFn;
  saveSnapshot: SaveSnapshotFn;
  loadSnapshot: LoadSnapshotFn;
  restoreSnapshot: RestoreSnapshotFn;

  // UI functions
  cacheElements: (elements: Elements) => void;
  updateStatus: (message?: string, className?: string) => void;
  updatePlayerIndicators: (myColor: Color) => void;
  updateSetupControls: () => void;

  // Game management
  applyNewGameState: ApplyNewGameStateFn;
  newGame: () => void;
  offerDraw: () => void;
  cancelDrawOffer: () => void;
  acceptDraw: () => void;
  resign: () => void;
  undoMove: () => void;
  redoMove: () => void;
  exportPGN: () => void;
  currentSettings: () => CurrentSettings;
  persistGame: (result?: string, reason?: string) => void;

  // Move handler
  handleMoveInput: MoveInputHandler;

  // Restore
  restorePersistedGame: (snapshot: Snapshot) => boolean;

  // Network callbacks
  applyRemoteNewGame: (data: NewGameData) => void;

  // Custom minutes for custom time control
  customMinutes: number | null;
  lastTimeControl: string | null;
}
```

Modules declare their **minimal required subset** via parameter destructuring — no `any`.

### 5. Migration Order (Dependency Bottom-Up)

1. **Leaf modules (no internal deps):**
   - `constants.ts` — enums, pure functions
   - `time-controls.ts` — pure functions
   - `sound.ts` — singleton class
   - `persistence.ts` — pure functions
   - `move-list.ts` — class with `gameState` only

2. **Core domain:**
   - `game-state.ts` — uses `chess.js`, `constants`
   - `clock.ts` — uses `constants`, `time-controls`

3. **UI / Board:**
   - `board-ui.ts` — uses `cm-chessboard`, `constants`
   - `ui-setup.ts` — DOM, `constants`

4. **Network / Protocol:**
   - `network.ts` — uses `Free4TalkClient`, `gameState`, `boardUI`, `clock`, `soundManager`
   - `network-callbacks.ts` — uses `Deps` subset

5. **Game logic:**
   - `game-management.ts` — uses many deps
   - `move-handler.ts` — uses `Deps` subset
   - `undo-redo.ts` — wraps `gameState`
   - `game-restore.ts` — uses `persistence`, `Deps` subset

6. **Free4Talk client:**
   - `free4talk-client.ts` — rewrite IIFE as ES module + types

7. **Handlers / Entry:**
   - `free4talk-handler.ts` — uses everything
   - `app.ts` — wires it all together

### 6. Index.html Updates

```html
<!-- Load libraries via CDN (ES Modules) -->
<script type="importmap">
  {
    "imports": {
      "chess.js": "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm",
      "cm-chessboard/Chessboard.js": "https://cdn.jsdelivr.net/npm/cm-chessboard@8/src/Chessboard.js",
      "cm-chessboard/extensions/markers/Markers.js": "https://cdn.jsdelivr.net/npm/cm-chessboard@8/src/extensions/markers/Markers.js",
      "cm-chessboard/extensions/promotion-dialog/PromotionDialog.js": "https://cdn.jsdelivr.net/npm/cm-chessboard@8/src/extensions/promotion-dialog/PromotionDialog.js",
      "cm-chessboard/extensions/arrows/Arrows.js": "https://cdn.jsdelivr.net/npm/cm-chessboard@8/src/extensions/arrows/Arrows.js"
    }
  }
</script>

<!-- Free4Talk Client -->
<script type="module" src="./dist/assets/free4talk-client.js"></script>

<!-- Main App -->
<script type="module" src="./dist/app.js"></script>
```

### 7. Package.json Updates

```json
{
  "scripts": {
    "dev": "npx serve dist -p 3456",
    "build": "tsc",
    "test": "node --test test/*.test.js",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "@playwright/test": "^1.66.1",
    ...
  }
}
```

### 8. Verification Gates

Before claiming done, all three must pass:

1. `pnpm run typecheck` — zero errors
2. `pnpm run build` — `dist/` produced, no emit errors
3. `pnpm run test` — all existing tests pass against `dist/`
4. Manual: `npx serve dist -p 3456` → app loads, plays a game, persists on refresh

---

## What's Left to the Builder

- Write `.d.ts` for `chess.js` and `cm-chessboard` (minimal, only used surface)
- Define `Deps` interface and per-module subsets
- Convert 17 files `.js` → `.ts` with type annotations
- Update `index.html` to load from `dist/`
- Add `tsconfig.json` and `build` script
- Verify `dist/` works end-to-end

---

## Decisions Settled at Design Review

| Decision         | Resolution                                                |
| ---------------- | --------------------------------------------------------- |
| Strictness       | `strict: true` from start                                 |
| CDN types        | Minimal `.d.ts` in `src/types/`                           |
| Test strategy    | Keep Node `--test`, tests import from `dist/` after build |
| Free4Talk client | Rewrite IIFE as proper ES module with named exports       |
| Deps typing      | Full `Deps` interface + per-module destructured subsets   |
| Deploy artifact  | `dist/` committed to repo (or built in CI)                |

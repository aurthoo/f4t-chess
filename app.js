/**
 * Chess Game - Free4Talk External App
 * Main entry point - wires together all modules
 */

import { Free4TalkClient } from './assets/free4talk-client.js';
import { BoardUI } from './lib/board-ui.js';
import { Clock } from './lib/clock.js';
import { COLOR } from './lib/constants.js';
import { GameState } from './lib/game-state.js';
import { MoveListManager } from './lib/move-list.js';
import { UndoRedo } from './lib/undo-redo.js';
import { NetworkManager } from './lib/network.js';
import {
  loadSnapshot,
  createSnapshot,
  saveSnapshot,
  restoreSnapshot,
} from './lib/persistence.js';
import { soundManager } from './lib/sound.js';
import { formatTime, readTimeControlSettings } from './lib/time-controls.js';
import { cacheElements, updateStatus, updatePlayerIndicators, updateSetupControls } from './lib/ui-setup.js';
import { createClockTickHandler, createTimeLossHandler } from './lib/clock-management.js';
import { applyNewGameState, newGame, offerDraw, cancelDrawOffer, acceptDraw, resign, undoMove, redoMove, exportPGN, currentSettings, persistGame } from './lib/game-management.js';
import { createMoveInputHandler } from './lib/move-handler.js';
import { setupFree4TalkHandlers } from './lib/free4talk-handler.js';
import { restorePersistedGame } from './lib/game-restore.js';
import { createNetworkUICallbacks, applyRemoteNewGame } from './lib/network-callbacks.js';

// DOM elements cache
const elements = {};

// Core modules
const gameState = new GameState();
const undoRedo = new UndoRedo(gameState);
undoRedo.onChange = () => {
  updateSetupControls();
};
const boardUI = new BoardUI();
const clock = new Clock();
const moveListManager = new MoveListManager(
  null, // will be set after DOM ready
  null,
  gameState
);

// Network manager with placeholder callbacks (will be set after creation)
const networkManager = new NetworkManager(
  gameState,
  boardUI,
  clock,
  soundManager,
  {}
);

// Create handler functions with dependencies
const deps = {
  // Core modules
  gameState,
  boardUI,
  clock,
  networkManager,
  soundManager,
  elements,
  moveListManager,
  undoRedo,

  // Time control
  readTimeControlSettings,
  formatTime,

  // Persistence
  createSnapshot,
  saveSnapshot,
  loadSnapshot,
  restoreSnapshot,

  // UI functions
  cacheElements,
  updateStatus: () => updateStatus(deps), // Will be wrapped
  updatePlayerIndicators: (myColor) => updatePlayerIndicators(elements, myColor),
  updateSetupControls: () => updateSetupControls(elements, gameState.isSpectator, clock.isArmed() && !gameState.gameOver, gameState.gameOver, undoRedo.canUndo(), undoRedo.canRedo()),

  // Game management functions
  applyNewGameState: (config, announce) => applyNewGameState(deps, config, announce),
  newGame: () => newGame(deps),
  offerDraw: () => offerDraw(deps),
  cancelDrawOffer: () => cancelDrawOffer(deps),
  acceptDraw: () => acceptDraw(deps),
  resign: () => resign(deps),
  undoMove: () => undoMove(deps),
  redoMove: () => redoMove(deps),
  exportPGN: () => exportPGN(deps),
  currentSettings: () => currentSettings(deps),
  persistGame: (result, reason) => persistGame(deps, result, reason),

  // Move handler
  handleMoveInput: null, // Will be set after creation

  // Restore
  restorePersistedGame: (snapshot) => restorePersistedGame(deps, snapshot),

  // Network callbacks
  applyRemoteNewGame: (data) => applyRemoteNewGame(deps, data),

  // Custom minutes for custom time control
  customMinutes: null,
};

// Create move input handler
deps.handleMoveInput = createMoveInputHandler(deps);

// Create clock handlers
const onClockTick = createClockTickHandler(deps);
const onTimeLoss = createTimeLossHandler(deps);

// Create network UI callbacks
const networkUICallbacks = createNetworkUICallbacks(deps);
networkManager.uiCallbacks = networkUICallbacks;

/** Initialize the application */
async function init() {
  // Cache DOM elements
  cacheElements(elements);

  // Initialize move list manager with DOM elements
  moveListManager.moveListDiv = elements.moveListDiv;
  moveListManager.moveListPanel = elements.moveListPanel;

  // Show app version from package.json
  try {
    const res = await fetch('./package.json');
    if (res.ok) {
      const pkg = await res.json();
      if (elements.appVersion && pkg.version) {
        elements.appVersion.textContent = `v${pkg.version}`;
      }
    }
  } catch {
    // version unavailable; keep placeholder
  }

  // Set up button handlers
  elements.drawBtn.onclick = deps.offerDraw;
  elements.resignBtn.onclick = deps.resign;
  elements.undoBtn.onclick = deps.undoMove;
  elements.redoBtn.onclick = deps.redoMove;
  elements.newGameBtn.onclick = deps.newGame;
  elements.rematchBtn.onclick = deps.newGame; // rematch = new game with same settings
  elements.pgnExportBtn.onclick = deps.exportPGN;
  elements.timeControl.onchange = () => {
    const selected = elements.timeControl.value;
    if (selected === 'custom') {
      // @ts-ignore - prompt is a browser API
      const minutes = prompt('Enter minutes per player:');
      if (minutes === null) {
        elements.timeControl.value = deps.lastTimeControl || '1+0';
        return;
      }
      const parsedMinutes = parseInt(minutes, 10);
      if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
        elements.timeControl.value = deps.lastTimeControl || '1+0';
        return;
      }
      deps.customMinutes = parsedMinutes;
      deps.lastTimeControl = 'custom';
    } else {
      deps.customMinutes = null;
      deps.lastTimeControl = selected;
    }
  };
  elements.chessVariant.onchange = () => {
    if (clock.isArmed() && !gameState.gameOver) return;
    updateStatus();
  };

  // Initially hide new game button
  elements.newGameBtn.style.display = 'none';

  // Set up Free4Talk event handlers
  setupFree4TalkHandlers({
    ...deps,
    onClockTick,
    onTimeLoss,
    lastTimeControl: deps.lastTimeControl,
    customMinutes: deps.customMinutes,
  });
}

// Start the app
init();

// Export for testing
export {
  boardUI,
  clock,
  gameState,
  init,
  networkManager,
  newGame,
  soundManager,
};
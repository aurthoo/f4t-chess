/** Game management: new game, rematch, undo/redo, and persistence.
 *  These functions operate on the local game state, board, and clock.
 *  They are NOT synced to the opponent unless explicitly called from
 *  the network layer (e.g. sendNewGame broadcast).
 */

import { Chess } from 'chess.js';
import { COLOR, colorFromTurn } from './constants.js';
import { readTimeControlSettings, parseTimeControl, formatTime, getUnlimitedSentinel } from './time-controls.js';

/** Reset the game to initial state with given time control.
 *  @param {Object} deps - Dependencies { undoRedo }
 *  @param {Clock} clock - The chess clock instance
 *  @param {GameState} gameState - The game state instance
 *  @param {number} white - White clock time in seconds (or Infinity for unlimited)
 *  @param {number} black - Black clock time in seconds (or Infinity for unlimited)
 *  @param {number} increment - Per-move increment in seconds
 *  @param {boolean} unlimited - Whether the game has unlimited time
 */
export function resetGameState(deps, clock, gameState, white, black, increment = 0, unlimited = false) {
  const { undoRedo } = deps;
  clock.reset(white, black, increment);
  clock.setUnlimited(unlimited);
  gameState.setClockTime(white, black);
  gameState.setClockIncrement(increment);
  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;
  undoRedo.reset();
};

/** Apply a new game locally and optionally broadcast the setup.
 *  @param {Object} deps - Dependencies { boardUI, clock, gameState, networkManager, elements, moveListManager, updateStatus, updateSetupControls, persistGame, offerDraw }
 *  @param {Object} config - Configuration object with variant, timeControl, base, increment, etc.
 *  @param {boolean} [config.unlimited=true] - Whether the game has unlimited time
 *  @param {boolean} [config.announce=true] - Whether to broadcast the new game
 */
export function applyNewGameState(deps, {
  variant,
  timeControl,
  base,
  increment,
  white,
  black,
  announce = true,
  unlimited = true,
}) {
  const { boardUI, clock, gameState, networkManager, elements, moveListManager, updateStatus, updateSetupControls, persistGame, offerDraw } = deps;

  deps.undoRedo.reset();

  const startFEN = gameState.initializeVariant(variant);
  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();

  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;

  resetGameState(deps, clock, gameState, white ?? base, black ?? base, increment, unlimited);

  elements.status.textContent = 'New game started';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  updateStatus();

  if (announce && !gameState.isSpectator) {
    networkManager.sendNewGame({
      variant,
      timeControl,
      base,
      increment,
      white: white ?? base,
      black: black ?? base,
      unlimited,
    });
  }

  if (gameState.isSpectator) {
    // A spectator joins the new position as a viewer; the authoritative clock
    // stays stopped/paused and is resynced by CLOCK_STATE messages.
    boardUI.disableMoveInput();
    clock.pause();
  } else {
    boardUI.enableMoveInput();
    clock.start(gameState.game);
  }

  moveListManager.render();
  updateSetupControls();
  persistGame();
};

/** Start a new game with the current selector settings.
 *  Reads the current time control from the DOM and applies it.
 *  @param {Object} deps - Dependencies { boardUI, clock, gameState, networkManager, elements, moveListManager, updateStatus, updateSetupControls, persistGame, offerDraw }
 */
export function newGame(deps) {
  const { boardUI, clock, gameState, networkManager, elements, moveListManager, updateStatus, updateSetupControls, persistGame, offerDraw, readTimeControlSettings } = deps;

  if (gameState.isSpectator) return;

  const settings = readTimeControlSettings(elements);
  resetGameState(deps, clock, gameState, settings.base, settings.base, settings.increment, settings.unlimited);

  const startFEN = gameState.getFEN();
  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();

  deps.undoRedo.reset();

  updateStatus();
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  moveListManager.render();
  updateSetupControls();

  persistGame();

  if (!gameState.isSpectator) {
    networkManager.sendNewGame({
      variant: elements.chessVariant.value,
      timeControl: settings.label,
      base: settings.base,
      increment: settings.increment,
      white: settings.base,
      black: settings.base,
      unlimited: settings.unlimited,
    });
  }
};

/** Queue a new game until the board is ready (late NEW_GAME messages). */
export function queueNewGame(deps, config, announce = true) {
  const { boardUI, applyNewGameState } = deps;

  if (!boardUI.getBoard()) {
    window.pendingNewGame = { ...config, announce };
    return;
  }
  if (typeof applyNewGameState !== 'undefined') applyNewGameState(deps, { ...config, announce });
};

/** Offer a draw to the opponent. */
export function offerDraw(deps) {
  const { gameState, networkManager } = deps;
  if (gameState.gameOver) return;
  networkManager.offerDraw();
};

/** Cancel a draw offer. */
export function cancelDrawOffer(deps) {
  const { gameState, networkManager } = deps;
  if (gameState.gameOver) return;
  networkManager.cancelDrawOffer();
};

/** Accept a draw offer. */
export function acceptDraw(deps) {
  const { networkManager } = deps;
  networkManager.acceptDraw();
};

/** Resign the game. */
export function resign(deps) {
  const { networkManager } = deps;
  networkManager.resign();
};

/** Export the current game as PGN. */
export function exportPGN(deps) {
  const { gameState } = deps;
  const pgn = gameState.getPGN();
  // Trigger download or copy to clipboard
  const element = document.createElement('a');
  element.setAttribute('href', 'data/pgn,' + encodeURIComponent(pgn));
  element.setAttribute('download', 'game.pgn');
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
};

/** Undo the last move on the local board view (local-only, not synced). */
export function undoMove(deps) {
  const { gameState, boardUI, moveListManager, updateStatus, updateSetupControls, undoRedo } = deps;

  if (!undoRedo.undo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Redo the last undone move on the local board view (local-only, not synced). */
export function redoMove(deps) {
  const { gameState, boardUI, moveListManager, updateStatus, updateSetupControls, undoRedo } = deps;

  if (!undoRedo.redo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Build the settings needed by the persistence snapshot. */
export function currentSettings(deps) {
  const { gameState, readTimeControlSettings, elements } = deps;
  const settings = readTimeControlSettings(elements);
  return {
    variant: gameState.chessVariant,
    timeControl: settings.label,
    base: settings.base,
    increment: settings.increment,
    unlimited: settings.unlimited,
  };
}

/** Save the current position, clocks, sequence, and settings. */
export function persistGame(deps, result = null, reason = null) {
  const { gameState, clock, currentSettings, createSnapshot, saveSnapshot } = deps;

  const snapshot = createSnapshot(
    gameState,
    clock,
    currentSettings(deps),
    result,
    reason,
    deps.matchController
      ? {
          matchId: deps.matchController.matchId,
          authorityRole: deps.matchController.localRole,
        }
      : null
  );
  saveSnapshot(sessionStorage, snapshot);
}
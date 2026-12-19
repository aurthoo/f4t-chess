/** Game restoration from persisted snapshot.
 *  Handles restoring a game from sessionStorage snapshot.
 */

import { COLOR } from './constants.js';
import { restoreSnapshot } from './persistence.js';
import { formatTime } from './time-controls.js';

/** Restore a snapshot into the live game, board, clock, and UI.
 *  @param {Object} deps - Dependencies { gameState, clock, boardUI, elements, moveListManager, undoRedo, updateStatus, updateSetupControls, updatePlayerIndicators }
 *  @param {Object} snapshot - The persisted snapshot
 *  @returns {boolean} - Whether restoration was successful
 */
export function restorePersistedGame(deps, snapshot) {
  const { gameState, clock, boardUI, elements, moveListManager, undoRedo, updateStatus, updateSetupControls, updatePlayerIndicators } = deps;

  if (!restoreSnapshot(gameState, clock, snapshot)) return false;
  undoRedo.reset();

  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  const history = gameState.getHistory({ verbose: true });
  if (history.length > 0) {
    const last = history[history.length - 1];
    boardUI.highlightLastMove(last.from, last.to);
  }

  if (
    snapshot.variant &&
    Array.from(elements.chessVariant.options).some(
      o => o.value === snapshot.variant
    )
  ) {
    elements.chessVariant.value = snapshot.variant;
  }
  if (
    snapshot.timeControl &&
    Array.from(elements.timeControl.options).some(
      o => o.value === snapshot.timeControl
    )
  ) {
    elements.timeControl.value = snapshot.timeControl;
    if (snapshot.timeControl === 'custom') {
      // Note: customMinutes should be tracked in the app state
      // This will be handled by the caller
    }
    // Restore the unlimited flag from the saved snapshot
    clock.setUnlimited(snapshot.unlimited ?? false);
  }

  if (gameState.isSpectator) {
    boardUI.disableMoveInput();
    clock.pause();
    elements.status.textContent = 'Joined as spectator';
    elements.status.className = 'status';
    elements.newGameBtn.style.display = 'none';
    elements.rematchBtn.style.display = 'none';
    elements.pgnExportBtn.style.display = 'none';
  } else if (gameState.gameOver) {
    boardUI.disableMoveInput();
    clock.stop();
    const details = gameState.getGameOverDetails();
    const result = snapshot.result || details?.result;
    const reason = snapshot.reason || details?.reason;
    elements.status.textContent = result
      ? gameOverMessage(result, reason)
      : 'Game over';
    elements.status.className = 'status game-over';
    elements.newGameBtn.style.display = 'inline-block';
    elements.rematchBtn.style.display = 'inline-block';
    elements.pgnExportBtn.style.display = 'inline-block';
  } else {
    boardUI.enableMoveInput();
    clock.start(gameState.game);
    elements.newGameBtn.style.display = 'none';
    elements.rematchBtn.style.display = 'none';
    elements.pgnExportBtn.style.display = 'none';
    elements.status.textContent =
      gameState.getTurnColor() === gameState.myColor
        ? 'Your turn'
        : 'Opponent turn';
    elements.status.className = 'status';
  }

  moveListManager.render();
  updateStatus();
  updateSetupControls();
  updatePlayerIndicators(gameState.myColor);
  return true;
}

/** Generate game over message from result and reason. */
function gameOverMessage(result, reason) {
  if (result === '1-0') return `White wins by ${reason}!`;
  if (result === '0-1') return `Black wins by ${reason}!`;
  if (result === '1/2-1/2') return `Draw by ${reason}!`;
  return 'Game over';
}
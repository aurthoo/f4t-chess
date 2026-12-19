/** UI setup and status management for the chess app.
 *  Handles DOM element references, setup controls, player indicators,
 *  and status updates.
 */

import { COLOR } from './constants.js';

/** Cache DOM element references.
 *  Should be called once at app initialization.
 *  @param {Object} elements - Object to populate with DOM references
 */
export function cacheElements(elements) {
  elements.status = document.getElementById('status');
  elements.turn = document.getElementById('turn');
  elements.pgn = document.getElementById('pgn');
  elements.fen = document.getElementById('fen');
  elements.drawBtn = document.getElementById('drawBtn');
  elements.resignBtn = document.getElementById('resignBtn');
  elements.undoBtn = document.getElementById('undoBtn');
  elements.redoBtn = document.getElementById('redoBtn');
  elements.newGameBtn = document.getElementById('newGameBtn');
  elements.rematchBtn = document.getElementById('rematchBtn');
  elements.pgnExportBtn = document.getElementById('pgnExportBtn');
  elements.timeControl = document.getElementById('timeControl');
  elements.chessVariant = document.getElementById('chessVariant');
  elements.boardContainer = document.getElementById('board');
  elements.clockWhite = document.getElementById('clockWhite');
  elements.clockBlack = document.getElementById('clockBlack');
  elements.moveListDiv = document.getElementById('move-list');
  elements.moveListPanel = document.getElementById('move-list-panel');
  elements.playerNameProfile = document.getElementById('player-name-profile');
  elements.playerAvatarProfile = document.getElementById('player-avatar-profile');
  elements.opponentNameProfile = document.getElementById('opponent-name-profile');
  elements.opponentAvatarProfile = document.getElementById('opponent-avatar-profile');
  elements.playerColor = document.getElementById('player-color-value');
  elements.opponentColor = document.getElementById('opponent-color-value');
  elements.appVersion = document.getElementById('app-version');
};

/** Update the status message element.
 *  @param {Object} elements - Cached DOM elements
 *  @param {string} message - The status message to display
 *  @param {string} [className='status'] - CSS class name
 */
export function updateStatus(elements, message, className = 'status') {
  const statusElement = elements.status;
  if (statusElement) {
    statusElement.textContent = message || '';
    statusElement.className = className || 'status';
  }
};

/** Update player indicator (color display).
 *  @param {Object} elements - Cached DOM elements
 *  @param {COLOR} myColor - The local player's color
 */
export function updatePlayerIndicators(elements, myColor) {
  const opponentColor = myColor === COLOR.white ? COLOR.black : COLOR.white;

  if (elements.playerColor) {
    elements.playerColor.textContent = myColor
      ? myColor.charAt(0).toUpperCase() + myColor.slice(1)
      : '?';
  }
  if (elements.opponentColor) {
    elements.opponentColor.textContent = opponentColor
      ? opponentColor.charAt(0).toUpperCase() + opponentColor.slice(1)
      : '?';
  }
};

/** Enable or disable setup controls based on game state.
 *  @param {Object} elements - Cached DOM elements
 *  @param {boolean} isSpectator - Whether the user is a spectator
 *  @param {boolean} inProgress - Whether a game is currently armed/running
 *  @param {boolean} gameOver - Whether the game is over
 *  @param {boolean} canUndo - Whether undo is available
 *  @param {boolean} canRedo - Whether redo is available
 */
export function updateSetupControls(elements, isSpectator, inProgress, gameOver, canUndo, canRedo) {
  if (isSpectator) {
    if (elements.timeControl) elements.timeControl.disabled = true;
    if (elements.chessVariant) elements.chessVariant.disabled = true;
    if (elements.newGameBtn) elements.newGameBtn.style.display = 'none';
    if (elements.rematchBtn) elements.rematchBtn.style.display = 'none';
    if (elements.pgnExportBtn) elements.pgnExportBtn.style.display = 'none';
    if (elements.drawBtn) elements.drawBtn.disabled = true;
    if (elements.resignBtn) elements.resignBtn.disabled = true;
    if (elements.undoBtn) elements.undoBtn.disabled = true;
    if (elements.redoBtn) elements.redoBtn.disabled = true;
  } else {
    if (elements.timeControl) elements.timeControl.disabled = inProgress;
    if (elements.chessVariant) elements.chessVariant.disabled = inProgress;

    const canAct = !gameOver;
    if (elements.undoBtn) elements.undoBtn.disabled = !canAct || !canUndo;
    if (elements.redoBtn) elements.redoBtn.disabled = !canAct || !canRedo;
  }
};

/** Update the turn indicator to show whose turn it is.
 *  @param {Object} elements - Cached DOM elements
 *  @param {COLOR} myColor - The local player's color
 *  @param {COLOR} turnColor - The color whose turn it is
 */
export function updateTurnIndicator(elements, myColor, turnColor) {
  const turnElement = elements.turn;
  if (turnElement) {
    const isMyTurn = turnColor === myColor;
    turnElement.innerHTML = `
      <span class="turn-indicator">
        <span class="turn-dot ${turnColor}-turn"></span>
        ${turnColor === COLOR.white ? 'White' : 'Black'} to move${isMyTurn ? ' (your turn)' : ''}
      </span>
    `;
  }
};

/** Show game over message and update UI.
 *  @param {Object} elements - Cached DOM elements
 *  @param {string} result - The game result (e.g. '1-0', '0-1', '1/2-1/2')
 *  @param {string} reason - The reason for the game ending
 */
export function showGameOver(elements, result, reason) {
  const statusElement = elements.status;
  if (!statusElement) return;

  let message = 'Game over';
  if (result === '1-0') {
    message = `White wins by ${reason || ''}!`;
  } else if (result === '0-1') {
    message = `Black wins by ${reason || ''}!`;
  } else if (result === '1/2-1/2') {
    message = `Draw by ${reason || ''}!`;
  }

  statusElement.textContent = message;
  statusElement.className = 'status game-over';

  // Show rematch and new game buttons
  if (elements.newGameBtn) elements.newGameBtn.style.display = 'inline-block';
  if (elements.rematchBtn) elements.rematchBtn.style.display = 'inline-block';
  if (elements.pgnExportBtn) elements.pgnExportBtn.style.display = 'inline-block';
};

/** Update clock display.
 *  @param {Object} elements - Cached DOM elements
 *  @param {number} whiteTime - White clock time in seconds
 *  @param {number} blackTime - Black clock time in seconds
 *  @param {Function} formatTime - Time formatting function
 */
export function updateClockDisplay(elements, whiteTime, blackTime, formatTime) {
  if (elements.clockWhite) elements.clockWhite.textContent = formatTime(whiteTime);
  if (elements.clockBlack) elements.clockBlack.textContent = formatTime(blackTime);
};

/** Update PGN and FEN display.
 *  @param {Object} elements - Cached DOM elements
 *  @param {string} pgn - PGN string
 *  @param {string} fen - FEN string
 */
export function updatePGNFEN(elements, pgn, fen) {
  if (elements.pgn) elements.pgn.textContent = pgn;
  if (elements.fen) elements.fen.textContent = fen;
};

/** Update the full status display (turn, clock, check, PGN, FEN).
 *  @param {Object} deps - Dependencies { gameState, boardUI, soundManager, elements, formatTime }
 */
export function updateStatusFull(deps) {
  const { gameState, boardUI, soundManager, elements, formatTime } = deps;

  const turn = gameState.getTurnColor();
  const isMyTurn = turn === gameState.myColor;

  // Update turn indicator
  updateTurnIndicator(elements, gameState.myColor, turn);

  // Update clock display
  const time = gameState.getClockTime();
  updateClockDisplay(elements, time.white, time.black, formatTime);

  // Check for check
  if (gameState.isCheck()) {
    const turnIndicator = elements.turn.querySelector('.turn-indicator');
    if (turnIndicator) {
      turnIndicator.textContent += ' (Check!)';
    }
    // Highlight king in check
    const kingSquare = gameState.getKingSquare();
    if (kingSquare) {
      boardUI.highlightCheck(kingSquare);
    }
    // Play check sound
    soundManager.play('check');
  }

  // Update PGN and FEN
  updatePGNFEN(elements, gameState.getPGN(), gameState.getFEN());
}
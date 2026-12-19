/** Network UI callbacks - handles UI updates from network events.
 *  These callbacks are passed to NetworkManager to update the UI
 *  when network messages are received.
 */

import { COLOR, resultForWinner } from './constants.js';
import { formatTime } from './time-controls.js';

/** Create network UI callbacks.
 *  @param {Object} deps - Dependencies { gameState, boardUI, clock, elements, soundManager, moveListManager, updateStatus, updateSetupControls, persistGame, applyRemoteNewGame }
 *  @returns {Object} - The network UI callbacks object
 */
export function createNetworkUICallbacks(deps) {
  const { gameState, boardUI, clock, elements, soundManager, moveListManager, updateStatus, updateSetupControls, persistGame, applyRemoteNewGame } = deps;

  return {
    onStateLoad: () => {
      updateStatus();
      moveListManager.render();
      persistGame();
    },
    onMoveApplied: move => {
      updateStatus();
      moveListManager.render();
      persistGame();
    },
    onGameOver: (message, result, reason) => {
      elements.status.textContent = message;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      moveListManager.render();
      clock.stop();
      updateSetupControls();
      persistGame(result, reason);
    },
    onDrawOfferReceived: () => {
      elements.status.textContent = 'Opponent offers a draw!';
      elements.status.className = 'status draw-offer';
      elements.drawBtn.textContent = 'Accept Draw';
      elements.drawBtn.onclick = () => deps.acceptDraw();
    },
    onDrawResponse: accept => {
      elements.drawBtn.textContent = 'Offer Draw';
      elements.drawBtn.onclick = () => deps.offerDraw();

      if (accept) {
        elements.status.textContent = 'Draw agreed!';
        elements.status.className = 'status game-over';
        boardUI.disableMoveInput();
        elements.newGameBtn.style.display = 'inline-block';
        elements.rematchBtn.style.display = 'inline-block';
        elements.pgnExportBtn.style.display = 'inline-block';
        clock.stop();
        updateSetupControls();
        persistGame('1/2-1/2', 'draw');
      } else {
        elements.status.textContent = 'Draw offer declined';
        elements.status.className = 'status';
      }
    },
    onOpponentResign: winner => {
      const winnerText = winner === COLOR.white ? 'White' : 'Black';
      elements.status.textContent = `Opponent resigned. ${winnerText} wins!`;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      updateSetupControls();
      persistGame(resultForWinner(winner), 'resignation');
    },
    onClockState: (white, black) => {
      if (elements.clockWhite) elements.clockWhite.textContent = formatTime(white);
      if (elements.clockBlack) elements.clockBlack.textContent = formatTime(black);
    },
    onNewGame: data => applyRemoteNewGame(data),
    onDrawOffer: () => {
      elements.status.textContent = 'Draw offered...';
      elements.status.className = 'status draw-offer';
      elements.drawBtn.textContent = 'Cancel Offer';
      elements.drawBtn.onclick = () => deps.cancelDrawOffer();
    },
    onDrawCancel: () => {
      elements.status.textContent = 'Draw offer cancelled';
      elements.status.className = 'status';
      elements.drawBtn.textContent = 'Offer Draw';
      elements.drawBtn.onclick = () => deps.offerDraw();
    },
    onResign: winner => {
      const winnerText = winner === COLOR.white ? 'White' : 'Black';
      elements.status.textContent = `You resigned. ${winnerText} wins!`;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      clock.stop();
      updateSetupControls();
      persistGame(resultForWinner(winner), 'resignation');
    },
  };
}

/** Apply a NEW_GAME received from the opponent.
 *  @param {Object} deps - Dependencies { elements, resetGameState }
 *  @param {Object} data - The new game data from the opponent
 */
export function applyRemoteNewGame(deps, data) {
  const { elements, resetGameState, customMinutes } = deps;

  if (
    data.variant &&
    Array.from(elements.chessVariant.options).some(
      o => o.value === data.variant
    )
  ) {
    elements.chessVariant.value = data.variant;
  }
  if (
    data.timeControl &&
    Array.from(elements.timeControl.options).some(
      o => o.value === data.timeControl
    )
  ) {
    elements.timeControl.value = data.timeControl;
    if (data.timeControl === 'custom') {
      deps.customMinutes = Math.round(
        (Number.isFinite(data.base) ? data.base : 300) / 60
      );
    }
  }

  const base = Number.isFinite(data.base)
    ? data.base
    : Number.isFinite(data.white)
      ? data.white
      : 5 * 60;
  const increment = Number.isFinite(data.increment) ? data.increment : 0;
  const white = Number.isFinite(data.white) ? data.white : base;
  const black = Number.isFinite(data.black) ? data.black : base;

  resetGameState({
    variant: data.variant || 'standard',
    timeControl: data.timeControl || '1+0',
    base,
    increment,
    white,
    black,
    unlimited: data.unlimited === true,
  }, false);
}
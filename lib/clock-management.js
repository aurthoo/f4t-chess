/** Clock management: tick, time loss, reset, and display formatting.
 *  These functions operate on the local Clock class and game state.
 *  Clock time is stored in seconds using app colors ('white' | 'black').
 */

import { Clock } from './clock.js';
import { COLOR, colorFromTurn } from './constants.js';
import { formatTime, getUnlimitedSentinel } from './time-controls.js';

/** Set up clock callbacks for tick and time loss events.
 *  @param {Clock} clock - The chess clock instance
 *  @param {Function} onTickCallback - Called after every tick/increment
 *  @param {Function} onTimeLossCallback - Called when the side to move runs out of time
 */
export function setupClockCallbacks(clock, onTickCallback, onTimeLossCallback) {
  if (typeof clock.onTick === 'function') {
    clock.onTick(onTickCallback);
  }
  if (typeof clock.onTimeLoss === 'function') {
    clock.onTimeLoss(onTimeLossCallback);
  }
}

/** Handle a clock tick (decrement the side to move, check for time loss).
 *  @param {Clock} clock - The chess clock instance
 *  @param {Chess} game - The chess.js game instance
 *  @returns {{timedOut: boolean, winner: COLOR|undefined, unlimited: boolean}} - Result of the tick
 */
export function tickClock(clock, game) {
  if (!clock.isRunning || clock.paused || !game) return null;

  // Check unlimited time first
  if (clock.unlimited) {
    // In unlimited mode, just notify without decrementing
    if (typeof clock.notifyTick === 'function') {
      clock.notifyTick(clock.getTime());
    }
    return { timedOut: false, unlimited: true, winner: undefined };
  }

  // Decrement the side to move
  const player = colorFromTurn(game.turn());
  const currentTime = clock.getTime()[player] - 1;
  clock.setTime(player, Math.max(0, currentTime));

  // Notify UI of the tick
  if (typeof clock.notifyTick === 'function') {
    clock.notifyTick(clock.getTime());
  }

  // Check for time loss
  if (clock.getTime()[player] <= 0) {
    clock.stop();
    // Notify time loss callback
    if (typeof clock.onTimeLoss === 'function') {
      clock.onTimeLoss(player);
    }
    const winner = player === COLOR.white ? COLOR.black : COLOR.white;
    return { timedOut: true, winner, unlimited: false };
  }

  return { timedOut: false, unlimited: false, winner: undefined };
}

/** Reset the clock to a new time control.
 *  @param {Clock} clock - The chess clock instance
 *  @param {number} white - White clock time in seconds
 *  @param {number} black - Black clock time in seconds
 *  @param {number} increment - Per-move increment in seconds
 *  @param {boolean} unlimited - Whether the game has unlimited time
 */
export function resetClock(clock, white, black, increment = 0, unlimited = false) {
  const setUnlimited = clock.setUnlimited ? clock.setUnlimited : () => {};
  const setTime = clock.setTime ? clock.setTime : (() => {});
  const setIncrement = clock.setIncrement ? clock.setIncrement : () => {};

  setUnlimited(unlimited);
  setTime(white, black);
  setIncrement(increment);

  // Ensure clocks don't go negative
  const currentTime = clock.getTime ? clock.getTime() : { white, black };
  if (currentTime.white < 0) currentTime.white = 0;
  if (currentTime.black < 0) currentTime.black = 0;

  return currentTime;
}

/** Add increment to the player who just moved.
 *  @param {Clock} clock - The chess clock instance
 *  @param {COLOR} playerColor - The color of the player who moved
 *  @returns {boolean} - Whether increment was applied
 */
export function addIncrement(clock, playerColor) {
  const normalizeColor = color => {
    if (color === COLOR.white || color === 'w') return COLOR.white;
    if (color === COLOR.black || color === 'b') return COLOR.black;
    return null;
  };

  const color = normalizeColor(playerColor);
  if (!color || clock.getIncrement() <= 0) return false;

  const increment = clock.getIncrement();
  // Access clock time directly
  const currentTime = clock.getTime ? clock.getTime() : { white: 0, black: 0 };
  if (color === COLOR.white) {
    currentTime.white += increment;
  } else if (color === COLOR.black) {
    currentTime.black += increment;
  }

  // Update clock state
  if (clock.setTime) {
    clock.setTime(currentTime.white, currentTime.black);
  }

  if (typeof clock.notifyTick === 'function') {
    clock.notifyTick(currentTime);
  }

  return true;
}

/** Format display time from clock state.
 *  @param {number} whiteTime - White clock time in seconds
 *  @param {number} blackTime - Black clock time in seconds
 *  @returns {{white: string, black: string}} - Formatted time strings
 */
export function formatClockDisplay(whiteTime, blackTime) {
  return {
    white: formatTime(whiteTime),
    black: formatTime(blackTime),
  };
}

/** Create a clock tick handler that updates game state and UI.
 *  @param {Object} deps - Dependencies { gameState, clock, elements, networkManager, Free4TalkClient }
 *  @returns {Function} - The tick handler function
 */
export function createClockTickHandler(deps) {
  const { gameState, clock, elements, networkManager, Free4TalkClient } = deps;

  return function onClockTick(whiteTime, blackTime) {
    gameState.setClockTime(whiteTime, blackTime);
    if (elements.clockWhite) elements.clockWhite.textContent = formatTime(whiteTime);
    if (elements.clockBlack) elements.clockBlack.textContent = formatTime(blackTime);

    // The owner is the clock authority; keep the opponent aligned.
    if (Free4TalkClient.isOwner()) {
      networkManager.sendClockState(whiteTime, blackTime, clock.isPaused());
    }
  };
}

/** Create a time loss handler.
 *  @param {Object} deps - Dependencies { gameState, clock, boardUI, elements, networkManager, soundManager, Free4TalkClient, persistGame }
 *  @returns {Function} - The time loss handler function
 */
export function createTimeLossHandler(deps) {
  const { gameState, clock, boardUI, elements, networkManager, soundManager, Free4TalkClient, persistGame } = deps;

  return function onTimeLoss(winner) {
    const winnerText = winner === COLOR.white ? 'White' : 'Black';
    elements.status.textContent = `Time loss! ${winnerText} wins on time!`;
    elements.status.className = 'status game-over';
    boardUI.disableMoveInput();
    elements.newGameBtn.style.display = 'inline-block';
    elements.rematchBtn.style.display = 'inline-block';
    elements.pgnExportBtn.style.display = 'inline-block';

    gameState.gameOver = true;
    clock.stop();

    persistGame(winner === COLOR.white ? '1-0' : '0-1', 'time loss');

    // The owner broadcasts the authoritative result; the guest shows the
    // local timeout and will receive the same game-over message.
    if (Free4TalkClient.isOwner()) {
      networkManager.broadcastGameOver(winner === COLOR.white ? '1-0' : '0-1', 'time loss');
    }
  };
}
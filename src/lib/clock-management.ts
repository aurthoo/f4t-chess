/** Clock management: tick, time loss, reset, and display formatting.
 *
 * These functions operate on the local Clock class and game state.
 * Clock time is stored in seconds using app colors ('white' | 'black').
 */

import type { ClockLike } from '../types/deps.js';
import { COLOR, colorFromTurn } from './constants.js';
import { formatTime } from './time-controls.js';

/** Set up clock callbacks for tick and time loss events.
 *  @param clock - The chess clock instance
 *  @param onTickCallback - Called after every tick/increment
 *  @param onTimeLossCallback - Called when the side to move runs out of time
 */
export function setupClockCallbacks(
  clock: ClockLike,
  onTickCallback: (white: number, black: number) => void,
  onTimeLossCallback: (winner: string) => void
): void {
  clock.onTick(onTickCallback);
  clock.onTimeLoss(onTimeLossCallback);
}

/** Handle a clock tick (decrement the side to move, check for time loss).
 *  @param clock - The chess clock instance
 *  @param game - The chess.js game instance
 *  @returns Result of the tick
 */
export function tickClock(
  clock: ClockLike,
  game: { turn(): string | null }
): { timedOut: boolean; winner?: string; unlimited: boolean } | null {
  if (!clock.isRunning || clock.paused || !game) return null;

  // Check unlimited time first
  if (clock.unlimited) {
    clock.notifyTick();
    return { timedOut: false, unlimited: true, winner: undefined };
  }

  // Decrement the side to move
  const player = colorFromTurn(game.turn());
  const color = player as 'white' | 'black';
  const times = clock.getTime();
  times[color] = Math.max(0, times[color] - 1);
  clock.setTime(times.white, times.black);

  // Notify UI of the tick
  clock.notifyTick();

  // Check for time loss
  if (times[color] <= 0) {
    clock.stop();
    clock.notifyTimeLoss(player);
    const winner = player === COLOR.white ? COLOR.black : COLOR.white;
    return { timedOut: true, winner, unlimited: false };
  }

  return { timedOut: false, unlimited: false, winner: undefined };
}

/** Reset the clock to a new time control.
 *  @param clock - The chess clock instance
 *  @param white - White clock time in seconds
 *  @param black - Black clock time in seconds
 *  @param increment - Per-move increment in seconds
 *  @param unlimited - Whether the game has unlimited time
 */
export function resetClock(
  clock: ClockLike,
  white: number,
  black: number,
  increment = 0,
  unlimited = false
): { white: number; black: number } {
  clock.setUnlimited(unlimited);
  clock.setTime(white, black);
  clock.setIncrement(increment);

  // Ensure clocks don't go negative
  const currentTime = clock.getTime();
  if (currentTime.white < 0) currentTime.white = 0;
  if (currentTime.black < 0) currentTime.black = 0;

  return currentTime;
}

/** Add increment to the player who just moved.
 *  @param clock - The chess clock instance
 *  @param playerColor - The color of the player who moved
 *  @returns Whether increment was applied
 */
export function addIncrement(clock: ClockLike, playerColor: string): boolean {
  const normalizeColor = (color: string): 'white' | 'black' | null => {
    if (color === COLOR.white || color === 'w') return COLOR.white;
    if (color === COLOR.black || color === 'b') return COLOR.black;
    return null;
  };

  const color = normalizeColor(playerColor);
  if (!color || clock.getIncrement() <= 0) return false;

  const increment = clock.getIncrement();
  const currentTime = clock.getTime();
  if (color === COLOR.white) {
    currentTime.white += increment;
  } else if (color === COLOR.black) {
    currentTime.black += increment;
  }

  clock.setTime(currentTime.white, currentTime.black);
  clock.notifyTick();

  return true;
}

/** Format display time from clock state.
 *  @param whiteTime - White clock time in seconds
 *  @param blackTime - Black clock time in seconds
 *  @returns Formatted time strings
 */
export function formatClockDisplay(
  whiteTime: number,
  blackTime: number
): { white: string; black: string } {
  return {
    white: formatTime(whiteTime),
    black: formatTime(blackTime),
  };
}

/** Create a clock tick handler that updates game state and UI.
 *  @param deps - Dependencies { gameState, clock, elements, networkManager, Free4TalkClient }
 *  @returns The tick handler function
 */
export function createClockTickHandler(deps: {
  gameState: { setClockTime(white: number, black: number): void };
  clock: { isPaused(): boolean };
  elements: { clockWhite?: HTMLElement; clockBlack?: HTMLElement };
  networkManager: { sendClockState(white: number, black: number, paused: boolean): void };
  Free4TalkClient: { isOwner(): boolean };
}): (whiteTime: number, blackTime: number) => void {
  const { gameState, clock, elements, networkManager, Free4TalkClient } = deps;

  return function onClockTick(whiteTime: number, blackTime: number): void {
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
 *  @param deps - Dependencies { gameState, clock, boardUI, elements, networkManager, Free4TalkClient, persistGame }
 *  @returns The time loss handler function
 */
export function createTimeLossHandler(deps: {
  gameState: { gameOver: boolean };
  clock: { stop(): void };
  boardUI: { disableMoveInput(): void };
  elements: {
    status: HTMLElement;
    newGameBtn: HTMLButtonElement;
    rematchBtn: HTMLButtonElement;
    pgnExportBtn: HTMLButtonElement;
  };
  networkManager: { broadcastGameOver(result: string, reason: string): void };
  Free4TalkClient: { isOwner(): boolean };
  persistGame: (result: string, reason: string) => void;
}): (winner: string) => void {
  const { gameState, clock, boardUI, elements, networkManager, Free4TalkClient, persistGame } = deps;

  return function onTimeLoss(winner: string): void {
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
      networkManager.broadcastGameOver(
        winner === COLOR.white ? '1-0' : '0-1',
        'time loss'
      );
    }
  };
}
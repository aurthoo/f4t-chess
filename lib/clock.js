/** Chess clock management */

import { COLOR } from './constants.js';

class Clock {
  constructor() {
    this.clockTime = { white: 5 * 60, black: 5 * 60 }; // seconds
    this.clockInterval = null;
    this.isRunning = false;
    this.clockIncrement = 0;
    this.onTickCallback = null;
    this.onTimeLossCallback = null;
  }

  /** Set initial clock time */
  setTime(white, black) {
    this.clockTime.white = white;
    this.clockTime.black = black;
  }

  /** Set clock increment (seconds) */
  setIncrement(increment) {
    this.clockIncrement = increment;
  }

  /** Get current clock time */
  getTime() {
    return { ...this.clockTime };
  }

  /** Register callback for clock tick */
  onTick(callback) {
    this.onTickCallback = callback;
  }

  /** Register callback for time loss */
  onTimeLoss(callback) {
    this.onTimeLossCallback = callback;
  }

  /** Start the clock */
  start(game) {
    if (this.isRunning) return;
    this.isRunning = true;

    this.clockInterval = setInterval(() => {
      // Decrement time for player whose turn it is NOT (their clock runs)
      const player = game.turn() === COLOR.white ? 'black' : 'white';
      this.clockTime[player] -= 1;

      // Update UI via callback
      if (this.onTickCallback) {
        this.onTickCallback(this.clockTime.white, this.clockTime.black);
      }

      // Check for time loss
      if (this.clockTime.white <= 0 || this.clockTime.black <= 0) {
        this.stop();
        const winner = this.clockTime.white <= 0 ? 'Black' : 'White';
        if (this.onTimeLossCallback) {
          this.onTimeLossCallback(winner);
        }
      }
    }, 1000);
  }

  /** Stop the clock */
  stop() {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
    this.isRunning = false;
  }

  /** Add increment to player's clock (called after a move) */
  addIncrement(playerColor) {
    if (this.clockIncrement > 0) {
      const player = playerColor === COLOR.white ? 'white' : 'black';
      this.clockTime[player] += this.clockIncrement;
      if (this.onTickCallback) {
        this.onTickCallback(this.clockTime.white, this.clockTime.black);
      }
    }
  }

  /** Check if clock is running */
  getIsRunning() {
    return this.isRunning;
  }

  /** Reset clock */
  reset() {
    this.stop();
    this.clockTime = { white: 5 * 60, black: 5 * 60 };
    this.clockIncrement = 0;
  }
}

/** Format time in mm:ss format */
export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Parse time control string (e.g., "5+3" -> { base: 300, increment: 3 }) */
export function parseTimeControl(timeControl) {
  if (timeControl === 'custom') return null;

  const parts = timeControl.split('+');
  if (parts.length === 2) {
    const baseMinutes = parseInt(parts[0], 10);
    const increment = parseInt(parts[1], 10);
    if (!isNaN(baseMinutes) && !isNaN(increment)) {
      return {
        base: baseMinutes * 60,
        increment,
      };
    }
  }
  return null;
}

export { Clock };

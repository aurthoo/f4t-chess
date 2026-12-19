/**
 * Chess clock management
 *
 * The clock stores time in seconds using app colors ('white' | 'black').
 * Chess.js turn codes ('w' | 'b') are normalized at the boundary so the
 * side to move is always the side whose clock runs.
 */

import {
  COLOR,
  colorFromTurn,
  normalizeColor,
} from './constants.js';
import type { ClockLike } from '../types/deps.js';

class Clock implements ClockLike {
  clockTime: { white: number; black: number };
  clockInterval: ReturnType<typeof setInterval> | null;
  isRunning: boolean;
  paused: boolean;
  stopped: boolean;
  clockIncrement: number;
  game: { turn(): string | null } | null;
  onTickCallback: ((white: number, black: number) => void) | null;
  onTimeLossCallback: ((winner: string) => void) | null;
  unlimited: boolean;

  constructor() {
    this.clockTime = { white: 5 * 60, black: 5 * 60 }; // seconds
    this.clockInterval = null;
    this.isRunning = false;
    this.paused = false;
    this.stopped = true;
    this.clockIncrement = 0;
    this.game = null;
    this.onTickCallback = null;
    this.onTimeLossCallback = null;
    this.unlimited = false;
  }

  /** Enable or disable unlimited time (no decrement, no time loss). */
  setUnlimited(unlimited: boolean): void {
    this.unlimited = !!unlimited;
  }

  /** Set the displayed times without starting, pausing, or resetting the interval. */
  setTime(white: number, black: number): void {
    this.clockTime.white = Math.max(0, white);
    this.clockTime.black = Math.max(0, black);
  }

  /** Set the per-move increment in seconds. */
  setIncrement(increment: number): void {
    this.clockIncrement = Math.max(0, Number(increment) || 0);
  }

  /** Get a copy of the current times. */
  getTime(): { white: number; black: number } {
    return { ...this.clockTime };
  }

  /** Get the current per-move increment. */
  getIncrement(): number {
    return this.clockIncrement;
  }

  /** Register a callback fired after every tick/increment. */
  onTick(callback: (white: number, black: number) => void): void {
    this.onTickCallback = callback;
  }

  /** Register a callback fired when the side to move runs out of time. */
  onTimeLoss(callback: (winner: string) => void): void {
    this.onTimeLossCallback = callback;
  }

  /** Start (or resume) the countdown for a game. */
  start(game: { turn(): string | null }): ClockLike {
    if (this.isRunning && !this.paused) return this;
    this.game = game;
    this.stopped = false;
    this.paused = false;
    this.isRunning = true;
    this.clockInterval = setInterval(() => this.tick(game), 1000);
    return this;
  }

  /** Stop the countdown and disarm it. */
  stop(): ClockLike {
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
    this.isRunning = false;
    this.paused = false;
    this.stopped = true;
    this.game = null;
    return this;
  }

  /** Pause the countdown without losing the armed game. */
  pause(): ClockLike {
    if (!this.isRunning || this.paused) return this;
    this.isRunning = false;
    this.paused = true;
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
    return this;
  }

  /** Resume a paused countdown. Does not start a stopped/reset clock. */
  resume(): ClockLike {
    if (this.paused && !this.stopped && this.game) {
      return this.start(this.game);
    }
    return this;
  }

  /** Reset to a new time control and disarm the clock. */
  reset(white: number, black: number, increment = 0): ClockLike {
    this.stop();
    this.clockTime.white = Math.max(0, white);
    this.clockTime.black = Math.max(0, black);
    this.clockIncrement = Math.max(0, Number(increment) || 0);
    this.stopped = true;
    return this;
  }

  /** Decrement the side to move and handle time loss. */
  tick(game: { turn(): string | null } = this.game!): { timedOut: boolean; winner?: string; unlimited?: boolean } | null {
    if (!this.isRunning || this.paused || !game) return null;

    if (this.unlimited) {
      this.notifyTick();
      return { timedOut: false, unlimited: true };
    }

    const player = colorFromTurn(game.turn());
    this.clockTime[player as 'white' | 'black'] = Math.max(0, this.clockTime[player as 'white' | 'black'] - 1);
    this.notifyTick();

    if (this.clockTime[player as 'white' | 'black'] <= 0) {
      const winner = player === COLOR.white ? COLOR.black : COLOR.white;
      this.stop();
      this.notifyTimeLoss(winner);
      return { timedOut: true, winner };
    }

    return { timedOut: false };
  }

  /** Add increment to the player who moved. */
  addIncrement(playerColor: string): boolean {
    const color = normalizeColor(playerColor);
    if (!color || this.clockIncrement <= 0) return false;

    this.clockTime[color as 'white' | 'black'] += this.clockIncrement;
    this.notifyTick();
    return true;
  }

  notifyTick(): void {
    if (this.onTickCallback) {
      this.onTickCallback(this.clockTime.white, this.clockTime.black);
    }
  }

  notifyTimeLoss(winner: string): void {
    if (this.onTimeLossCallback) {
      this.onTimeLossCallback(winner);
    }
  }

  /** Whether the clock is actively counting down. */
  getIsRunning(): boolean {
    return this.isRunning && !this.paused;
  }

  /** Whether a game is armed (started/paused) and not stopped/reset. */
  isArmed(): boolean {
    return !this.stopped;
  }

  isPaused(): boolean {
    return this.paused;
  }
}

/** Format time in mm:ss format */
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Parse time control string (e.g., "5+3" -> { base: 300, increment: 3 }) */
export function parseTimeControl(timeControl: string): { base: number; increment: number } | null {
  if (timeControl === 'custom' || timeControl === 'unlimited') return null;

  const [basePart, incrementPart] = timeControl.split('+');
  if (basePart !== undefined && incrementPart !== undefined) {
    const baseMinutes = parseInt(basePart, 10);
    const increment = parseInt(incrementPart, 10);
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
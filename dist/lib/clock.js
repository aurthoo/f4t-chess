/**
 * Chess clock management
 *
 * The clock stores time in seconds using app colors ('white' | 'black').
 * Chess.js turn codes ('w' | 'b') are normalized at the boundary so the
 * side to move is always the side whose clock runs.
 */
import { COLOR, colorFromTurn, normalizeColor, } from './constants.js';
class Clock {
    clockTime;
    clockInterval;
    isRunning;
    paused;
    stopped;
    clockIncrement;
    game;
    onTickCallback;
    onTimeLossCallback;
    unlimited;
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
    setUnlimited(unlimited) {
        this.unlimited = !!unlimited;
    }
    /** Set the displayed times without starting, pausing, or resetting the interval. */
    setTime(white, black) {
        this.clockTime.white = Math.max(0, white);
        this.clockTime.black = Math.max(0, black);
    }
    /** Set the per-move increment in seconds. */
    setIncrement(increment) {
        this.clockIncrement = Math.max(0, Number(increment) || 0);
    }
    /** Get a copy of the current times. */
    getTime() {
        return { ...this.clockTime };
    }
    /** Get the current per-move increment. */
    getIncrement() {
        return this.clockIncrement;
    }
    /** Register a callback fired after every tick/increment. */
    onTick(callback) {
        this.onTickCallback = callback;
    }
    /** Register a callback fired when the side to move runs out of time. */
    onTimeLoss(callback) {
        this.onTimeLossCallback = callback;
    }
    /** Start (or resume) the countdown for a game. */
    start(game) {
        if (this.isRunning && !this.paused)
            return this;
        this.game = game;
        this.stopped = false;
        this.paused = false;
        this.isRunning = true;
        this.clockInterval = setInterval(() => this.tick(game), 1000);
        return this;
    }
    /** Stop the countdown and disarm it. */
    stop() {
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
    pause() {
        if (!this.isRunning || this.paused)
            return this;
        this.isRunning = false;
        this.paused = true;
        if (this.clockInterval) {
            clearInterval(this.clockInterval);
            this.clockInterval = null;
        }
        return this;
    }
    /** Resume a paused countdown. Does not start a stopped/reset clock. */
    resume() {
        if (this.paused && !this.stopped && this.game) {
            return this.start(this.game);
        }
        return this;
    }
    /** Reset to a new time control and disarm the clock. */
    reset(white, black, increment = 0) {
        this.stop();
        this.clockTime.white = Math.max(0, white);
        this.clockTime.black = Math.max(0, black);
        this.clockIncrement = Math.max(0, Number(increment) || 0);
        this.stopped = true;
        return this;
    }
    /** Decrement the side to move and handle time loss. */
    tick(game = this.game) {
        if (!this.isRunning || this.paused || !game)
            return null;
        if (this.unlimited) {
            this.notifyTick();
            return { timedOut: false, unlimited: true };
        }
        const player = colorFromTurn(game.turn());
        this.clockTime[player] = Math.max(0, this.clockTime[player] - 1);
        this.notifyTick();
        if (this.clockTime[player] <= 0) {
            const winner = player === COLOR.white ? COLOR.black : COLOR.white;
            this.stop();
            this.notifyTimeLoss(winner);
            return { timedOut: true, winner };
        }
        return { timedOut: false };
    }
    /** Add increment to the player who moved. */
    addIncrement(playerColor) {
        const color = normalizeColor(playerColor);
        if (!color || this.clockIncrement <= 0)
            return false;
        this.clockTime[color] += this.clockIncrement;
        this.notifyTick();
        return true;
    }
    notifyTick() {
        if (this.onTickCallback) {
            this.onTickCallback(this.clockTime.white, this.clockTime.black);
        }
    }
    notifyTimeLoss(winner) {
        if (this.onTimeLossCallback) {
            this.onTimeLossCallback(winner);
        }
    }
    /** Whether the clock is actively counting down. */
    getIsRunning() {
        return this.isRunning && !this.paused;
    }
    /** Whether a game is armed (started/paused) and not stopped/reset. */
    isArmed() {
        return !this.stopped;
    }
    isPaused() {
        return this.paused;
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
    if (timeControl === 'custom' || timeControl === 'unlimited')
        return null;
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
//# sourceMappingURL=clock.js.map
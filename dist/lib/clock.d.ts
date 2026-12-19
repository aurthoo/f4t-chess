/**
 * Chess clock management
 *
 * The clock stores time in seconds using app colors ('white' | 'black').
 * Chess.js turn codes ('w' | 'b') are normalized at the boundary so the
 * side to move is always the side whose clock runs.
 */
import type { ClockLike } from '../types/deps.js';
declare class Clock implements ClockLike {
    clockTime: {
        white: number;
        black: number;
    };
    clockInterval: ReturnType<typeof setInterval> | null;
    isRunning: boolean;
    paused: boolean;
    stopped: boolean;
    clockIncrement: number;
    game: {
        turn(): string | null;
    } | null;
    onTickCallback: ((white: number, black: number) => void) | null;
    onTimeLossCallback: ((winner: string) => void) | null;
    unlimited: boolean;
    constructor();
    /** Enable or disable unlimited time (no decrement, no time loss). */
    setUnlimited(unlimited: boolean): void;
    /** Set the displayed times without starting, pausing, or resetting the interval. */
    setTime(white: number, black: number): void;
    /** Set the per-move increment in seconds. */
    setIncrement(increment: number): void;
    /** Get a copy of the current times. */
    getTime(): {
        white: number;
        black: number;
    };
    /** Get the current per-move increment. */
    getIncrement(): number;
    /** Register a callback fired after every tick/increment. */
    onTick(callback: (white: number, black: number) => void): void;
    /** Register a callback fired when the side to move runs out of time. */
    onTimeLoss(callback: (winner: string) => void): void;
    /** Start (or resume) the countdown for a game. */
    start(game: {
        turn(): string | null;
    }): ClockLike;
    /** Stop the countdown and disarm it. */
    stop(): ClockLike;
    /** Pause the countdown without losing the armed game. */
    pause(): ClockLike;
    /** Resume a paused countdown. Does not start a stopped/reset clock. */
    resume(): ClockLike;
    /** Reset to a new time control and disarm the clock. */
    reset(white: number, black: number, increment?: number): ClockLike;
    /** Decrement the side to move and handle time loss. */
    tick(game?: {
        turn(): string | null;
    }): {
        timedOut: boolean;
        winner?: string;
        unlimited?: boolean;
    } | null;
    /** Add increment to the player who moved. */
    addIncrement(playerColor: string): boolean;
    notifyTick(): void;
    notifyTimeLoss(winner: string): void;
    /** Whether the clock is actively counting down. */
    getIsRunning(): boolean;
    /** Whether a game is armed (started/paused) and not stopped/reset. */
    isArmed(): boolean;
    isPaused(): boolean;
}
/** Format time in mm:ss format */
export declare function formatTime(seconds: number): string;
/** Parse time control string (e.g., "5+3" -> { base: 300, increment: 3 }) */
export declare function parseTimeControl(timeControl: string): {
    base: number;
    increment: number;
} | null;
export { Clock };
//# sourceMappingURL=clock.d.ts.map
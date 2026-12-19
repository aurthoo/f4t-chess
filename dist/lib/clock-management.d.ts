/** Clock management: tick, time loss, reset, and display formatting.
 *
 * These functions operate on the local Clock class and game state.
 * Clock time is stored in seconds using app colors ('white' | 'black').
 */
import type { ClockLike } from '../types/deps.js';
/** Set up clock callbacks for tick and time loss events.
 *  @param clock - The chess clock instance
 *  @param onTickCallback - Called after every tick/increment
 *  @param onTimeLossCallback - Called when the side to move runs out of time
 */
export declare function setupClockCallbacks(clock: ClockLike, onTickCallback: (white: number, black: number) => void, onTimeLossCallback: (winner: string) => void): void;
/** Handle a clock tick (decrement the side to move, check for time loss).
 *  @param clock - The chess clock instance
 *  @param game - The chess.js game instance
 *  @returns Result of the tick
 */
export declare function tickClock(clock: ClockLike, game: {
    turn(): string | null;
}): {
    timedOut: boolean;
    winner?: string;
    unlimited: boolean;
} | null;
/** Reset the clock to a new time control.
 *  @param clock - The chess clock instance
 *  @param white - White clock time in seconds
 *  @param black - Black clock time in seconds
 *  @param increment - Per-move increment in seconds
 *  @param unlimited - Whether the game has unlimited time
 */
export declare function resetClock(clock: ClockLike, white: number, black: number, increment?: number, unlimited?: boolean): {
    white: number;
    black: number;
};
/** Add increment to the player who just moved.
 *  @param clock - The chess clock instance
 *  @param playerColor - The color of the player who moved
 *  @returns Whether increment was applied
 */
export declare function addIncrement(clock: ClockLike, playerColor: string): boolean;
/** Format display time from clock state.
 *  @param whiteTime - White clock time in seconds
 *  @param blackTime - Black clock time in seconds
 *  @returns Formatted time strings
 */
export declare function formatClockDisplay(whiteTime: number, blackTime: number): {
    white: string;
    black: string;
};
/** Create a clock tick handler that updates game state and UI.
 *  @param deps - Dependencies { gameState, clock, elements, networkManager, Free4TalkClient }
 *  @returns The tick handler function
 */
export declare function createClockTickHandler(deps: {
    gameState: {
        setClockTime(white: number, black: number): void;
    };
    clock: {
        isPaused(): boolean;
    };
    elements: {
        clockWhite?: HTMLElement;
        clockBlack?: HTMLElement;
    };
    networkManager: {
        sendClockState(white: number, black: number, paused: boolean): void;
    };
    Free4TalkClient: {
        isOwner(): boolean;
    };
}): (whiteTime: number, blackTime: number) => void;
/** Create a time loss handler.
 *  @param deps - Dependencies { gameState, clock, boardUI, elements, networkManager, Free4TalkClient, persistGame }
 *  @returns The time loss handler function
 */
export declare function createTimeLossHandler(deps: {
    gameState: {
        gameOver: boolean;
    };
    clock: {
        stop(): void;
    };
    boardUI: {
        disableMoveInput(): void;
    };
    elements: {
        status: HTMLElement;
        newGameBtn: HTMLButtonElement;
        rematchBtn: HTMLButtonElement;
        pgnExportBtn: HTMLButtonElement;
    };
    networkManager: {
        broadcastGameOver(result: string, reason: string): void;
    };
    Free4TalkClient: {
        isOwner(): boolean;
    };
    persistGame: (result: string, reason: string) => void;
}): (winner: string) => void;
//# sourceMappingURL=clock-management.d.ts.map
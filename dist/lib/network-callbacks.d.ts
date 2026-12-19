/** Network UI callbacks - handles UI updates from network events.
 *
 * These callbacks are passed to NetworkManager to update the UI
 * when network messages are received.
 */
import type { ChessMove, NewGameData } from '../types/deps.js';
/** Create network UI callbacks.
 *  @param deps - Dependencies { gameState, boardUI, clock, elements, soundManager, moveListManager, updateStatus, updateSetupControls, persistGame, applyRemoteNewGame }
 *  @returns The network UI callbacks object
 */
export declare function createNetworkUICallbacks(deps: {
    gameState: {
        gameOver: boolean;
    };
    boardUI: {
        disableMoveInput(): void;
    };
    clock: {
        stop(): void;
    };
    elements: {
        status: HTMLElement;
        drawBtn: HTMLButtonElement;
        newGameBtn: HTMLButtonElement;
        rematchBtn: HTMLButtonElement;
        pgnExportBtn: HTMLButtonElement;
        clockWhite?: HTMLElement;
        clockBlack?: HTMLElement;
    };
    soundManager: {
        setMuted(muted: boolean): void;
    };
    moveListManager: {
        render(): void;
    };
    updateStatus: (message?: string, className?: string) => void;
    updateSetupControls: () => void;
    persistGame: (result?: string, reason?: string) => void;
    applyRemoteNewGame: (data: NewGameData) => void;
    acceptDraw: () => void;
    offerDraw: () => void;
    cancelDrawOffer: () => void;
}): {
    onStateLoad: () => void;
    onMoveApplied: (move: ChessMove) => void;
    onGameOver: (message: string, result: string, reason: string) => void;
    onDrawOfferReceived: () => void;
    onDrawResponse: (accept: boolean) => void;
    onOpponentResign: (winner: string) => void;
    onClockState: (white: number, black: number, paused?: boolean) => void;
    onNewGame: (data: NewGameData) => void;
    onDrawOffer: () => void;
    onDrawCancel: () => void;
    onResign: (winner: string) => void;
};
/** Apply a NEW_GAME received from the opponent.
 *  @param deps - Dependencies { elements, resetGameState, customMinutes }
 *  @param data - The new game data from the opponent
 */
export declare function applyRemoteNewGame(deps: {
    elements: {
        chessVariant: HTMLSelectElement;
        timeControl: HTMLSelectElement;
    };
    resetGameState: (config: NewGameData, announce?: boolean) => void;
    customMinutes: number | null;
}, data: NewGameData): void;
//# sourceMappingURL=network-callbacks.d.ts.map
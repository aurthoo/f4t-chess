/** UI setup functions - DOM element caching, status updates, and UI helpers */
import type { Elements } from '../types/deps.js';
/** Cache references to all DOM elements used by the app. */
export declare function cacheElements(elements: Elements): void;
/** Update the status display. */
export declare function updateStatus(message?: string, className?: string): void;
/** Update player indicator UI. */
/** Update the turn indicator element. */
export declare function updateTurnIndicator(elements: Elements, myColor: string | null, turnColor: string | null): void;
/** Update setup controls enabled/disabled state. */
export declare function updateSetupControls(elements: Elements, isSpectator: boolean, inProgress: boolean, gameOver: boolean, canUndo: boolean, canRedo: boolean): void;
/** Full status update combining game state, clock, turn info, and PGN/FEN. */
export declare function updateStatusFull(deps: {
    gameState: {
        getTurnColor: () => string | null;
        myColor: string | null;
        isSpectator: boolean;
        gameOver: boolean;
        clockTime: {
            white: number;
            black: number;
        };
        isCheck: () => boolean;
        getKingSquare: () => string | null;
        getClockTime: () => {
            white: number;
            black: number;
        };
        getPGN: () => string;
        getFEN: () => string;
    };
    boardUI: {
        highlightCheck: (kingSquare: string) => void;
    };
    soundManager: {
        play: (type: string) => void;
    };
    elements: Elements;
    formatTime: (seconds: number) => string;
}): void;
/** Show game over message and update UI. */
export declare function showGameOver(elements: Elements, result: string, reason: string): void;
/** Update clock display. */
export declare function updateClockDisplay(elements: {
    clockWhite: HTMLElement;
    clockBlack: HTMLElement;
}, whiteTime: number, blackTime: number, formatTime: (seconds: number) => string): void;
/** Update PGN and FEN display. */
export declare function updatePGNFEN(elements: Elements, pgn: string, fen: string): void;
//# sourceMappingURL=ui-setup.d.ts.map
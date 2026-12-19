/** Game management: new game, rematch, undo/redo, and persistence.
 *
 * These functions operate on the local game state, board, and clock.
 * They are NOT synced to the opponent unless explicitly called from
 * the network layer (e.g. sendNewGame broadcast).
 */
import type { Deps, GameStateLike, ClockLike, BoardUILike, NetworkManagerLike, MoveListManagerLike, UndoRedoLike, Elements, CurrentSettings, TimeControlSettings } from '../types/deps.js';
interface GameManagementDeps {
    undoRedo: UndoRedoLike;
    boardUI: BoardUILike;
    clock: ClockLike;
    gameState: GameStateLike;
    networkManager: NetworkManagerLike;
    elements: Elements;
    moveListManager: MoveListManagerLike;
    updateStatus: (message?: string, className?: string) => void;
    updateSetupControls: () => void;
    persistGame: (result?: string, reason?: string) => void;
    offerDraw: () => void;
    readTimeControlSettings: (elements: Elements, customMinutes?: number) => TimeControlSettings;
}
/** Reset the game to initial state with given time control.
 */
export declare function resetGameState(deps: GameManagementDeps, clock: ClockLike, gameState: GameStateLike, white: number, black: number, increment?: number, unlimited?: boolean): void;
/** Apply a new game locally and optionally broadcast the setup.
 */
export declare function applyNewGameState(deps: Deps, config: {
    variant?: string;
    timeControl?: string;
    base?: number;
    increment?: number;
    white?: number;
    black?: number;
    announce?: boolean;
    unlimited?: boolean;
}): void;
/** Start a new game with the current selector settings.
 *  Reads the current time control from the DOM and applies it.
 */
export declare function newGame(deps: GameManagementDeps): void;
/** Queue a new game until the board is ready (late NEW_GAME messages). */
export declare function queueNewGame(deps: {
    boardUI: {
        getBoard(): unknown;
    };
    applyNewGameState?: (config: unknown) => void;
}, config: unknown, announce?: boolean): void;
/** Offer a draw to the opponent. */
export declare function offerDraw(deps: {
    gameState: {
        gameOver: boolean;
    };
    networkManager: NetworkManagerLike;
}): void;
/** Cancel a draw offer. */
export declare function cancelDrawOffer(deps: {
    gameState: {
        gameOver: boolean;
    };
    networkManager: NetworkManagerLike;
}): void;
/** Accept a draw offer. */
export declare function acceptDraw(deps: {
    networkManager: NetworkManagerLike;
}): void;
/** Resign the game. */
export declare function resign(deps: {
    networkManager: NetworkManagerLike;
}): void;
/** Export the current game as PGN. */
export declare function exportPGN(deps: {
    gameState: {
        getPGN(): string;
    };
}): void;
/** Undo the last move on the local board view (local-only, not synced). */
export declare function undoMove(deps: {
    gameState: {
        getFEN(): string;
    };
    boardUI: {
        setPosition(fen: string, animate?: boolean): void;
        clearHighlights(): void;
    };
    moveListManager: {
        render(): void;
    };
    updateStatus: () => void;
    updateSetupControls: () => void;
    undoRedo: UndoRedoLike;
}): void;
/** Redo the last undone move on the local board view (local-only, not synced). */
export declare function redoMove(deps: {
    gameState: {
        getFEN(): string;
    };
    boardUI: {
        setPosition(fen: string, animate?: boolean): void;
        clearHighlights(): void;
    };
    moveListManager: {
        render(): void;
    };
    updateStatus: () => void;
    updateSetupControls: () => void;
    undoRedo: UndoRedoLike;
}): void;
/** Build the settings needed by the persistence snapshot. */
export declare function currentSettings(deps: {
    gameState: {
        chessVariant: string;
    };
    readTimeControlSettings: (elements: Elements, customMinutes?: number) => TimeControlSettings;
    elements: Elements;
}): CurrentSettings;
/** Save the current position, clocks, sequence, and settings. */
export declare function persistGame(deps: Deps, result?: string | null, reason?: string | null): void;
export {};
//# sourceMappingURL=game-management.d.ts.map
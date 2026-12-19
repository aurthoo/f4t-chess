/** Free4Talk event handlers - handles all Free4Talk protocol events.
 *
 * This module sets up all the event listeners for the Free4Talk client.
 */
import type { GameStateLike, BoardUILike, ClockLike, NetworkManagerLike, SoundManagerLike, MatchControllerLike, Elements, MoveInputHandler, Snapshot } from '../types/deps.js';
interface Free4TalkHandlerDeps {
    gameState: GameStateLike;
    boardUI: BoardUILike;
    clock: ClockLike;
    networkManager: NetworkManagerLike;
    soundManager: SoundManagerLike;
    elements: Elements;
    moveListManager: {
        render(): void;
    };
    undoRedo: {
        reset(): void;
    };
    handleMoveInput: MoveInputHandler;
    updateStatus: (message?: string, className?: string) => void;
    updateSetupControls: () => void;
    applyNewGameState: (config: Record<string, unknown>, announce?: boolean) => void;
    newGame: () => void;
    restorePersistedGame: (snapshot: Snapshot) => boolean;
    loadSnapshot: (storage?: Storage) => Snapshot | null;
    persistGame: (result?: string, reason?: string) => void;
    onClockTick: (white: number, black: number) => void;
    onTimeLoss: (winner: string) => void;
    lastTimeControl: string | null;
    customMinutes: number | null;
    matchController: MatchControllerLike;
}
/** Set up all Free4Talk event handlers.
 *  @param deps - Dependencies containing all app modules and state
 */
export declare function setupFree4TalkHandlers(deps: Free4TalkHandlerDeps): void;
export {};
//# sourceMappingURL=free4talk-handler.d.ts.map
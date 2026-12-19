/** Game restoration from persisted snapshot.
 *
 * Handles restoring a game from sessionStorage snapshot.
 */
import type { GameStateLike, ClockLike, BoardUILike, MoveListManagerLike, UndoRedoLike, Elements, Snapshot } from '../types/deps.js';
interface GameRestoreDeps {
    gameState: GameStateLike;
    clock: ClockLike;
    boardUI: BoardUILike;
    elements: Elements;
    moveListManager: MoveListManagerLike;
    undoRedo: UndoRedoLike;
    updateStatus: (message?: string, className?: string) => void;
    updateSetupControls: () => void;
}
/** Restore a snapshot into the live game, board, clock, and UI.
 *  @param deps - Dependencies
 *  @param snapshot - The persisted snapshot
 *  @returns Whether restoration was successful
 */
export declare function restorePersistedGame(deps: GameRestoreDeps, snapshot: Snapshot): boolean;
export {};
//# sourceMappingURL=game-restore.d.ts.map
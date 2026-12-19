/** Undo/redo for the local board view.
 *
 * Local-only: reverts the local GameState to a previous position. It does not
 * send anything over the Free4Talk protocol and does not synchronize with the
 * opponent. Clock times and move history are snapshotted alongside the FEN so
 * the board, clock, and move list can all be restored.
 *
 * Every move (local or opponent) is captured by wrapping GameState.makeMove
 * and GameState.applyOpponentMove, so no network-layer changes are needed.
 */
import type { GameStateLike, SnapshotMove } from '../types/deps.js';
interface UndoRedoOptions {
    maxDepth?: number;
}
interface PositionSnapshot {
    fen: string;
    moves: SnapshotMove[];
    white: number;
    black: number;
}
export declare class UndoRedo {
    gameState: GameStateLike;
    maxDepth: number;
    undoStack: PositionSnapshot[];
    redoStack: PositionSnapshot[];
    onChange: (() => void) | null;
    private _recording;
    constructor(gameState: GameStateLike, options?: UndoRedoOptions);
    /** Build a snapshot of the current restorable state. */
    private _snapshot;
    /** Push the current state onto the undo stack and clear the redo stack. */
    private _pushSnapshot;
    /** Record the state before a move is applied. */
    private _preMove;
    private _notify;
    /** Whether an undo is available. */
    canUndo(): boolean;
    /** Whether a redo is available. */
    canRedo(): boolean;
    /** Revert to the previous position. Returns false if nothing to undo. */
    undo(): boolean;
    /** Re-apply the last undone position. Returns false if nothing to redo. */
    redo(): boolean;
    /** Clear both stacks (call when starting or restoring a game). */
    reset(): void;
}
export {};
//# sourceMappingURL=undo-redo.d.ts.map
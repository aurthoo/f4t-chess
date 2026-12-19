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
export class UndoRedo {
    gameState;
    maxDepth;
    undoStack;
    redoStack;
    onChange;
    _recording;
    constructor(gameState, options = {}) {
        this.gameState = gameState;
        this.maxDepth = options.maxDepth ?? 50;
        this.undoStack = [];
        this.redoStack = [];
        this.onChange = null;
        this._recording = true;
        const originalMakeMove = this.gameState.makeMove.bind(this.gameState);
        const originalApplyOpponentMove = this.gameState.applyOpponentMove.bind(this.gameState);
        this.gameState.makeMove = (moveData) => {
            this._preMove();
            return originalMakeMove(moveData);
        };
        this.gameState.applyOpponentMove = (moveData) => {
            this._preMove();
            return originalApplyOpponentMove(moveData);
        };
    }
    /** Build a snapshot of the current restorable state. */
    _snapshot() {
        const { white, black } = this.gameState.getClockTime();
        return {
            fen: this.gameState.getFEN(),
            moves: this.gameState
                .getHistory({ verbose: true })
                .map((move) => ({
                from: move.from,
                to: move.to,
                promotion: move.promotion ?? null,
            })),
            white,
            black,
        };
    }
    /** Push the current state onto the undo stack and clear the redo stack. */
    _pushSnapshot() {
        if (!this._recording)
            return;
        this.undoStack.push(this._snapshot());
        if (this.undoStack.length > this.maxDepth) {
            this.undoStack.shift();
        }
        this.redoStack = [];
        this._notify();
    }
    /** Record the state before a move is applied. */
    _preMove() {
        this._pushSnapshot();
    }
    _notify() {
        if (this.onChange)
            this.onChange();
    }
    /** Whether an undo is available. */
    canUndo() {
        return this.undoStack.length > 0;
    }
    /** Whether a redo is available. */
    canRedo() {
        return this.redoStack.length > 0;
    }
    /** Revert to the previous position. Returns false if nothing to undo. */
    undo() {
        if (!this.canUndo())
            return false;
        this._recording = false;
        try {
            // The position we are leaving goes onto the redo stack.
            this.redoStack.push(this._snapshot());
            const target = this.undoStack.pop();
            if (!target)
                return false;
            // loadFEN clears chess.js history, so replay moves to restore the
            // move list as well as the board position.
            this.gameState.replayMoves(target.moves);
            this.gameState.setClockTime(target.white, target.black);
            this.gameState.gameOver = this.gameState.isGameOver();
            this.gameState.pendingDrawOffer = false;
        }
        finally {
            this._recording = true;
        }
        this._notify();
        return true;
    }
    /** Re-apply the last undone position. Returns false if nothing to redo. */
    redo() {
        if (!this.canRedo())
            return false;
        this._recording = false;
        try {
            this.undoStack.push(this._snapshot());
            const target = this.redoStack.pop();
            if (!target)
                return false;
            this.gameState.replayMoves(target.moves);
            this.gameState.setClockTime(target.white, target.black);
            this.gameState.gameOver = this.gameState.isGameOver();
            this.gameState.pendingDrawOffer = false;
        }
        finally {
            this._recording = true;
        }
        this._notify();
        return true;
    }
    /** Clear both stacks (call when starting or restoring a game). */
    reset() {
        this.undoStack = [];
        this.redoStack = [];
        this._recording = true;
        this._notify();
    }
}
//# sourceMappingURL=undo-redo.js.map
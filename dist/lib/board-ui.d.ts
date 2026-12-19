/** Board UI management - cm-chessboard initialization, rendering, highlights */
import type { BoardUILike } from '../types/deps.js';
type CMBChessboardInstance = any;
declare class BoardUI implements BoardUILike {
    board: CMBChessboardInstance | null;
    moveInputHandler: ((event: any) => boolean) | null;
    moveInputEnabled: boolean;
    orientation: string;
    _projectionQueue: Promise<void>;
    _latestProjection: {
        ticket: number;
        fen: string;
        lastMove: {
            from: string;
            to: string;
        } | null;
        animate: boolean;
    } | null;
    constructor();
    /** Initialize the chessboard */
    init(containerId: string, orientation: string, moveInputHandler: (event: any) => boolean): Promise<CMBChessboardInstance>;
    /** Handle move input from user */
    handleMoveInput(event: any): boolean;
    /** Clear all board highlights */
    clearHighlights(): void;
    /** Highlight the last move */
    highlightLastMove(from: string, to: string): void;
    /** Show legal moves for selected piece */
    showLegalMoves(square: string, game: any): void;
    /** Highlight king in check */
    highlightCheck(kingSquare: string): void;
    /** Set board position */
    setPosition(fen: string, animate?: boolean): void;
    /** Get board instance */
    getBoard(): CMBChessboardInstance | null;
    /** Enable move input */
    enableMoveInput(): void;
    /** Disable move input */
    disableMoveInput(): void;
    /** Set a move input guard function that gates whether moves are allowed. */
    setMoveInputGuard(guard: () => boolean): void;
    /** Check the move input guard before allowing a move. */
    checkMoveInputGuard(): boolean;
    private _moveInputGuard;
    /** Project a position onto the board (used for sync/restore). */
    projectPosition(fen: string, lastMove: {
        from: string;
        to: string;
    } | null, options?: {
        animate?: boolean;
    }): Promise<void>;
    setOrientation(color: string): void;
}
export { BoardUI };
//# sourceMappingURL=board-ui.d.ts.map
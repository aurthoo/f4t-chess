/** Core game state management */
import { Chess } from 'chess.js';
import type { GameStateLike, ChessMove } from '../types/deps.js';
declare class GameState implements GameStateLike {
    game: typeof Chess;
    chessVariant: string;
    gameOver: boolean;
    pendingDrawOffer: boolean;
    moveSequence: number;
    lastAcknowledgedSequence: number;
    myColor: string | null;
    isSpectator: boolean;
    clockTime: {
        white: number;
        black: number;
    };
    clockIncrement: number;
    checkCounts: {
        white: number;
        black: number;
    };
    constructor();
    /** Reset game to initial state */
    reset(): void;
    /** Replay a list of moves from the initial position, restoring history.
     * Used by undo/redo to restore the move list after a FEN load clears it.
     */
    replayMoves(moves: {
        from: string;
        to: string;
        promotion: string | null;
    }[]): void;
    /** Initialize chess.js with selected variant */
    initializeVariant(variant: string): string;
    /** Get starting FEN for current variant */
    getStartFEN(): string;
    /** Make a move and return move object */
    makeMove(moveData: {
        from: string;
        to: string;
        promotion?: string;
    }): ChessMove | null;
    /** Apply opponent's move */
    applyOpponentMove(moveData: {
        from: string;
        to: string;
        promotion?: string;
    }): ChessMove | null;
    /** Track variant-specific state (three-check counts). */
    updateVariantState(move: ChessMove | null): void;
    /** Load position from FEN */
    loadFEN(fen: string): boolean;
    /** Get current FEN */
    getFEN(): string;
    /** Get current PGN */
    getPGN(): string;
    /** Get whose turn it is (chess.js code: 'w' | 'b') */
    getTurn(): string | null;
    /** Get whose turn it is as an app color ('white' | 'black') */
    getTurnColor(): string | null;
    /** Whether the local player can move right now. */
    canMove(): boolean;
    /** Check if game is over */
    isGameOver(): boolean;
    /** Did the last move move a king to the opponent's back rank? */
    kingReachedLastRank(move: ChessMove): boolean;
    /** Get game over details */
    getGameOverDetails(): {
        result: string;
        reason: string;
    } | null;
    /** Get move history */
    getHistory(options?: {}): ChessMove[];
    /** Build the canonical match snapshot used for authoritative synchronization. */
    createMatchSnapshot(matchState?: string, clocks?: {
        white?: number;
        black?: number;
    }, sequence?: number): Record<string, unknown>;
    /** Fully project an authoritative match snapshot. */
    applyMatchSnapshot(snapshot: unknown): boolean;
    /** Load PGN */
    loadPgn(pgn: string): void;
    /** Check if in check */
    isCheck(): boolean;
    /** Get king square for side to move */
    getKingSquare(): string | null;
    /** Increment move sequence */
    incrementSequence(): number;
    /** Get current sequence */
    getSequence(): number;
    /** Update acknowledged sequence */
    updateAcknowledgedSequence(seq: number): void;
    /** Get acknowledged sequence */
    getAcknowledgedSequence(): number;
    /** Set clock time */
    setClockTime(white: number, black: number): void;
    /** Get clock time */
    getClockTime(): {
        white: number;
        black: number;
    };
    /** Decrement clock for current player */
    decrementClock(): number;
    /** Set clock increment */
    setClockIncrement(increment: number): void;
    /** Get clock increment */
    getClockIncrement(): number;
    /** Check for time loss */
    checkTimeLoss(): {
        winner: string;
        reason: string;
    } | null;
}
export { GameState };
//# sourceMappingURL=game-state.d.ts.map
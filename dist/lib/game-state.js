/** Core game state management */
import { Chess } from 'chess.js';
import { CHESS_VARIANTS, COLOR, DEFAULT_CLOCK_TIME, colorFromTurn, resultForWinner, } from './constants.js';
class GameState {
    game;
    chessVariant;
    gameOver;
    pendingDrawOffer;
    moveSequence;
    lastAcknowledgedSequence;
    myColor;
    isSpectator;
    clockTime;
    clockIncrement;
    checkCounts;
    constructor() {
        this.game = new Chess();
        this.chessVariant = CHESS_VARIANTS.standard;
        this.gameOver = false;
        this.pendingDrawOffer = false;
        this.moveSequence = 0;
        this.lastAcknowledgedSequence = 0;
        this.myColor = COLOR.white;
        this.isSpectator = false;
        this.clockTime = { white: DEFAULT_CLOCK_TIME, black: DEFAULT_CLOCK_TIME };
        this.clockIncrement = 0;
        this.checkCounts = { white: 0, black: 0 };
    }
    /** Reset game to initial state */
    reset() {
        this.game.reset();
        this.gameOver = false;
        this.pendingDrawOffer = false;
        this.moveSequence = 0;
        this.lastAcknowledgedSequence = 0;
        this.clockTime = { white: DEFAULT_CLOCK_TIME, black: DEFAULT_CLOCK_TIME };
        this.clockIncrement = 0;
        this.checkCounts = { white: 0, black: 0 };
    }
    /** Replay a list of moves from the initial position, restoring history.
     * Used by undo/redo to restore the move list after a FEN load clears it.
     */
    replayMoves(moves) {
        this.reset();
        for (const move of moves) {
            const applied = this.game.move({
                from: move.from,
                to: move.to,
                promotion: move.promotion,
            });
            if (applied)
                this.updateVariantState(applied);
        }
        this.gameOver = this.isGameOver();
        this.pendingDrawOffer = false;
    }
    /** Initialize chess.js with selected variant */
    initializeVariant(variant) {
        this.chessVariant = variant;
        // chess.js 1.4.0 only implements the standard board; variant rules are
        // evaluated on top of the standard position (see isGameOver).
        this.game = new Chess();
        this.checkCounts = { white: 0, black: 0 };
        return this.game.fen();
    }
    /** Get starting FEN for current variant */
    getStartFEN() {
        if (this.chessVariant === CHESS_VARIANTS.chess960) {
            return this.game.fen();
        }
        return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
    /** Make a move and return move object */
    makeMove(moveData) {
        const move = this.game.move({
            from: moveData.from,
            to: moveData.to,
            promotion: moveData.promotion,
        });
        this.updateVariantState(move);
        return move;
    }
    /** Apply opponent's move */
    applyOpponentMove(moveData) {
        const move = this.game.move({
            from: moveData.from,
            to: moveData.to,
            promotion: moveData.promotion,
        });
        this.updateVariantState(move);
        return move;
    }
    /** Track variant-specific state (three-check counts). */
    updateVariantState(move) {
        if (!move)
            return;
        if (this.chessVariant !== CHESS_VARIANTS.threecheck)
            return;
        if (!this.game.isCheck())
            return;
        const checked = this.game.turn() === 'w' ? 'white' : 'black';
        this.checkCounts[checked] += 1;
    }
    /** Load position from FEN */
    loadFEN(fen) {
        const result = this.game.load(fen);
        this.checkCounts = { white: 0, black: 0 };
        return result;
    }
    /** Get current FEN */
    getFEN() {
        return this.game.fen();
    }
    /** Get current PGN */
    getPGN() {
        return this.game.pgn();
    }
    /** Get whose turn it is (chess.js code: 'w' | 'b') */
    getTurn() {
        return this.game.turn();
    }
    /** Get whose turn it is as an app color ('white' | 'black') */
    getTurnColor() {
        return colorFromTurn(this.game.turn());
    }
    /** Whether the local player can move right now. */
    canMove() {
        return !this.gameOver && !this.isSpectator && this.getTurnColor() === this.myColor;
    }
    /** Check if game is over */
    isGameOver() {
        if (this.game.isGameOver())
            return true;
        if (this.chessVariant === CHESS_VARIANTS.kingofthehill) {
            const history = this.game.history({ verbose: true });
            const last = history[history.length - 1];
            if (last && last.piece === 'k' && this.kingReachedLastRank(last))
                return true;
        }
        if (this.chessVariant === CHESS_VARIANTS.threecheck) {
            if (this.checkCounts.white >= 3 || this.checkCounts.black >= 3)
                return true;
        }
        return false;
    }
    /** Did the last move move a king to the opponent's back rank? */
    kingReachedLastRank(move) {
        return ((move.color === 'w' && move.to[1] === '8') ||
            (move.color === 'b' && move.to[1] === '1'));
    }
    /** Get game over details */
    getGameOverDetails() {
        if (this.chessVariant === CHESS_VARIANTS.kingofthehill) {
            const history = this.game.history({ verbose: true });
            const last = history[history.length - 1];
            if (last && last.piece === 'k' && this.kingReachedLastRank(last)) {
                return {
                    result: last.color === 'w' ? '1-0' : '0-1',
                    reason: 'king of the hill',
                };
            }
        }
        if (this.chessVariant === CHESS_VARIANTS.threecheck) {
            if (this.checkCounts.white >= 3)
                return { result: '0-1', reason: 'three-check' };
            if (this.checkCounts.black >= 3)
                return { result: '1-0', reason: 'three-check' };
        }
        if (this.game.isCheckmate()) {
            const mated = this.getTurnColor();
            return {
                result: resultForWinner(mated === COLOR.white ? COLOR.black : COLOR.white),
                reason: 'checkmate',
            };
        }
        if (this.game.isDraw()) {
            let reason = 'draw';
            if (this.game.isStalemate())
                reason = 'stalemate';
            else if (this.game.isThreefoldRepetition())
                reason = 'threefold repetition';
            else if (this.game.isInsufficientMaterial())
                reason = 'insufficient material';
            else if (this.game.isFiftyMoves())
                reason = 'fifty-move rule';
            return { result: '1/2-1/2', reason };
        }
        return null;
    }
    /** Get move history */
    getHistory(options = {}) {
        return this.game.history(options);
    }
    /** Build the canonical match snapshot used for authoritative synchronization. */
    createMatchSnapshot(matchState = '', clocks = {}, sequence = this.moveSequence) {
        const history = this.getHistory({ verbose: true });
        return {
            type: 'STATE_SNAPSHOT',
            fen: this.getFEN(),
            pgn: this.getPGN(),
            history,
            turn: this.getTurn(),
            white: Number.isFinite(clocks.white) ? clocks.white : this.clockTime.white,
            black: Number.isFinite(clocks.black) ? clocks.black : this.clockTime.black,
            increment: Number.isFinite(this.clockIncrement) ? this.clockIncrement : 0,
            variant: this.chessVariant,
            matchState,
            sequence,
        };
    }
    /** Fully project an authoritative match snapshot. */
    applyMatchSnapshot(snapshot) {
        if (!snapshot || typeof snapshot !== 'object')
            return false;
        const snap = snapshot;
        if (typeof snap.fen !== 'string' || !snap.fen)
            return false;
        const rollbackVariant = this.chessVariant;
        const rollbackFen = this.getFEN();
        if (snap.variant)
            this.initializeVariant(snap.variant);
        try {
            if (typeof snap.pgn === 'string' && snap.pgn) {
                this.game.loadPgn(snap.pgn);
            }
            else if (Array.isArray(snap.history) && snap.history.length > 0) {
                this.game.reset();
                for (const move of snap.history) {
                    const mv = move;
                    if (typeof mv.from !== 'string' || typeof mv.to !== 'string') {
                        throw new Error('invalid history');
                    }
                    if (!this.game.move({ from: mv.from, to: mv.to, promotion: mv.promotion })) {
                        throw new Error('invalid history move');
                    }
                }
            }
            else {
                this.game.load(snap.fen);
            }
        }
        catch {
            this.initializeVariant(rollbackVariant);
            this.game.load(rollbackFen);
            return false;
        }
        if (this.getFEN() !== snap.fen) {
            this.initializeVariant(rollbackVariant);
            this.game.load(rollbackFen);
            return false;
        }
        if (Number.isFinite(snap.sequence))
            this.moveSequence = snap.sequence;
        if (Number.isFinite(snap.sequence))
            this.lastAcknowledgedSequence = snap.sequence;
        if (Number.isFinite(snap.white) && Number.isFinite(snap.black)) {
            this.setClockTime(snap.white, snap.black);
        }
        if (Number.isFinite(snap.increment))
            this.setClockIncrement(snap.increment);
        return true;
    }
    /** Load PGN */
    loadPgn(pgn) {
        this.game.loadPgn(pgn);
    }
    /** Check if in check */
    isCheck() {
        return this.game.isCheck();
    }
    /** Get king square for side to move */
    getKingSquare() {
        const turn = this.game.turn();
        const board = this.game.board();
        for (const row of board) {
            for (const piece of row) {
                if (piece && piece.type === 'k' && piece.color === (turn === 'w' ? 'w' : 'b')) {
                    return piece.square;
                }
            }
        }
        return null;
    }
    /** Increment move sequence */
    incrementSequence() {
        this.moveSequence++;
        return this.moveSequence;
    }
    /** Get current sequence */
    getSequence() {
        return this.moveSequence;
    }
    /** Update acknowledged sequence */
    updateAcknowledgedSequence(seq) {
        if (seq !== undefined && seq > this.lastAcknowledgedSequence) {
            this.lastAcknowledgedSequence = seq;
        }
    }
    /** Get acknowledged sequence */
    getAcknowledgedSequence() {
        return this.lastAcknowledgedSequence;
    }
    /** Set clock time */
    setClockTime(white, black) {
        this.clockTime.white = white;
        this.clockTime.black = black;
    }
    /** Get clock time */
    getClockTime() {
        return { ...this.clockTime };
    }
    /** Decrement clock for current player */
    decrementClock() {
        const player = colorFromTurn(this.game.turn());
        this.clockTime[player] -= 1;
        return this.clockTime[player];
    }
    /** Set clock increment */
    setClockIncrement(increment) {
        this.clockIncrement = increment;
    }
    /** Get clock increment */
    getClockIncrement() {
        return this.clockIncrement;
    }
    /** Check for time loss */
    checkTimeLoss() {
        if (this.gameOver)
            return null;
        if (this.clockTime.white <= 0)
            return { winner: COLOR.black, reason: 'time' };
        if (this.clockTime.black <= 0)
            return { winner: COLOR.white, reason: 'time' };
        return null;
    }
}
export { GameState };
//# sourceMappingURL=game-state.js.map
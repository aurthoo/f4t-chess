/** Network messaging - Free4Talk protocol handling */
import { Free4TalkClient } from './free4talk-client.js';
import { CHESS_MSG, COLOR, resultForWinner } from './constants.js';
import { isMatchEnvelope, validateMatchEnvelope, createMatchEnvelope, MATCH_KINDS } from './match-protocol.js';
class NetworkManager {
    gameState;
    boardUI;
    clock;
    soundManager;
    uiCallbacks;
    matchContext;
    constructor(gameState, boardUI, clock, soundManager, uiCallbacks) {
        this.gameState = gameState;
        this.boardUI = boardUI;
        this.clock = clock;
        this.soundManager = soundManager;
        this.uiCallbacks = uiCallbacks;
        this.matchContext = {};
    }
    setMatchContext(context = {}) {
        const hasMatchId = typeof context.matchId === 'string' && context.matchId.length > 0;
        const hasParticipants = Array.isArray(context.participantIds) &&
            context.participantIds.length > 0 &&
            context.participantIds.every(id => typeof id === 'string' && id.length > 0);
        if (context.active === false || !hasMatchId || !hasParticipants) {
            this.matchContext = {};
            return false;
        }
        this.matchContext = { ...context, active: true };
        return true;
    }
    setMatchAuthority(context = {}) {
        this.matchContext = {
            ...this.matchContext,
            ...context,
            isOwner: context.isOwner === true,
        };
        return true;
    }
    sendStateSnapshot(matchState = this.matchContext.matchState) {
        const now = this.clock.getTime();
        const snapshot = this.gameState.createMatchSnapshot(matchState, now, this.gameState.getSequence());
        if (this.matchContext.active &&
            typeof this.matchContext.matchId === 'string' &&
            typeof this.matchContext.localId === 'string') {
            const envelope = createMatchEnvelope(this.matchContext.localId, this.matchContext.matchId, this.gameState.getSequence(), MATCH_KINDS.STATE_SNAPSHOT, snapshot);
            Free4TalkClient.broadcast(envelope, { protocol: Free4TalkClient.PROTOCOL.TCP });
        }
        else {
            Free4TalkClient.broadcast(snapshot, { protocol: Free4TalkClient.PROTOCOL.TCP });
        }
        return snapshot;
    }
    sendAck(sequence) {
        if (this.matchContext.active) {
            if (typeof this.matchContext.matchId !== 'string' ||
                typeof this.matchContext.localId !== 'string') {
                return;
            }
            Free4TalkClient.broadcast(createMatchEnvelope(this.matchContext.localId, this.matchContext.matchId, sequence, MATCH_KINDS.ACK, { seq: sequence }), { protocol: Free4TalkClient.PROTOCOL.TCP });
            return;
        }
        Free4TalkClient.broadcast({ type: CHESS_MSG.ACK, seq: sequence }, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    handleMatchMove(data, senderId) {
        if (!this.matchContext.isOwner)
            return false;
        const assigned = this.matchContext.assignedPlayers;
        const turn = this.gameState.getTurnColor();
        if (assigned && assigned[turn] !== senderId)
            return false;
        if (!assigned && senderId && (senderId === this.matchContext.localId || senderId === this.matchContext.ownerId)) {
            return false;
        }
        if (!data || typeof data !== 'object' || typeof data.from !== 'string' || typeof data.to !== 'string')
            return false;
        const move = this.gameState.makeMove(data);
        if (!move)
            return false;
        this.gameState.incrementSequence();
        this.sendStateSnapshot(this.matchContext.matchState);
        this.boardUI.projectPosition(this.gameState.getFEN(), { from: move.from, to: move.to }, { animate: true });
        return true;
    }
    handleStateSnapshot(data) {
        if (!data || typeof data !== 'object' || data.type !== CHESS_MSG.STATE_SNAPSHOT)
            return false;
        const snap = data;
        const sequence = Number.isFinite(snap.sequence) ? snap.sequence : null;
        if (sequence !== null &&
            (sequence < this.gameState.getSequence() ||
                sequence < this.gameState.getAcknowledgedSequence())) {
            return false;
        }
        if (sequence === null)
            return false;
        if (!this.gameState.applyMatchSnapshot(data))
            return false;
        this.boardUI.projectPosition(this.gameState.getFEN(), null);
        if (this.uiCallbacks.onStateLoad)
            this.uiCallbacks.onStateLoad();
        if (this.matchContext.active)
            this.sendAck(sequence);
        return true;
    }
    /** Send move to opponent with sequence number */
    sendMove(move) {
        const seq = this.gameState.incrementSequence();
        const now = this.clock.getTime();
        const payload = {
            from: move.from,
            to: move.to,
            promotion: move.promotion,
            san: move.san,
            fen: this.gameState.getFEN(),
            turn: this.gameState.getTurn(),
            pgn: this.gameState.getPGN(),
            seq,
            white: now.white,
            black: now.black,
        };
        if (this.matchContext.active &&
            typeof this.matchContext.matchId === 'string' &&
            typeof this.matchContext.localId === 'string') {
            Free4TalkClient.broadcast(createMatchEnvelope(this.matchContext.localId, this.matchContext.matchId, seq, MATCH_KINDS.MATCH_MOVE, payload), { protocol: Free4TalkClient.PROTOCOL.TCP });
            return;
        }
        const msg = { type: CHESS_MSG.MOVE, ...payload };
        Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    /** Send current game state to all participants */
    sendGameState() {
        const now = this.clock.getTime();
        const msg = {
            type: CHESS_MSG.GAME_STATE,
            fen: this.gameState.getFEN(),
            turn: this.gameState.getTurn(),
            pgn: this.gameState.getPGN(),
            seq: this.gameState.getSequence(),
            variant: this.gameState.chessVariant,
            white: now.white,
            black: now.black,
            increment: this.clock.getIncrement(),
        };
        Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    /** Broadcast the authoritative clock to the opponent. */
    sendClockState(white, black, paused = false) {
        Free4TalkClient.broadcast({
            type: CHESS_MSG.CLOCK_STATE,
            white,
            black,
            paused,
        }, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    /** Broadcast a game over result without handling it locally. */
    broadcastGameOver(result, reason) {
        Free4TalkClient.broadcast({
            type: CHESS_MSG.GAME_OVER,
            result,
            reason,
        }, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    /** Broadcast a new-game setup to the opponent. */
    sendNewGame(data) {
        Free4TalkClient.broadcast({
            type: CHESS_MSG.NEW_GAME,
            variant: data.variant,
            timeControl: data.timeControl,
            base: data.base,
            increment: data.increment,
            white: data.white,
            black: data.black,
            unlimited: data.unlimited ?? false,
        }, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    /** Request game state sync (for guests) */
    requestSync() {
        const msg = { type: CHESS_MSG.SYNC_REQUEST };
        if (this.matchContext.active &&
            typeof this.matchContext.matchId === 'string' &&
            typeof this.matchContext.localId === 'string') {
            const envelope = createMatchEnvelope(this.matchContext.localId, this.matchContext.matchId, this.gameState.getSequence(), MATCH_KINDS.SYNC_REQUEST, {});
            Free4TalkClient.broadcast(envelope, { protocol: Free4TalkClient.PROTOCOL.TCP });
        }
        else {
            Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
        }
    }
    /** Offer a draw */
    offerDraw() {
        if (this.gameState.gameOver)
            return;
        const msg = { type: CHESS_MSG.DRAW_OFFER };
        Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
        if (this.uiCallbacks.onDrawOffer) {
            this.uiCallbacks.onDrawOffer();
        }
    }
    /** Cancel draw offer */
    cancelDrawOffer() {
        // In a real implementation, you'd send a cancel message
        // For now, just reset UI via callback
        if (this.uiCallbacks.onDrawCancel) {
            this.uiCallbacks.onDrawCancel();
        }
    }
    /** Accept draw offer */
    acceptDraw() {
        const msg = { type: CHESS_MSG.DRAW_RESPONSE, accept: true };
        Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
        // Handle the local acceptance too; the opponent receives the same message.
        if (this.uiCallbacks.onDrawResponse) {
            this.uiCallbacks.onDrawResponse(true);
        }
    }
    /** Resign game */
    resign() {
        if (this.gameState.gameOver)
            return;
        const msg = { type: CHESS_MSG.RESIGN };
        Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
        this.gameState.gameOver = true;
        const winner = this.gameState.myColor === COLOR.white ? COLOR.black : COLOR.white;
        if (this.uiCallbacks.onResign) {
            this.uiCallbacks.onResign(winner);
        }
    }
    /** Handle incoming chess message */
    handleMessage(msg) {
        const { from } = msg;
        let data = msg.data;
        if (this.matchContext.active === true &&
            data &&
            typeof data === 'object' &&
            data.type === CHESS_MSG.ACK &&
            !isMatchEnvelope(data)) {
            return;
        }
        if (isMatchEnvelope(data)) {
            const activeContext = this.matchContext.active === true &&
                typeof this.matchContext.matchId === 'string' &&
                this.matchContext.matchId.length > 0 &&
                Array.isArray(this.matchContext.participantIds);
            if (!activeContext)
                return;
            const context = {
                from,
                matchId: this.matchContext.matchId,
                participantIds: this.matchContext.participantIds,
                lastSequence: this.matchContext.lastSequence,
                seenSequences: this.matchContext.seenSequences,
                sequencePolicy: this.matchContext.sequencePolicy,
                allowSequenceReplay: this.matchContext.allowSequenceReplay,
            };
            const result = validateMatchEnvelope(data, context);
            if (!result.valid)
                return;
            const envelope = data;
            if (envelope.type === MATCH_KINDS.MATCH_MOVE ||
                envelope.type === MATCH_KINDS.MOVE) {
                if (this.matchContext.isOwner) {
                    this.handleMatchMove(envelope.payload, envelope.senderId);
                }
                else if (envelope.senderId !== this.matchContext.localId &&
                    this.handleOpponentMove({
                        ...envelope.payload,
                        type: CHESS_MSG.MOVE,
                        seq: envelope.seq,
                    })) {
                    this.sendAck(envelope.seq);
                }
                return;
            }
            if (envelope.type === MATCH_KINDS.ACK) {
                if (!envelope.payload ||
                    envelope.payload.seq !== envelope.seq) {
                    return;
                }
                data = { ...envelope.payload, type: CHESS_MSG.ACK };
            }
            else {
                data = { ...envelope.payload, type: envelope.type };
            }
        }
        switch (data.type) {
            case CHESS_MSG.STATE_SNAPSHOT:
                this.handleStateSnapshot(data);
                break;
            case CHESS_MSG.GAME_STATE:
                this.handleGameState(data);
                break;
            case CHESS_MSG.MOVE:
                this.handleOpponentMove(data);
                break;
            case CHESS_MSG.GAME_OVER:
                this.handleGameOver(data);
                break;
            case CHESS_MSG.DRAW_OFFER:
                this.handleDrawOffer(from);
                break;
            case CHESS_MSG.DRAW_RESPONSE:
                this.handleDrawResponse(data.accept);
                break;
            case CHESS_MSG.RESIGN:
                this.handleOpponentResign();
                break;
            case CHESS_MSG.SYNC_REQUEST:
                if (this.matchContext.isOwner)
                    this.sendStateSnapshot(this.matchContext.matchState);
                else
                    this.sendGameState();
                break;
            case CHESS_MSG.SYNC_RESPONSE:
                this.handleGameState(data);
                break;
            case CHESS_MSG.ACK:
                this.handleAck(data.seq);
                break;
            case CHESS_MSG.CLOCK_STATE:
                this.handleClockState(data);
                break;
            case CHESS_MSG.NEW_GAME:
                this.handleNewGame(data);
                break;
            default:
                break;
        }
    }
    /** Handle full game state sync */
    handleGameState(data) {
        if (data.seq !== undefined &&
            Number.isFinite(data.seq) &&
            data.seq <= this.gameState.getAcknowledgedSequence()) {
            return;
        }
        if (typeof data.fen !== 'string' || data.fen.length === 0)
            return;
        const rollbackFen = this.gameState.getFEN();
        const rollbackVariant = this.gameState.chessVariant;
        if (data.variant && data.variant !== this.gameState.chessVariant) {
            this.gameState.initializeVariant(data.variant);
        }
        try {
            this.gameState.loadFEN(data.fen);
        }
        catch {
            if (rollbackVariant !== this.gameState.chessVariant) {
                this.gameState.initializeVariant(rollbackVariant);
            }
            this.gameState.loadFEN(rollbackFen);
            return;
        }
        const canonicalFen = this.gameState.getFEN();
        if (canonicalFen !== data.fen) {
            if (rollbackVariant !== this.gameState.chessVariant) {
                this.gameState.initializeVariant(rollbackVariant);
            }
            this.gameState.loadFEN(rollbackFen);
            return;
        }
        const history = this.gameState.getHistory({ verbose: true });
        const lastMove = history.length > 0 ? history[history.length - 1] : null;
        this.boardUI.projectPosition(canonicalFen, lastMove
            ? { from: lastMove.from, to: lastMove.to }
            : null);
        // Update sequence tracking
        if (data.seq !== undefined) {
            this.gameState.updateAcknowledgedSequence(data.seq);
        }
        // Sync the authoritative clock when present.
        if (Number.isFinite(data.white) && Number.isFinite(data.black)) {
            this.clock.setTime(data.white, data.black);
            this.gameState.setClockTime(data.white, data.black);
        }
        if (Number.isFinite(data.increment)) {
            this.clock.setIncrement(data.increment);
            this.gameState.setClockIncrement(data.increment);
        }
        // Spectators follow the synced position but never run a local clock.
        if (this.gameState.isSpectator) {
            this.boardUI.disableMoveInput();
            this.clock.pause();
        }
        else if (!this.clock.isArmed() && !this.gameState.gameOver) {
            this.clock.start(this.gameState.game);
        }
        if (this.uiCallbacks.onStateLoad) {
            this.uiCallbacks.onStateLoad();
        }
    }
    /** Apply a new-game setup received from the opponent. */
    handleNewGame(data) {
        if (this.uiCallbacks.onNewGame) {
            this.uiCallbacks.onNewGame(data);
        }
        // Set the clock's unlimited flag from the new game data,
        // so time-loss checks are skipped for unlimited games.
        if (data.unlimited !== undefined) {
            this.clock.setUnlimited(data.unlimited);
        }
    }
    /** Apply the authoritative clock state received from the opponent. */
    handleClockState(data) {
        const white = Number(data.white);
        const black = Number(data.black);
        if (Number.isFinite(white) && Number.isFinite(black)) {
            this.clock.setTime(white, black);
            this.gameState.setClockTime(white, black);
        }
        if (this.gameState.isSpectator) {
            // A spectator follows the authoritative clock but never runs it locally.
            this.clock.pause();
        }
        else if (data.paused) {
            this.clock.pause();
        }
        else if (!this.gameState.gameOver && this.clock.isArmed()) {
            this.clock.resume();
        }
        if (this.uiCallbacks.onClockState) {
            this.uiCallbacks.onClockState(white, black, !!data.paused);
        }
    }
    /** Apply opponent's move */
    handleOpponentMove(data) {
        if (data.seq !== undefined &&
            Number.isFinite(data.seq) &&
            data.seq <= this.gameState.getAcknowledgedSequence()) {
            return false;
        }
        if (this.matchContext.active &&
            data.seq !== undefined &&
            Number.isFinite(data.seq) &&
            data.seq > this.gameState.getAcknowledgedSequence() + 1) {
            this.requestSync();
            return false;
        }
        if (typeof data.fen !== 'string' ||
            data.fen.length === 0 ||
            typeof data.from !== 'string' ||
            typeof data.to !== 'string') {
            return false;
        }
        const previousFen = this.gameState.getFEN();
        if (data.fen === previousFen)
            return false;
        const move = this.gameState.applyOpponentMove(data);
        if (!move) {
            this.gameState.loadFEN(previousFen);
            return false;
        }
        const canonicalFen = this.gameState.getFEN();
        if (canonicalFen !== data.fen) {
            this.gameState.loadFEN(previousFen);
            return false;
        }
        this.boardUI.projectPosition(canonicalFen, { from: move.from, to: move.to }, { animate: true });
        // Play sound
        this.soundManager.playMoveSound(move);
        // Update sequence tracking
        if (data.seq !== undefined) {
            this.gameState.updateAcknowledgedSequence(data.seq);
        }
        // Keep the local clock aligned with the authoritative clock.
        if (this.gameState.isSpectator) {
            if (Number.isFinite(data.white) && Number.isFinite(data.black)) {
                this.clock.setTime(data.white, data.black);
                this.gameState.setClockTime(data.white, data.black);
            }
        }
        else if (this.gameState.myColor === COLOR.white) {
            // Local White is the owner; the mover is Black. Add increment and
            // broadcast the new authoritative clock immediately.
            this.clock.addIncrement(COLOR.black);
            const now = this.clock.getTime();
            this.sendClockState(now.white, now.black, false);
        }
        else if (Number.isFinite(data.white) && Number.isFinite(data.black)) {
            // Local Black is the guest; the sender is the owner and its payload
            // already includes the incremented clock.
            this.clock.setTime(data.white, data.black);
            this.gameState.setClockTime(data.white, data.black);
        }
        else {
            this.clock.addIncrement(COLOR.white);
        }
        if (this.uiCallbacks.onMoveApplied) {
            this.uiCallbacks.onMoveApplied(move);
        }
        // Check for game over
        this.checkGameOver();
        return true;
    }
    /** Handle game over message */
    handleGameOver(data) {
        this.gameState.gameOver = true;
        this.clock.stop();
        this.boardUI.disableMoveInput();
        let message = '';
        if (data.result === '1-0') {
            message = `White wins by ${data.reason}!`;
        }
        else if (data.result === '0-1') {
            message = `Black wins by ${data.reason}!`;
        }
        else {
            message = `Draw by ${data.reason}!`;
        }
        if (this.uiCallbacks.onGameOver) {
            this.uiCallbacks.onGameOver(message, data.result, data.reason);
        }
    }
    /** Handle draw offer from opponent */
    handleDrawOffer(from) {
        this.gameState.pendingDrawOffer = true;
        if (this.uiCallbacks.onDrawOfferReceived) {
            this.uiCallbacks.onDrawOfferReceived();
        }
    }
    /** Handle draw response */
    handleDrawResponse(accept) {
        this.gameState.pendingDrawOffer = false;
        if (this.uiCallbacks.onDrawResponse) {
            this.uiCallbacks.onDrawResponse(accept);
        }
    }
    /** Handle opponent resignation */
    handleOpponentResign() {
        this.gameState.gameOver = true;
        this.clock.stop();
        this.boardUI.disableMoveInput();
        const winner = this.gameState.myColor;
        if (this.uiCallbacks.onOpponentResign) {
            this.uiCallbacks.onOpponentResign(winner);
        }
    }
    /** Handle ACK from opponent */
    handleAck(seq) {
        this.gameState.updateAcknowledgedSequence(seq);
    }
    /** Check for game over conditions */
    checkGameOver() {
        if (this.gameState.isGameOver()) {
            this.gameState.gameOver = true;
            const details = this.gameState.getGameOverDetails();
            const msg = {
                type: CHESS_MSG.GAME_OVER,
                result: details?.result,
                reason: details?.reason,
            };
            Free4TalkClient.broadcast(msg, {
                protocol: Free4TalkClient.PROTOCOL.TCP,
            });
            this.handleGameOver(msg);
        }
        // Check time loss (skipped when playing with unlimited time)
        if (!this.clock.unlimited) {
            const timeLoss = this.gameState.checkTimeLoss();
            if (timeLoss) {
                this.clock.stop();
                this.gameState.gameOver = true;
                this.boardUI.disableMoveInput();
                const msg = {
                    type: CHESS_MSG.GAME_OVER,
                    result: resultForWinner(timeLoss.winner),
                    reason: 'time loss',
                };
                Free4TalkClient.broadcast(msg, {
                    protocol: Free4TalkClient.PROTOCOL.TCP,
                });
                this.handleGameOver(msg);
            }
        }
    }
    /** Set my color */
    setMyColor(color) {
        this.gameState.myColor = color;
    }
    /** Set spectator mode */
    setSpectator(isSpectator) {
        this.gameState.isSpectator = isSpectator;
        if (isSpectator) {
            this.boardUI.disableMoveInput();
            this.clock.pause();
        }
        else {
            this.boardUI.enableMoveInput();
            if (!this.gameState.gameOver)
                this.clock.resume();
        }
    }
}
export { NetworkManager };
//# sourceMappingURL=network.js.map
/** Session persistence for refreshing mid-game. */
export const STORAGE_KEY = 'f4t-chess:game:v1';
export const VERSION = 1;
/** Build a restorable snapshot from the live game and clock. */
export const createSnapshot = (gameState, clock, settings, result = null, reason = null) => {
    const moves = gameState.getHistory({ verbose: true }).map((move) => ({
        from: move.from,
        to: move.to,
        promotion: move.promotion || null,
    }));
    return {
        version: VERSION,
        savedAt: Date.now(),
        fen: gameState.getFEN(),
        variant: settings.variant || gameState.chessVariant,
        timeControl: settings.timeControl || '',
        base: Number.isFinite(settings.base) ? settings.base : null,
        increment: Number.isFinite(settings.increment) ? settings.increment : gameState.getClockIncrement(),
        white: clock.getTime().white,
        black: clock.getTime().black,
        moveSequence: gameState.getSequence(),
        lastAcknowledgedSequence: gameState.getAcknowledgedSequence(),
        myColor: gameState.myColor,
        isSpectator: gameState.isSpectator,
        gameOver: gameState.gameOver,
        result: result || null,
        reason: reason || null,
        moves,
    };
};
/** Save snapshot to storage. */
export const saveSnapshot = (storage = sessionStorage, snapshot) => {
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        return true;
    }
    catch {
        return false;
    }
};
/** Load snapshot from storage. */
export const loadSnapshot = (storage = sessionStorage) => {
    try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw)
            return null;
        const snapshot = JSON.parse(raw);
        if (!snapshot || snapshot.version !== VERSION)
            return null;
        if (!snapshot.fen || !Array.isArray(snapshot.moves))
            return null;
        if (!Number.isFinite(snapshot.white) || !Number.isFinite(snapshot.black))
            return null;
        if (!Number.isFinite(snapshot.moveSequence) || !Number.isFinite(snapshot.lastAcknowledgedSequence)) {
            return null;
        }
        return snapshot;
    }
    catch {
        return null;
    }
};
/** Clear snapshot from storage. */
export function clearSnapshot(storage = sessionStorage) {
    try {
        storage.removeItem(STORAGE_KEY);
    }
    catch {
        // Storage can be unavailable (private mode/quota); the game still runs.
    }
}
/** Replay a snapshot into the live game/clock. Returns false if invalid. */
export const restoreSnapshot = (gameState, clock, snapshot) => {
    if (!snapshot ||
        snapshot.version !== VERSION ||
        !snapshot.fen ||
        !Array.isArray(snapshot.moves) ||
        !Number.isFinite(snapshot.white) ||
        !Number.isFinite(snapshot.black)) {
        return false;
    }
    try {
        gameState.initializeVariant(snapshot.variant || gameState.chessVariant);
        for (const move of snapshot.moves) {
            const applied = gameState.makeMove({
                from: move.from,
                to: move.to,
                promotion: move.promotion || undefined,
            });
            if (!applied)
                return false;
        }
        if (gameState.getFEN() !== snapshot.fen)
            return false;
        gameState.setClockTime(snapshot.white, snapshot.black);
        gameState.setClockIncrement(Number.isFinite(snapshot.increment) ? snapshot.increment : gameState.getClockIncrement());
        gameState.moveSequence = Number.isFinite(snapshot.moveSequence)
            ? snapshot.moveSequence
            : gameState.getSequence();
        gameState.lastAcknowledgedSequence = Number.isFinite(snapshot.lastAcknowledgedSequence)
            ? snapshot.lastAcknowledgedSequence
            : gameState.getAcknowledgedSequence();
        gameState.myColor = Object.prototype.hasOwnProperty.call(snapshot, 'myColor')
            ? snapshot.myColor
            : gameState.myColor;
        gameState.isSpectator = !!snapshot.isSpectator;
        gameState.gameOver = !!snapshot.gameOver;
        clock.setTime(snapshot.white, snapshot.black);
        clock.setIncrement(Number.isFinite(snapshot.increment) ? snapshot.increment : clock.getIncrement());
        clock.stop();
        return true;
    }
    catch {
        return false;
    }
};
/** Check if an authority snapshot is recoverable (owner can resume match). */
export function isRecoverableAuthoritySnapshot(snapshot) {
    if (!snapshot ||
        snapshot.version !== VERSION ||
        typeof snapshot.matchId !== 'string' ||
        !snapshot.matchId.trim() ||
        snapshot.authorityRole !== 'OWNER' ||
        typeof snapshot.fen !== 'string' ||
        !snapshot.fen ||
        !Array.isArray(snapshot.moves) ||
        !Number.isFinite(snapshot.white) ||
        !Number.isFinite(snapshot.black) ||
        snapshot.white < 0 ||
        snapshot.black < 0 ||
        !Number.isFinite(snapshot.moveSequence) ||
        !Number.isFinite(snapshot.lastAcknowledgedSequence)) {
        return false;
    }
    if (Object.hasOwn(snapshot, 'participantIds') ||
        Object.hasOwn(snapshot, 'participantId') ||
        Object.hasOwn(snapshot, 'ownerId')) {
        return false;
    }
    return snapshot.moves.every((move) => move &&
        typeof move.from === 'string' &&
        typeof move.to === 'string');
}
/** Reconcile authority presence after a participant disconnects/reconnects. */
export function reconcileAuthorityPresence(context) {
    const { localRole, authorityPresent, snapshot } = context;
    if (!authorityPresent) {
        return { state: 'PAUSED', resume: false, promote: false };
    }
    if (localRole !== 'OWNER') {
        return { state: 'PAUSED', resume: false, promote: false };
    }
    if (!isRecoverableAuthoritySnapshot(snapshot)) {
        return { state: 'ABANDONED', resume: false, promote: false };
    }
    return { state: 'STARTED', resume: true, promote: false };
}
//# sourceMappingURL=persistence.js.map
/** UI setup functions - DOM element caching, status updates, and UI helpers */
import { COLOR } from './constants.js';
/** Cache references to all DOM elements used by the app. */
export function cacheElements(elements) {
    elements.board = document.getElementById('board');
    elements.moveListDiv = document.getElementById('move-list');
    elements.moveListPanel = document.getElementById('move-list-panel');
    elements.status = document.getElementById('status');
    elements.clockWhite = document.getElementById('clockWhite');
    elements.clockBlack = document.getElementById('clockBlack');
    elements.drawBtn = document.getElementById('drawBtn');
    elements.resignBtn = document.getElementById('resignBtn');
    elements.undoBtn = document.getElementById('undoBtn');
    elements.redoBtn = document.getElementById('redoBtn');
    elements.newGameBtn = document.getElementById('newGameBtn');
    elements.rematchBtn = document.getElementById('rematchBtn');
    elements.pgnExportBtn = document.getElementById('pgnExportBtn');
    elements.timeControl = document.getElementById('timeControl');
    elements.chessVariant = document.getElementById('chessVariant');
    elements.turn = document.getElementById('turn');
    elements.pgn = document.getElementById('pgn');
    elements.fen = document.getElementById('fen');
    elements.playerId = document.getElementById('player-id') ?? undefined;
    elements.appVersion = document.getElementById('app-version');
}
/** Update the status display. */
export function updateStatus(message, className) {
    const status = document.getElementById('status');
    if (!status)
        return;
    if (message !== undefined)
        status.textContent = message;
    if (className !== undefined)
        status.className = className;
}
/** Update player indicator UI. */
/** Update the turn indicator element. */
export function updateTurnIndicator(elements, myColor, turnColor) {
    const turnElement = elements.turn;
    if (turnElement) {
        const isMyTurn = turnColor === myColor;
        turnElement.innerHTML = `
      <span class="turn-indicator">
        <span class="turn-dot ${turnColor}-turn"></span>
        ${turnColor === COLOR.white ? 'White' : 'Black'} to move${isMyTurn ? ' (your turn)' : ''}
      </span>
    `;
    }
}
/** Update setup controls enabled/disabled state. */
export function updateSetupControls(elements, isSpectator, inProgress, gameOver, canUndo, canRedo) {
    if (isSpectator) {
        if (elements.timeControl)
            elements.timeControl.disabled = true;
        if (elements.chessVariant)
            elements.chessVariant.disabled = true;
        if (elements.newGameBtn)
            elements.newGameBtn.style.display = 'none';
        if (elements.rematchBtn)
            elements.rematchBtn.style.display = 'none';
        if (elements.pgnExportBtn)
            elements.pgnExportBtn.style.display = 'none';
        if (elements.drawBtn)
            elements.drawBtn.disabled = true;
        if (elements.resignBtn)
            elements.resignBtn.disabled = true;
        if (elements.undoBtn)
            elements.undoBtn.disabled = true;
        if (elements.redoBtn)
            elements.redoBtn.disabled = true;
    }
    else {
        if (elements.timeControl)
            elements.timeControl.disabled = inProgress;
        if (elements.chessVariant)
            elements.chessVariant.disabled = inProgress;
        const canAct = !gameOver;
        if (elements.undoBtn)
            elements.undoBtn.disabled = !canAct || !canUndo;
        if (elements.redoBtn)
            elements.redoBtn.disabled = !canAct || !canRedo;
    }
}
/** Full status update combining game state, clock, turn info, and PGN/FEN. */
export function updateStatusFull(deps) {
    const { gameState, boardUI, soundManager, elements, formatTime } = deps;
    const turn = gameState.getTurnColor();
    updateTurnIndicator(elements, gameState.myColor, turn);
    const time = gameState.getClockTime();
    updateClockDisplay(elements, time.white, time.black, formatTime);
    if (gameState.isCheck()) {
        const turnIndicator = elements.turn?.querySelector('.turn-indicator');
        if (turnIndicator)
            turnIndicator.textContent += ' (Check!)';
        const kingSquare = gameState.getKingSquare();
        if (kingSquare)
            boardUI.highlightCheck(kingSquare);
        soundManager.play('check');
    }
    updatePGNFEN(elements, gameState.getPGN(), gameState.getFEN());
}
/** Show game over message and update UI. */
export function showGameOver(elements, result, reason) {
    const statusElement = elements.status;
    if (!statusElement)
        return;
    let message = 'Game over';
    if (result === '1-0') {
        message = `White wins by ${reason || ''}!`;
    }
    else if (result === '0-1') {
        message = `Black wins by ${reason || ''}!`;
    }
    else if (result === '1/2-1/2') {
        message = `Draw by ${reason || ''}!`;
    }
    statusElement.textContent = message;
    statusElement.className = 'status game-over';
    if (elements.newGameBtn)
        elements.newGameBtn.style.display = 'inline-block';
    if (elements.rematchBtn)
        elements.rematchBtn.style.display = 'inline-block';
    if (elements.pgnExportBtn)
        elements.pgnExportBtn.style.display = 'inline-block';
}
/** Update clock display. */
export function updateClockDisplay(elements, whiteTime, blackTime, formatTime) {
    if (elements.clockWhite)
        elements.clockWhite.textContent = formatTime(whiteTime);
    if (elements.clockBlack)
        elements.clockBlack.textContent = formatTime(blackTime);
}
/** Update PGN and FEN display. */
export function updatePGNFEN(elements, pgn, fen) {
    if (elements.pgn)
        elements.pgn.textContent = pgn;
    if (elements.fen)
        elements.fen.textContent = fen;
}
//# sourceMappingURL=ui-setup.js.map
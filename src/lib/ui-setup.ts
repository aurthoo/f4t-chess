/** UI setup functions - DOM element caching, status updates, and UI helpers */

import { COLOR } from './constants.js';
import type { Elements } from '../types/deps.js';

/** Cache references to all DOM elements used by the app. */
export function cacheElements(elements: Elements): void {
  elements.board = document.getElementById('board') as HTMLElement;
  elements.moveListDiv = document.getElementById('move-list') as HTMLElement;
  elements.moveListPanel = document.getElementById('move-list-panel') as HTMLElement;
  elements.status = document.getElementById('status') as HTMLElement;
  elements.clockWhite = document.getElementById('clockWhite') as HTMLElement;
  elements.clockBlack = document.getElementById('clockBlack') as HTMLElement;
  elements.drawBtn = document.getElementById('drawBtn') as HTMLButtonElement;
  elements.resignBtn = document.getElementById('resignBtn') as HTMLButtonElement;
  elements.undoBtn = document.getElementById('undoBtn') as HTMLButtonElement;
  elements.redoBtn = document.getElementById('redoBtn') as HTMLButtonElement;
  elements.newGameBtn = document.getElementById('newGameBtn') as HTMLButtonElement;
  elements.rematchBtn = document.getElementById('rematchBtn') as HTMLButtonElement;
  elements.pgnExportBtn = document.getElementById('pgnExportBtn') as HTMLButtonElement;
  elements.timeControl = document.getElementById('timeControl') as HTMLSelectElement;
  elements.chessVariant = document.getElementById('chessVariant') as HTMLSelectElement;
  elements.turn = document.getElementById('turn') as HTMLElement;
  elements.pgn = document.getElementById('pgn') as HTMLElement;
  elements.fen = document.getElementById('fen') as HTMLElement;
  elements.playerId = document.getElementById('player-id') ?? undefined;
  elements.appVersion = document.getElementById('app-version') as HTMLElement;
  elements.appAuthor = document.getElementById('app-author') as HTMLElement;
}

/** Update the status display. */
export function updateStatus(message?: string, className?: string): void {
  const status = document.getElementById('status');
  if (!status) return;
  if (message !== undefined) status.textContent = message;
  if (className !== undefined) status.className = className;
}

/** Update player indicator UI. */
/** Update the turn indicator element. */
export function updateTurnIndicator(
  elements: Elements,
  myColor: string | null,
  turnColor: string | null
): void {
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
export function updateSetupControls(
  elements: Elements,
  isSpectator: boolean,
  inProgress: boolean,
  gameOver: boolean,
  canUndo: boolean,
  canRedo: boolean,
): void {
  if (isSpectator) {
    if (elements.timeControl) elements.timeControl.disabled = true;
    if (elements.chessVariant) elements.chessVariant.disabled = true;
    if (elements.newGameBtn) elements.newGameBtn.style.display = 'none';
    if (elements.rematchBtn) elements.rematchBtn.style.display = 'none';
    if (elements.pgnExportBtn) elements.pgnExportBtn.style.display = 'none';
    if (elements.drawBtn) elements.drawBtn.disabled = true;
    if (elements.resignBtn) elements.resignBtn.disabled = true;
    if (elements.undoBtn) elements.undoBtn.disabled = true;
    if (elements.redoBtn) elements.redoBtn.disabled = true;
  } else {
    if (elements.timeControl) elements.timeControl.disabled = inProgress;
    if (elements.chessVariant) elements.chessVariant.disabled = inProgress;

    const canAct = !gameOver;
    if (elements.drawBtn) elements.drawBtn.disabled = !inProgress;
    if (elements.resignBtn) elements.resignBtn.disabled = !inProgress;
    if (elements.undoBtn) elements.undoBtn.disabled = !canAct || !canUndo;
    if (elements.redoBtn) elements.redoBtn.disabled = !canAct || !canRedo;
  }
}

/** Full status update combining game state, clock, turn info, and PGN/FEN. */
export function updateStatusFull(deps: {
  gameState: {
    getTurnColor: () => string | null;
    myColor: string | null;
    isSpectator: boolean;
    gameOver: boolean;
    clockTime: { white: number; black: number };
    isCheck: () => boolean;
    getKingSquare: () => string | null;
    getClockTime: () => { white: number; black: number };
    getPGN: () => string;
    getFEN: () => string;
  };
  boardUI: { highlightCheck: (kingSquare: string) => void };
  soundManager: { play: (type: string) => void };
  elements: Elements;
  formatTime: (seconds: number) => string;
}): void {
  const { gameState, boardUI, soundManager, elements, formatTime } = deps;

  const turn = gameState.getTurnColor();
  updateTurnIndicator(elements, gameState.myColor, turn);

  const time = gameState.getClockTime();
  updateClockDisplay(elements, time.white, time.black, formatTime);

  if (gameState.isCheck()) {
    const turnIndicator = elements.turn?.querySelector('.turn-indicator');
    if (turnIndicator) turnIndicator.textContent += ' (Check!)';
    const kingSquare = gameState.getKingSquare();
    if (kingSquare) boardUI.highlightCheck(kingSquare);
    soundManager.play('check');
  }

  updatePGNFEN(elements, gameState.getPGN(), gameState.getFEN());
}

/** Show game over message and update UI. */
export function showGameOver(
  elements: Elements,
  result: string,
  reason: string
): void {
  const statusElement = elements.status;
  if (!statusElement) return;

  let message = 'Game over';
  if (result === '1-0') {
    message = `White wins by ${reason || ''}!`;
  } else if (result === '0-1') {
    message = `Black wins by ${reason || ''}!`;
  } else if (result === '1/2-1/2') {
    message = `Draw by ${reason || ''}!`;
  }

  statusElement.textContent = message;
  statusElement.className = 'status game-over';

  if (elements.newGameBtn) elements.newGameBtn.style.display = 'inline-block';
  if (elements.rematchBtn) elements.rematchBtn.style.display = 'inline-block';
  if (elements.pgnExportBtn) elements.pgnExportBtn.style.display = 'inline-block';
}

/** Update clock display. */
export function updateClockDisplay(
  elements: { clockWhite: HTMLElement; clockBlack: HTMLElement },
  whiteTime: number,
  blackTime: number,
  formatTime: (seconds: number) => string
): void {
  if (elements.clockWhite) elements.clockWhite.textContent = formatTime(whiteTime);
  if (elements.clockBlack) elements.clockBlack.textContent = formatTime(blackTime);
}

/** Update PGN and FEN display. */
export function updatePGNFEN(
  elements: Elements,
  pgn: string,
  fen: string
): void {
  if (elements.pgn) elements.pgn.textContent = pgn;
  if (elements.fen) elements.fen.textContent = fen;
}
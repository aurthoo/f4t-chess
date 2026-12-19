/** Network UI callbacks - handles UI updates from network events.
 *
 * These callbacks are passed to NetworkManager to update the UI
 * when network messages are received.
 */

import { COLOR, resultForWinner } from './constants.js';
import { formatTime } from './time-controls.js';
import type { ChessMove, NewGameData } from '../types/deps.js';

/** Create network UI callbacks.
 *  @param deps - Dependencies { gameState, boardUI, clock, elements, soundManager, moveListManager, updateStatus, updateSetupControls, persistGame, applyRemoteNewGame }
 *  @returns The network UI callbacks object
 */
export function createNetworkUICallbacks(deps: {
  gameState: { gameOver: boolean };
  boardUI: { disableMoveInput(): void };
  clock: { stop(): void };
  elements: {
    status: HTMLElement;
    drawBtn: HTMLButtonElement;
    newGameBtn: HTMLButtonElement;
    rematchBtn: HTMLButtonElement;
    pgnExportBtn: HTMLButtonElement;
    clockWhite?: HTMLElement;
    clockBlack?: HTMLElement;
  };
  soundManager: { setMuted(muted: boolean): void };
  moveListManager: { render(): void };
  updateStatus: (message?: string, className?: string) => void;
  updateSetupControls: () => void;
  persistGame: (result?: string, reason?: string) => void;
  applyRemoteNewGame: (data: NewGameData) => void;
  acceptDraw: () => void;
  offerDraw: () => void;
  cancelDrawOffer: () => void;
}): {
  onStateLoad: () => void;
  onMoveApplied: (move: ChessMove) => void;
  onGameOver: (message: string, result: string, reason: string) => void;
  onDrawOfferReceived: () => void;
  onDrawResponse: (accept: boolean) => void;
  onOpponentResign: (winner: string) => void;
  onClockState: (white: number, black: number, paused?: boolean) => void;
  onNewGame: (data: NewGameData) => void;
  onDrawOffer: () => void;
  onDrawCancel: () => void;
  onResign: (winner: string) => void;
} {
  const {
    gameState,
    boardUI,
    clock,
    elements,
    soundManager,
    moveListManager,
    updateStatus,
    updateSetupControls,
    persistGame,
    applyRemoteNewGame,
    acceptDraw,
    offerDraw,
    cancelDrawOffer,
  } = deps;

  return {
    onStateLoad: () => {
      updateStatus();
      moveListManager.render();
      persistGame();
    },
    onMoveApplied: (move: ChessMove) => {
      updateStatus();
      moveListManager.render();
      persistGame();
    },
    onGameOver: (message: string, result: string, reason: string) => {
      elements.status.textContent = message;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      moveListManager.render();
      clock.stop();
      updateSetupControls();
      persistGame(result, reason);
    },
    onDrawOfferReceived: () => {
      elements.status.textContent = 'Opponent offers a draw!';
      elements.status.className = 'status draw-offer';
      elements.drawBtn.textContent = 'Accept Draw';
      elements.drawBtn.onclick = () => acceptDraw();
    },
    onDrawResponse: (accept: boolean) => {
      elements.drawBtn.textContent = 'Offer Draw';
      elements.drawBtn.onclick = () => offerDraw();

      if (accept) {
        elements.status.textContent = 'Draw agreed!';
        elements.status.className = 'status game-over';
        boardUI.disableMoveInput();
        elements.newGameBtn.style.display = 'inline-block';
        elements.rematchBtn.style.display = 'inline-block';
        elements.pgnExportBtn.style.display = 'inline-block';
        clock.stop();
        updateSetupControls();
        persistGame('1/2-1/2', 'draw');
      } else {
        elements.status.textContent = 'Draw offer declined';
        elements.status.className = 'status';
      }
    },
    onOpponentResign: (winner: string) => {
      const winnerText = winner === COLOR.white ? 'White' : 'Black';
      elements.status.textContent = `Opponent resigned. ${winnerText} wins!`;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      updateSetupControls();
      persistGame(resultForWinner(winner), 'resignation');
    },
    onClockState: (white: number, black: number, paused?: boolean) => {
      if (elements.clockWhite) elements.clockWhite.textContent = formatTime(white);
      if (elements.clockBlack) elements.clockBlack.textContent = formatTime(black);
    },
    onNewGame: (data: NewGameData) => applyRemoteNewGame(data),
    onDrawOffer: () => {
      elements.status.textContent = 'Draw offered...';
      elements.status.className = 'status draw-offer';
      elements.drawBtn.textContent = 'Cancel Offer';
      elements.drawBtn.onclick = () => cancelDrawOffer();
    },
    onDrawCancel: () => {
      elements.status.textContent = 'Draw offer cancelled';
      elements.status.className = 'status';
      elements.drawBtn.textContent = 'Offer Draw';
      elements.drawBtn.onclick = () => offerDraw();
    },
    onResign: (winner: string) => {
      const winnerText = winner === COLOR.white ? 'White' : 'Black';
      elements.status.textContent = `You resigned. ${winnerText} wins!`;
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
      clock.stop();
      updateSetupControls();
      persistGame(resultForWinner(winner), 'resignation');
    },
  };
}

/** Apply a NEW_GAME received from the opponent.
 *  @param deps - Dependencies { elements, resetGameState, customMinutes }
 *  @param data - The new game data from the opponent
 */
export function applyRemoteNewGame(deps: {
  elements: {
    chessVariant: HTMLSelectElement;
    timeControl: HTMLSelectElement;
  };
  resetGameState: (config: NewGameData, announce?: boolean) => void;
  customMinutes: number | null;
}, data: NewGameData): void {
  const { elements, resetGameState, customMinutes } = deps;

  if (
    data.variant &&
    Array.from(elements.chessVariant.options).some(
      (o) => o.value === data.variant
    )
  ) {
    elements.chessVariant.value = data.variant;
  }
  if (
    data.timeControl &&
    Array.from(elements.timeControl.options).some(
      (o) => o.value === data.timeControl
    )
  ) {
    elements.timeControl.value = data.timeControl;
    if (data.timeControl === 'custom') {
      // customMinutes is tracked in app state; caller handles updates
    }
  }

  const base =
    Number.isFinite(data.base ?? NaN)
      ? data.base!
      : Number.isFinite(data.white ?? NaN)
        ? data.white!
        : 5 * 60;
  const increment = Number.isFinite(data.increment ?? NaN) ? data.increment! : 0;
  const white = Number.isFinite(data.white ?? NaN) ? data.white! : base;
  const black = Number.isFinite(data.black ?? NaN) ? data.black! : base;

  resetGameState(
    {
      variant: data.variant || 'standard',
      timeControl: data.timeControl || '1+0',
      base,
      increment,
      white,
      black,
      unlimited: data.unlimited === true,
    },
    false
  );
}
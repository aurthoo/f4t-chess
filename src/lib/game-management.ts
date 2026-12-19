/** Game management: new game, rematch, undo/redo, and persistence.
 *
 * These functions operate on the local game state, board, and clock.
 * They are NOT synced to the opponent unless explicitly called from
 * the network layer (e.g. sendNewGame broadcast).
 */

import { Chess } from 'chess.js';
import { COLOR, colorFromTurn } from './constants.js';
import {
  readTimeControlSettings,
  parseTimeControl,
  formatTime,
  getUnlimitedSentinel,
} from './time-controls.js';
import type {
  Deps,
  GameStateLike,
  ClockLike,
  BoardUILike,
  NetworkManagerLike,
  MoveListManagerLike,
  UndoRedoLike,
  Elements,
  NewGameData,
  CurrentSettings,
  TimeControlSettings,
  Snapshot,
} from '../types/deps.js';

interface GameManagementDeps {
  undoRedo: UndoRedoLike;
  boardUI: BoardUILike;
  clock: ClockLike;
  gameState: GameStateLike;
  networkManager: NetworkManagerLike;
  elements: Elements;
  moveListManager: MoveListManagerLike;
  updateStatus: (message?: string, className?: string) => void;
  updateSetupControls: () => void;
  persistGame: (result?: string, reason?: string) => void;
  offerDraw: () => void;
  readTimeControlSettings: (
    elements: Elements,
    customMinutes?: number
  ) => TimeControlSettings;
}

/** Reset the game to initial state with given time control.
 */
export function resetGameState(
  deps: GameManagementDeps,
  clock: ClockLike,
  gameState: GameStateLike,
  white: number,
  black: number,
  increment = 0,
  unlimited = false
): void {
  const { undoRedo } = deps;
  clock.reset(white, black, increment);
  clock.setUnlimited(unlimited);
  gameState.setClockTime(white, black);
  gameState.setClockIncrement(increment);
  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;
  undoRedo.reset();
}

/** Apply a new game locally and optionally broadcast the setup.
 */
export function applyNewGameState(
  deps: Deps,
  config: {
    variant?: string;
    timeControl?: string;
    base?: number;
    increment?: number;
    white?: number;
    black?: number;
    announce?: boolean;
    unlimited?: boolean;
  }
): void {
  const {
    boardUI,
    clock,
    gameState,
    networkManager,
    elements,
    moveListManager,
    updateStatus,
    updateSetupControls,
    persistGame,
    offerDraw,
  } = deps;

  deps.undoRedo.reset();

  gameState.initializeVariant(config.variant ?? 'standard');
  const startFEN = gameState.getFEN();
  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();

  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;

  resetGameState(
    deps,
    clock,
    gameState,
    config.white ?? config.base ?? 0,
    config.black ?? config.base ?? 0,
    config.increment ?? 0,
    config.unlimited ?? false
  );

  elements.status.textContent = 'New game started';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  updateStatus();

  if (config.announce !== false && !gameState.isSpectator) {
    networkManager.sendNewGame({
      variant: config.variant,
      timeControl: config.timeControl,
      base: config.base,
      increment: config.increment,
      white: config.white ?? config.base,
      black: config.black ?? config.base,
      unlimited: config.unlimited ?? false,
    });
  }

  if (gameState.isSpectator) {
    // A spectator joins the new position as a viewer; the authoritative clock
    // stays stopped/paused and is resynced by CLOCK_STATE messages.
    boardUI.disableMoveInput();
    clock.pause();
  } else {
    boardUI.enableMoveInput();
    clock.start(gameState.game);
  }

  moveListManager.render();
  updateSetupControls();
  persistGame();
}

/** Start a new game with the current selector settings.
 *  Reads the current time control from the DOM and applies it.
 */
export function newGame(deps: GameManagementDeps): void {
  const {
    boardUI,
    clock,
    gameState,
    networkManager,
    elements,
    moveListManager,
    updateStatus,
    updateSetupControls,
    persistGame,
    offerDraw,
    readTimeControlSettings,
  } = deps;

  if (gameState.isSpectator) return;

  const settings = readTimeControlSettings(elements);
  resetGameState(
    deps,
    clock,
    gameState,
    settings.base,
    settings.base,
    settings.increment,
    settings.unlimited ?? false
  );

  const startFEN = gameState.getFEN();
  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();

  deps.undoRedo.reset();

  updateStatus();
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  moveListManager.render();
  updateSetupControls();
  persistGame();

  if (!gameState.isSpectator) {
    networkManager.sendNewGame({
      variant: elements.chessVariant.value,
      timeControl: settings.label,
      base: settings.base,
      increment: settings.increment,
      white: settings.base,
      black: settings.base,
      unlimited: settings.unlimited ?? false,
    });
  }
}

/** Queue a new game until the board is ready (late NEW_GAME messages). */
export function queueNewGame(
  deps: { boardUI: { getBoard(): unknown }; applyNewGameState?: (config: unknown) => void },
  config: unknown,
  announce = true
): void {
  const { boardUI, applyNewGameState } = deps;

  if (!boardUI.getBoard()) {
    (window as unknown as Record<string, unknown>).pendingNewGame = {
      ...(config as Record<string, unknown>),
      announce,
    };
    return;
  }
  if (typeof applyNewGameState !== 'undefined') {
    applyNewGameState({ ...(config as Record<string, unknown>), announce });
  }
}

/** Offer a draw to the opponent. */
export function offerDraw(deps: { gameState: { gameOver: boolean }; networkManager: NetworkManagerLike }): void {
  const { gameState, networkManager } = deps;
  if (gameState.gameOver) return;
  networkManager.offerDraw();
}

/** Cancel a draw offer. */
export function cancelDrawOffer(deps: { gameState: { gameOver: boolean }; networkManager: NetworkManagerLike }): void {
  const { gameState, networkManager } = deps;
  if (gameState.gameOver) return;
  networkManager.cancelDrawOffer();
}

/** Accept a draw offer. */
export function acceptDraw(deps: { networkManager: NetworkManagerLike }): void {
  const { networkManager } = deps;
  networkManager.acceptDraw();
}

/** Resign the game. */
export function resign(deps: { networkManager: NetworkManagerLike }): void {
  const { networkManager } = deps;
  networkManager.resign();
}

/** Export the current game as PGN. */
export function exportPGN(deps: { gameState: { getPGN(): string } }): void {
  const { gameState } = deps;
  const pgn = gameState.getPGN();
  const element = document.createElement('a');
  element.setAttribute('href', 'data/pgn,' + encodeURIComponent(pgn));
  element.setAttribute('download', 'game.pgn');
  element.style.display = 'none';
  document.body.appendChild(element);
  element.click();
  document.body.removeChild(element);
}

/** Undo the last move on the local board view (local-only, not synced). */
export function undoMove(deps: {
  gameState: { getFEN(): string };
  boardUI: { setPosition(fen: string, animate?: boolean): void; clearHighlights(): void };
  moveListManager: { render(): void };
  updateStatus: () => void;
  updateSetupControls: () => void;
  undoRedo: UndoRedoLike;
}): void {
  const { gameState, boardUI, moveListManager, updateStatus, updateSetupControls, undoRedo } = deps;

  if (!undoRedo.undo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Redo the last undone move on the local board view (local-only, not synced). */
export function redoMove(deps: {
  gameState: { getFEN(): string };
  boardUI: { setPosition(fen: string, animate?: boolean): void; clearHighlights(): void };
  moveListManager: { render(): void };
  updateStatus: () => void;
  updateSetupControls: () => void;
  undoRedo: UndoRedoLike;
}): void {
  const { gameState, boardUI, moveListManager, updateStatus, updateSetupControls, undoRedo } = deps;

  if (!undoRedo.redo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Build the settings needed by the persistence snapshot. */
export function currentSettings(deps: {
  gameState: { chessVariant: string };
  readTimeControlSettings: (elements: Elements, customMinutes?: number) => TimeControlSettings;
  elements: Elements;
}): CurrentSettings {
  const { gameState, readTimeControlSettings, elements } = deps;
  const settings = readTimeControlSettings(elements);
  return {
    variant: gameState.chessVariant,
    timeControl: settings.label,
    base: settings.base,
    increment: settings.increment,
    unlimited: settings.unlimited ?? false,
    white: 0,
    black: 0,
  };
}

/** Save the current position, clocks, sequence, and settings. */
export function persistGame(deps: Deps, result?: string | null, reason?: string | null): void {
  const { gameState, clock, currentSettings, createSnapshot, saveSnapshot, matchController } = deps;

  const snapshot = createSnapshot(
    gameState,
    clock,
    currentSettings(),
    result,
    reason
  );
  if (matchController) {
    snapshot.matchId = matchController.matchId ?? undefined;
    snapshot.authorityRole = matchController.localRole;
  }
  saveSnapshot(sessionStorage, snapshot);
}
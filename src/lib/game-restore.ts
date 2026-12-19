/** Game restoration from persisted snapshot.
 *
 * Handles restoring a game from sessionStorage snapshot.
 */

import { COLOR } from './constants.js';
import { restoreSnapshot } from './persistence.js';
import { formatTime } from './time-controls.js';
import type {
  GameStateLike,
  ClockLike,
  BoardUILike,
  MoveListManagerLike,
  UndoRedoLike,
  Elements,
  Snapshot,
} from '../types/deps.js';

interface GameRestoreDeps {
  gameState: GameStateLike;
  clock: ClockLike;
  boardUI: BoardUILike;
  elements: Elements;
  moveListManager: MoveListManagerLike;
  undoRedo: UndoRedoLike;
  updateStatus: (message?: string, className?: string) => void;
  updateSetupControls: () => void;
}

/** Restore a snapshot into the live game, board, clock, and UI.
 *  @param deps - Dependencies
 *  @param snapshot - The persisted snapshot
 *  @returns Whether restoration was successful
 */
export function restorePersistedGame(deps: GameRestoreDeps, snapshot: Snapshot): boolean {
  const {
    gameState,
    clock,
    boardUI,
    elements,
    moveListManager,
    undoRedo,
    updateStatus,
    updateSetupControls,
  } = deps;

  if (!restoreSnapshot(gameState, clock, snapshot)) return false;
  undoRedo.reset();

  if (
    snapshot.variant &&
    Array.from(elements.chessVariant.options).some((o) => o.value === snapshot.variant)
  ) {
    elements.chessVariant.value = snapshot.variant;
  }
  if (
    snapshot.timeControl &&
    Array.from(elements.timeControl.options).some((o) => o.value === snapshot.timeControl)
  ) {
    elements.timeControl.value = snapshot.timeControl;
    // Restore the unlimited flag from the saved snapshot
    clock.setUnlimited(snapshot.unlimited ?? false);
  }

  if (gameState.isSpectator) {
    boardUI.disableMoveInput();
    clock.pause();
    elements.status.textContent = 'Joined as spectator';
    elements.status.className = 'status';
    elements.newGameBtn.style.display = 'none';
    elements.rematchBtn.style.display = 'none';
    elements.pgnExportBtn.style.display = 'none';
  } else if (gameState.gameOver) {
    boardUI.disableMoveInput();
    clock.stop();
    const details = gameState.getGameOverDetails();
    const result = snapshot.result ?? details?.result ?? '';
    const reason = snapshot.reason ?? details?.reason ?? '';
    elements.status.textContent = result
      ? gameOverMessage(result, reason)
      : 'Game over';
    elements.status.className = 'status game-over';
    elements.newGameBtn.style.display = 'inline-block';
    elements.rematchBtn.style.display = 'inline-block';
    elements.pgnExportBtn.style.display = 'inline-block';
  } else {
    boardUI.enableMoveInput();
    clock.start(gameState.game);
    elements.newGameBtn.style.display = 'none';
    elements.rematchBtn.style.display = 'none';
    elements.pgnExportBtn.style.display = 'none';
    elements.status.textContent =
      gameState.getTurnColor() === gameState.myColor
        ? 'Your turn'
        : 'Opponent turn';
    elements.status.className = 'status';
  }

  moveListManager.render();
  updateStatus();
  updateSetupControls();
  return true;
}

/** Generate game over message from result and reason. */
function gameOverMessage(result: string, reason: string | null): string {
  if (result === '1-0') return `White wins by ${reason}!`;
  if (result === '0-1') return `Black wins by ${reason}!`;
  if (result === '1/2-1/2') return `Draw by ${reason}!`;
  return 'Game over';
}
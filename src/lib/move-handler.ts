/** Move input handler - handles user move input from the board.
 *
 * This is the bridge between the cm-chessboard move input events
 * and the game logic.
 */

import { INPUT_EVENT_TYPE } from './constants.js';
import type {
  GameStateLike,
  BoardUILike,
  ClockLike,
  SoundManagerLike,
  NetworkManagerLike,
  MoveListManagerLike,
  MoveInputHandler,
  ChessMove,
} from '../types/deps.js';

interface MoveHandlerDeps {
  gameState: GameStateLike;
  boardUI: BoardUILike;
  clock: ClockLike;
  soundManager: SoundManagerLike;
  networkManager: NetworkManagerLike;
  moveListManager: MoveListManagerLike;
  updateStatus: (message?: string, className?: string) => void;
  persistGame: (result?: string, reason?: string) => void;
}

/** Create a move input handler.
 *  @param deps - Dependencies
 *  @returns The move input handler function
 */
export function createMoveInputHandler(deps: MoveHandlerDeps): MoveInputHandler {
  const {
    gameState,
    boardUI,
    clock,
    soundManager,
    networkManager,
    moveListManager,
    updateStatus,
    persistGame,
  } = deps;

  let lastMovePlayed = false;

  return function handleMoveInput(event: Parameters<MoveInputHandler>[0]): boolean {
    if (!gameState.canMove()) return false;

    // Only allow moves on our turn
    switch (event.type) {
      case INPUT_EVENT_TYPE.moveInputStarted: {
        lastMovePlayed = false;
        // Show legal moves for the selected piece
        const square = event.square;
        if (square) {
          boardUI.showLegalMoves(square, gameState.game);
        }
        return true;
      }

      case INPUT_EVENT_TYPE.validateMoveInput: {
        // Validate the move with chess.js
        // Only include promotion if it's provided (for pawn promotions)
        const moveData: { from: string; to: string; promotion?: string } = {
          from: event.squareFrom ?? '',
          to: event.squareTo ?? '',
        };
        if (event.promotion) {
          moveData.promotion = event.promotion;
        }
        const move = gameState.makeMove(moveData);

        if (move) {
          lastMovePlayed = true;

          // Award increment before syncing so the payload includes it.
          clock.addIncrement(gameState.myColor ?? 'w');

          // Increment move sequence for sync
          gameState.incrementSequence();

          // Play move/capture sound
          soundManager.playMoveSound(move);

          // Valid move - send to opponent with sequence number
          boardUI.clearHighlights();
          boardUI.highlightLastMove(move.from, move.to);
          updateStatus();
          networkManager.sendMove(move);
          networkManager.checkGameOver();
          moveListManager.render();
          persistGame();

          return true;
        }
        lastMovePlayed = false;
        return false;
      }

      case INPUT_EVENT_TYPE.moveInputCanceled:
        boardUI.clearHighlights();
        lastMovePlayed = false;
        return true;

      case INPUT_EVENT_TYPE.moveInputFinished:
        if (!lastMovePlayed) boardUI.clearHighlights();
        lastMovePlayed = false;
        return true;
    }
    return true;
  };
}
/** Move input handler - handles user move input from the board.
 *
 * This is the bridge between the cm-chessboard move input events
 * and the game logic.
 */
import type { GameStateLike, BoardUILike, ClockLike, SoundManagerLike, NetworkManagerLike, MoveListManagerLike, MoveInputHandler } from '../types/deps.js';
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
export declare function createMoveInputHandler(deps: MoveHandlerDeps): MoveInputHandler;
export {};
//# sourceMappingURL=move-handler.d.ts.map
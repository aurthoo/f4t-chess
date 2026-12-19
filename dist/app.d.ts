/**
 * Chess Game - Free4Talk External App
 * Main entry point - wires together all modules
 */
import { BoardUI } from './lib/board-ui.js';
import { Clock } from './lib/clock.js';
import { GameState } from './lib/game-state.js';
import { NetworkManager } from './lib/network.js';
import { soundManager } from './lib/sound.js';
import { newGame } from './lib/game-management.js';
import { MatchController } from './lib/match-controller.js';
declare const gameState: GameState;
declare const boardUI: BoardUI;
declare const clock: Clock;
declare const matchController: MatchController;
declare const networkManager: NetworkManager;
/** Initialize the application */
declare function init(): Promise<void>;
export { boardUI, clock, gameState, init, networkManager, matchController, newGame, soundManager, };
//# sourceMappingURL=app.d.ts.map
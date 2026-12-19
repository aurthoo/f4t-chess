/** Free4Talk event handlers - handles all Free4Talk protocol events.
 *
 * This module sets up all the event listeners for the Free4Talk client.
 */

import { Free4TalkClient, ROLE, DISPLAY_MODE } from './free4talk-client.js';
import { COLOR } from './constants.js';
import type {
  GameStateLike,
  BoardUILike,
  ClockLike,
  NetworkManagerLike,
  SoundManagerLike,
  MatchControllerLike,
  Elements,
  MoveInputHandler,
  Snapshot,
} from '../types/deps.js';

interface Free4TalkHandlerDeps {
  gameState: GameStateLike;
  boardUI: BoardUILike;
  clock: ClockLike;
  networkManager: NetworkManagerLike;
  soundManager: SoundManagerLike;
  elements: Elements;
  moveListManager: { render(): void };
  undoRedo: { reset(): void };
  handleMoveInput: MoveInputHandler;
  updateStatus: (message?: string, className?: string) => void;
  updateSetupControls: () => void;
  applyNewGameState: (config: Record<string, unknown>, announce?: boolean) => void;
  newGame: () => void;
  restorePersistedGame: (snapshot: Snapshot) => boolean;
  loadSnapshot: (storage?: Storage) => Snapshot | null;
  persistGame: (result?: string, reason?: string) => void;
  onClockTick: (white: number, black: number) => void;
  onTimeLoss: (winner: string) => void;
  lastTimeControl: string | null;
  customMinutes: number | null;
  matchController: MatchControllerLike;
}

/** Set up all Free4Talk event handlers.
 *  @param deps - Dependencies containing all app modules and state
 */
export function setupFree4TalkHandlers(deps: Free4TalkHandlerDeps): void {
  const {
    gameState,
    boardUI,
    clock,
    networkManager,
    soundManager,
    elements,
    moveListManager,
    undoRedo,
    handleMoveInput,
    updateStatus,
    updateSetupControls,
    applyNewGameState,
    newGame,
    restorePersistedGame,
    loadSnapshot,
    persistGame,
    onClockTick,
    onTimeLoss,
    lastTimeControl,
    customMinutes,
    matchController,
  } = deps;

  let hasRestoredGame = false;
  let persistedSnapshot: Snapshot | null = null;
  let pendingNewGame: Record<string, unknown> | null = null;

  // Restore the last game before the room/role handlers can start a new one.
  persistedSnapshot = loadSnapshot();
  setInterval(() => {
    if (clock.isArmed() && !gameState.gameOver) persistGame();
  }, 5000);

  // Setup controls are enabled until the first game starts.
  elements.timeControl.disabled = false;
  elements.chessVariant.disabled = false;
  updateSetupControls();

  // Set up clock callbacks
  clock.onTick(onClockTick);
  clock.onTimeLoss(onTimeLoss);

  // Set up Free4Talk event handlers
  Free4TalkClient.on('me', async (me: unknown) => {
    console.log('My info:', me);
    const m = me as Record<string, unknown>;
    // Set color based on role: Owner = White, Guest = Black, Spectator = none.
    const isSpectator = m.role === ROLE.SPECTATOR;
    gameState.myColor = isSpectator
      ? null
      : m.role === ROLE.OWNER
        ? COLOR.white
        : COLOR.black;
    networkManager.setMyColor(gameState.myColor);

    // Spectators view from White's orientation but never control the board.
    await boardUI.init(
      'board',
      isSpectator ? COLOR.white : (gameState.myColor as string),
      handleMoveInput
    );
    updateStatus();
    boardUI.disableMoveInput();

    // Restore the last game before a NEW_GAME (if one is queued) takes over.
    if (
      persistedSnapshot &&
      !hasRestoredGame &&
      restorePersistedGame(persistedSnapshot)
    ) {
      persistedSnapshot = null;
    }

    // A NEW_GAME can arrive before the board is initialized; apply it now.
    if (pendingNewGame) {
      const pending = pendingNewGame;
      pendingNewGame = null;
      applyNewGameState(
        pending as Record<string, unknown>,
        (pending as Record<string, unknown>).announce === true
      );
    }
  });

  Free4TalkClient.on('participant-list', ((list: unknown) => {
    console.log('Participants:', list);
    const isSpectator = Free4TalkClient.isSpectator();

    // Guests and spectators need the current position after joining.
    if (
      (Free4TalkClient.isGuest() || isSpectator) &&
      boardUI.getBoard()
    ) {
      networkManager.requestSync();
    }

    if (isSpectator && !gameState.isSpectator) {
      gameState.isSpectator = true;
      networkManager.setSpectator(true);
      elements.status.textContent = 'Joined as spectator';
      elements.status.className = 'status';
      updateSetupControls();
    } else if (!isSpectator && gameState.isSpectator) {
      gameState.isSpectator = false;
      networkManager.setSpectator(false);
      updateSetupControls();
      if (!gameState.gameOver) {
        const turn = gameState.getTurnColor();
        elements.status.textContent =
          turn === gameState.myColor ? 'Your turn' : 'Opponent turn';
        elements.status.className = 'status';
      }
    }
  }) as (...args: unknown[]) => void);

  Free4TalkClient.on('display-mode', ((mode: unknown) => {
    console.log('Display mode:', mode);
    const m = mode as string;

    if (m === DISPLAY_MODE.MINIMIZED) {
      soundManager.setMuted(true);
      elements.status.textContent = 'Your turn (app minimized)';
      elements.status.className = 'status';

      // Pause the authoritative clock so minimizing does not cost time.
      if (
        !gameState.isSpectator &&
        clock.isArmed() &&
        !gameState.gameOver
      ) {
        clock.pause();
        const now = clock.getTime();
        networkManager.sendClockState(now.white, now.black, true);
      }
    } else {
      soundManager.setMuted(false);

      if (
        !gameState.isSpectator &&
        clock.isArmed() &&
        !gameState.gameOver
      ) {
        clock.resume();
        const now = clock.getTime();
        networkManager.sendClockState(now.white, now.black, false);
      }

      if (!gameState.gameOver) {
        const turn = gameState.getTurnColor();
        elements.status.textContent = gameState.isSpectator
          ? 'Spectator'
          : turn === gameState.myColor
            ? 'Your turn'
            : 'Opponent turn';
        elements.status.className = 'status';
      }
      updateStatus();
    }
  }) as (...args: unknown[]) => void);

  Free4TalkClient.on('ready', (() => {
    console.log('Free4Talk ready');
    // The owner starts the first game; a restored game is re-announced instead.
    if (Free4TalkClient.isOwner()) {
      if (hasRestoredGame) {
        networkManager.sendGameState();
      } else {
        newGame();
      }
    }
  }) as (...args: unknown[]) => void);

  Free4TalkClient.on('message', ((msg: unknown) => {
    networkManager.handleMessage(msg as { from: string; data: unknown });
  }) as (...args: unknown[]) => void);

  // Notify Free4Talk we're ready
  Free4TalkClient.sendReady();
}
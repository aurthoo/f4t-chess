/** Free4Talk event handlers - handles all Free4Talk protocol events.
 *  This module sets up all the event listeners for the Free4Talk client.
 */

import { Free4TalkClient, ROLE, DISPLAY_MODE } from '../assets/free4talk-client.js';
import { COLOR } from './constants.js';
import { createProfileIframe } from './player-identity.js';

/** Set up all Free4Talk event handlers.
 *  @param {Object} deps - Dependencies containing all app modules and state
 */
export function setupFree4TalkHandlers(deps) {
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
    updatePlayerIndicators,
    updateSetupControls,
    applyNewGameState,
    newGame,
    restorePersistedGame,
    loadSnapshot,
    persistGame,
    onClockTick,
    onTimeLoss,
  } = deps;

  let hasRestoredGame = false;
  let persistedSnapshot = null;
  let pendingNewGame = null;

  // Restore the last game before the room/role handlers can start a new one.
  persistedSnapshot = loadSnapshot(sessionStorage);
  setInterval(() => {
    if (clock.isArmed() && !gameState.gameOver) persistGame();
  }, 5000);

  // Setup controls are enabled until the first game starts.
  elements.timeControl.disabled = false;
  elements.chessVariant.disabled = false;
  updateSetupControls();

  const rerenderProfiles = () => {
    const state = Free4TalkClient.getState();
    const meId = state.me.id;
    const participants = Array.isArray(state.participantList)
      ? state.participantList
      : [];
    const opponent = meId
      ? participants.find(participant => participant.id !== meId)
      : null;

    const render = (container, id, type) => {
      if (!container) return;
      container.replaceChildren();
      if (id) container.append(createProfileIframe(id, type));
    };

    render(elements.playerNameProfile, meId, 'name');
    render(elements.playerAvatarProfile, meId, 'avatar');
    render(elements.opponentNameProfile, opponent?.id, 'name');
    render(elements.opponentAvatarProfile, opponent?.id, 'avatar');
  };

  // Set up clock callbacks
  clock.onTick(onClockTick);
  clock.onTimeLoss(onTimeLoss);

  // Set up Free4Talk event handlers
  Free4TalkClient.on('me', async me => {
    console.log('My info:', me);
    // Set color based on role: Owner = White, Guest = Black, Spectator = none.
    const isSpectator = me.role === ROLE.SPECTATOR;
    gameState.myColor = isSpectator
      ? null
      : me.role === ROLE.OWNER
        ? COLOR.white
        : COLOR.black;
    networkManager.setMyColor(gameState.myColor);

    updatePlayerIndicators();
    rerenderProfiles();

    // Spectators view from White's orientation but never control the board.
    await boardUI.init(
      'board',
      isSpectator ? COLOR.white : gameState.myColor,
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
      applyNewGameState({ ...pending, announce: pending.announce === true });
    }
  });

  Free4TalkClient.on('participant-list', list => {
    console.log('Participants:', list);
    rerenderProfiles();
    const isSpectator = Free4TalkClient.isSpectator();

    // Guests and spectators need the current position after joining.
    if ((Free4TalkClient.isGuest() || isSpectator) && boardUI.getBoard()) {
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
  });

  Free4TalkClient.on('display-mode', mode => {
    console.log('Display mode:', mode);

    if (mode === DISPLAY_MODE.MINIMIZED) {
      soundManager.setMuted(true);
      elements.status.textContent = 'Your turn (app minimized)';
      elements.status.className = 'status';

      // Pause the authoritative clock so minimizing does not cost time.
      if (!gameState.isSpectator && clock.isArmed() && !gameState.gameOver) {
        clock.pause();
        const now = clock.getTime();
        networkManager.sendClockState(now.white, now.black, true);
      }
    } else {
      soundManager.setMuted(false);

      if (!gameState.isSpectator && clock.isArmed() && !gameState.gameOver) {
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
  });

  Free4TalkClient.on('ready', () => {
    console.log('Free4Talk ready');
    // The owner starts the first game; a restored game is re-announced instead.
    if (Free4TalkClient.isOwner()) {
      if (hasRestoredGame) {
        networkManager.sendGameState();
      } else {
        newGame();
      }
    }
  });

  Free4TalkClient.on('message', msg => networkManager.handleMessage(msg));

  // Notify Free4Talk we're ready
  Free4TalkClient.sendReady();
}
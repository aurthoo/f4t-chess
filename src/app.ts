/**
 * Chess Game - Free4Talk External App
 * Main entry point - wires together all modules
 */

import { BoardUI } from './lib/board-ui.js';
import { createClockTickHandler, createTimeLossHandler } from './lib/clock-management.js';
import { Clock } from './lib/clock.js';
import { Free4TalkClient } from './lib/free4talk-client.js';
import { setupFree4TalkHandlers } from './lib/free4talk-handler.js';
import {
  acceptDraw,
  applyNewGameState as applyNewGameStateFn,
  cancelDrawOffer,
  currentSettings,
  exportPGN,
  newGame,
  offerDraw,
  persistGame,
  redoMove,
  resign,
  undoMove,
} from './lib/game-management.js';
import { restorePersistedGame } from './lib/game-restore.js';
import { GameState } from './lib/game-state.js';
import { MATCH_STATES, MatchController } from './lib/match-controller.js';
import { isMatchEnvelope } from './lib/match-protocol.js';
import { createMoveInputHandler } from './lib/move-handler.js';
import { MoveListManager } from './lib/move-list.js';
import { applyRemoteNewGame, createNetworkUICallbacks } from './lib/network-callbacks.js';
import { NetworkManager } from './lib/network.js';
import {
  createSnapshot,
  isRecoverableAuthoritySnapshot,
  loadSnapshot,
  reconcileAuthorityPresence,
  restoreSnapshot,
  saveSnapshot,
} from './lib/persistence.js';
import { soundManager } from './lib/sound.js';
import { formatTime, readTimeControlSettings } from './lib/time-controls.js';
import { cacheElements, updateSetupControls, updateStatus } from './lib/ui-setup.js';
import { UndoRedo } from './lib/undo-redo.js';
import type { Deps, Elements, NewGameData, Snapshot } from './types/deps.js';

// DOM elements cache
const elements: Elements = {
  board: document.getElementById('board') as HTMLElement,
  moveListDiv: document.getElementById('move-list') as HTMLElement,
  moveListPanel: document.getElementById('move-list-panel') as HTMLElement,
  status: document.getElementById('status') as HTMLElement,
  clockWhite: document.getElementById('clockWhite') as HTMLElement,
  clockBlack: document.getElementById('clockBlack') as HTMLElement,
  drawBtn: document.getElementById('drawBtn') as HTMLButtonElement,
  resignBtn: document.getElementById('resignBtn') as HTMLButtonElement,
  undoBtn: document.getElementById('undoBtn') as HTMLButtonElement,
  redoBtn: document.getElementById('redoBtn') as HTMLButtonElement,
  newGameBtn: document.getElementById('newGameBtn') as HTMLButtonElement,
  rematchBtn: document.getElementById('rematchBtn') as HTMLButtonElement,
  pgnExportBtn: document.getElementById('pgnExportBtn') as HTMLButtonElement,
  timeControl: document.getElementById('timeControl') as HTMLSelectElement,
  chessVariant: document.getElementById('chessVariant') as HTMLSelectElement,
  turn: document.getElementById('turn') as HTMLElement,
  pgn: document.getElementById('pgn') as HTMLElement,
  fen: document.getElementById('fen') as HTMLElement,
  playerId: document.getElementById('player-id') ?? undefined,
  appVersion: document.getElementById('app-version') as HTMLElement,
  appAuthor: document.getElementById('app-author') as HTMLElement,
};

// Core modules
const gameState = new GameState();
const undoRedo = new UndoRedo(gameState);
const boardUI = new BoardUI();
const clock = new Clock();
const matchController = new MatchController({
  send: (envelope) =>
    Free4TalkClient.broadcast(envelope, { protocol: Free4TalkClient.PROTOCOL.TCP }),
});
boardUI.setMoveInputGuard(
  () => matchController.getState() === MATCH_STATES.STARTED && gameState.canMove(),
);

const moveListManager = new MoveListManager(
  null, // will be set after DOM ready
  null,
  gameState,
);

// Network manager - callbacks will be set after creation
const networkManager = new NetworkManager(gameState, boardUI, clock, soundManager, {
  onStateLoad: () => {},
  onMoveApplied: () => {},
  onGameOver: () => {},
  onDrawOfferReceived: () => {},
  onDrawResponse: () => {},
  onOpponentResign: () => {},
  onClockState: () => {},
  onNewGame: () => {},
  onDrawOffer: () => {},
  onDrawCancel: () => {},
  onResign: () => {},
});

// Create handler functions with dependencies
const deps: Deps = {
  // Core modules
  gameState,
  boardUI,
  clock,
  networkManager,
  soundManager,
  elements,
  moveListManager,
  undoRedo,
  matchController,

  // Time control
  readTimeControlSettings: (els: Elements, customMinutes?: number) =>
    readTimeControlSettings(els, customMinutes),
  formatTime,

  // Persistence
  createSnapshot,
  saveSnapshot,
  loadSnapshot,
  restoreSnapshot,

  // UI functions
  cacheElements,
  updateStatus: (message?: string, className?: string) => updateStatus(message, className),
  updateSetupControls: () =>
    updateSetupControls(
      elements,
      gameState.isSpectator,
      clock.isArmed() && !gameState.gameOver,
      gameState.gameOver,
      undoRedo.canUndo(),
      undoRedo.canRedo(),
    ),

  // Game management functions
  applyNewGameState: (config: NewGameData, announce?: boolean) =>
    applyNewGameStateFn(deps, { ...config, announce }),
  resetGameState: (config: NewGameData, announce?: boolean) =>
    applyNewGameStateFn(deps, { ...config, announce }),
  newGame: () => newGame(deps),
  offerDraw: () => offerDraw(deps),
  cancelDrawOffer: () => cancelDrawOffer(deps),
  acceptDraw: () => acceptDraw(deps),
  resign: () => resign(deps),
  undoMove: () => undoMove(deps),
  redoMove: () => redoMove(deps),
  exportPGN: () => exportPGN(deps),
  currentSettings: () => currentSettings(deps),
  persistGame: (result?, reason?) => persistGame(deps, result, reason),

  // Move handler
  handleMoveInput: null as unknown as (event: unknown) => boolean,

  // Restore
  restorePersistedGame: (snapshot: Snapshot) => {
    const restored = restorePersistedGame(deps, snapshot);
    if (restored) {
      const history = gameState.getHistory({ verbose: true });
      const lastMove = history.length > 0 ? history[history.length - 1] : null;
      boardUI.projectPosition(
        gameState.getFEN(),
        lastMove ? { from: lastMove.from, to: lastMove.to } : null,
      );
    }
    return restored;
  },

  // Network callbacks
  applyRemoteNewGame: (data) => applyRemoteNewGame(deps, data),

  // Custom minutes for custom time control
  customMinutes: null,
  lastTimeControl: null,
};

undoRedo.onChange = () => {
  deps.updateSetupControls();
};

// Create move input handler
deps.handleMoveInput = createMoveInputHandler(deps);

// Create clock handlers
const onClockTick = createClockTickHandler({
  gameState,
  clock,
  elements,
  networkManager,
  Free4TalkClient,
});
const onTimeLoss = createTimeLossHandler({
  gameState,
  clock,
  boardUI,
  elements,
  networkManager,
  Free4TalkClient,
  persistGame: (result?: string, reason?: string) => persistGame(deps, result, reason),
});

// Create network UI callbacks
const networkUICallbacks = createNetworkUICallbacks(deps);
networkManager.uiCallbacks = networkUICallbacks;

/** Update challenge/lobby UI and pre-start move input. */
function updateMatchUI(): void {
  const snapshot = matchController.getSnapshot();
  if (
    snapshot.state === MATCH_STATES.STARTED &&
    snapshot.matchId &&
    matchController.localId &&
    snapshot.opponentId
  ) {
    const ownerId =
      matchController.localRole === 'OWNER' ? matchController.localId : snapshot.opponentId;
    const guestId =
      matchController.localRole === 'GUEST' ? matchController.localId : snapshot.opponentId;
    networkManager.setMatchContext({
      active: true,
      matchId: snapshot.matchId,
      participantIds: [matchController.localId, snapshot.opponentId],
      localId: matchController.localId,
      isOwner: matchController.localRole === 'OWNER',
      matchState: snapshot.state,
      assignedPlayers: { white: ownerId, black: guestId },
    });
  } else {
    networkManager.setMatchContext({});
  }
  const matchStatus = document.getElementById('match-status');
  const challengeBtn = document.getElementById('challengeBtn') as HTMLButtonElement | null;
  const acceptBtn = document.getElementById('acceptChallengeBtn') as HTMLButtonElement | null;
  const declineBtn = document.getElementById('declineChallengeBtn') as HTMLButtonElement | null;
  const cancelBtn = document.getElementById('cancelChallengeBtn') as HTMLButtonElement | null;
  const startBtn = document.getElementById('startMatchBtn') as HTMLButtonElement | null;
  if (matchStatus) {
    const copy: Record<string, string> = {
      [MATCH_STATES.LOBBY]: 'Lobby',
      [MATCH_STATES.CHALLENGE_SENT]: 'Challenge sent',
      [MATCH_STATES.CHALLENGE_RECEIVED]: 'Challenge received',
      [MATCH_STATES.START_PENDING]: 'Waiting for start.',
      [MATCH_STATES.STARTED]: 'Match started.',
      [MATCH_STATES.PAUSED]: 'Match paused.',
      [MATCH_STATES.FINISHED]: 'Match finished.',
    };
    const fallback = copy[MATCH_STATES.LOBBY] ?? 'Lobby';
    matchStatus.textContent = copy[snapshot.state] ?? fallback;
  }
  if (challengeBtn) challengeBtn.disabled = snapshot.state !== MATCH_STATES.LOBBY;
  if (acceptBtn) acceptBtn.disabled = snapshot.state !== MATCH_STATES.CHALLENGE_RECEIVED;
  if (declineBtn) declineBtn.disabled = snapshot.state !== MATCH_STATES.CHALLENGE_RECEIVED;
  if (cancelBtn)
    cancelBtn.disabled = ![
      MATCH_STATES.CHALLENGE_SENT,
      MATCH_STATES.CHALLENGE_RECEIVED,
      MATCH_STATES.START_PENDING,
    ].some((s) => s === snapshot.state);
  if (startBtn)
    startBtn.disabled =
      snapshot.state !== MATCH_STATES.START_PENDING || matchController.localRole !== 'OWNER';

  const lobbyStarted = snapshot.state === MATCH_STATES.STARTED;
  [challengeBtn, acceptBtn, declineBtn, cancelBtn, startBtn].forEach((btn) => {
    if (btn) btn.style.display = lobbyStarted ? 'none' : 'inline-block';
  });

  if (snapshot.state === MATCH_STATES.STARTED) boardUI.enableMoveInput();
  else boardUI.disableMoveInput();
}

/** Initialize the application */
async function init(): Promise<void> {
  // Cache DOM elements
  cacheElements(elements);

  // Initialize move list manager with DOM elements
  moveListManager.moveListDiv = elements.moveListDiv;
  moveListManager.moveListPanel = elements.moveListPanel;

  // Show app version from package.json
  try {
    const res = await fetch('./package.json');
    if (res.ok) {
      const pkg = await res.json();
      if (elements.appVersion && pkg.version) {
        elements.appVersion.textContent = `v${pkg.version}`;
      }
      if (elements.appAuthor && pkg.author) {
        elements.appAuthor.textContent = pkg.author;
      }
    }
  } catch {
    // version unavailable; keep placeholder
  }

  updateMatchUI();

  Free4TalkClient.on('me', (me: unknown) => {
    const meInfo = me as { id: string; role: string };
    matchController.localId = meInfo.id;
    matchController.localRole = meInfo.role;
    updateMatchUI();
  });
  Free4TalkClient.on('participant-list', (participants: unknown) => {
    const parts = participants as Array<{ id: string; role: string }>;
    matchController.setParticipants(parts);
    const authorityPresent = parts.some(
      (participant) =>
        participant && typeof participant === 'object' && participant.role === 'OWNER',
    );
    const persistedMatchSnapshot = loadSnapshot(sessionStorage);
    if (
      matchController.getState() === MATCH_STATES.LOBBY &&
      matchController.localRole === 'OWNER' &&
      authorityPresent &&
      persistedMatchSnapshot &&
      isRecoverableAuthoritySnapshot(persistedMatchSnapshot) &&
      deps.restorePersistedGame(persistedMatchSnapshot)
    ) {
      matchController.matchId = persistedMatchSnapshot.matchId ?? null;
      const opponent = parts.find((p) => p.id !== matchController.localId);
      matchController.opponentId = opponent ? opponent.id : null;
      matchController.state = MATCH_STATES.STARTED;
      clock.resume();
    } else if (matchController.getState() === MATCH_STATES.STARTED && !authorityPresent) {
      matchController.state = MATCH_STATES.PAUSED;
      clock.pause();
      deps.persistGame();
      const matchStatus = document.getElementById('match-status');
      if (matchStatus) matchStatus.textContent = 'Match paused: host disconnected';
    } else if (
      matchController.getState() === MATCH_STATES.PAUSED &&
      matchController.localRole === 'OWNER' &&
      authorityPresent
    ) {
      const snapshot = loadSnapshot(sessionStorage);
      const reconciliation = reconcileAuthorityPresence({
        localRole: matchController.localRole,
        authorityPresent,
        snapshot,
      });
      if (reconciliation.resume && snapshot) {
        matchController.resumeMatch();
        clock.resume();
      } else if (reconciliation.state === 'ABANDONED') {
        matchController.finishMatch();
      }
    }
    updateMatchUI();
  });
  Free4TalkClient.on('message', (message: unknown) => {
    const envelope = (message as { data?: unknown })?.data ?? message;
    if (!isMatchEnvelope(envelope)) return;
    if (matchController.handleEnvelope(envelope)) updateMatchUI();
  });

  // Set up button handlers
  elements.drawBtn.onclick = deps.offerDraw;
  elements.resignBtn.onclick = deps.resign;
  elements.undoBtn.onclick = deps.undoMove;
  elements.redoBtn.onclick = deps.redoMove;
  elements.newGameBtn.onclick = deps.newGame;
  elements.rematchBtn.onclick = deps.newGame; // rematch = new game with same settings
  elements.pgnExportBtn.onclick = deps.exportPGN;
  const challengeBtn = document.getElementById('challengeBtn') as HTMLButtonElement | null;
  if (challengeBtn) {
    challengeBtn.onclick = () => {
      matchController.offerChallenge({
        timeControl: elements.timeControl.value,
        variant: elements.chessVariant.value,
      });
      updateMatchUI();
    };
  }
  const acceptBtn = document.getElementById('acceptChallengeBtn') as HTMLButtonElement | null;
  if (acceptBtn) {
    acceptBtn.onclick = () => {
      const participantId =
        matchController.localRole === 'OWNER'
          ? matchController.opponentId
          : matchController.localId;
      if (participantId && matchController.matchId) {
        matchController.acceptChallenge(matchController.matchId, participantId);
      }
      updateMatchUI();
    };
  }
  const declineBtn = document.getElementById('declineChallengeBtn') as HTMLButtonElement | null;
  if (declineBtn) {
    declineBtn.onclick = () => {
      if (matchController.matchId) {
        matchController.declineChallenge(matchController.matchId, matchController.localId);
      }
      updateMatchUI();
    };
  }
  const cancelBtn = document.getElementById('cancelChallengeBtn') as HTMLButtonElement | null;
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      matchController.cancelChallenge();
      updateMatchUI();
    };
  }
  const startBtn = document.getElementById('startMatchBtn') as HTMLButtonElement | null;
  if (startBtn) {
    startBtn.onclick = () => {
      if (matchController.startMatch()) deps.persistGame();
      updateMatchUI();
    };
  }
  elements.pgnExportBtn.onclick = deps.exportPGN;
  elements.timeControl.onchange = () => {
    const selected = elements.timeControl.value;
    if (selected === 'custom') {
      const minutes = prompt('Enter minutes per player:');
      if (minutes === null) {
        elements.timeControl.value = deps.lastTimeControl ?? '1+0';
        return;
      }
      const parsedMinutes = parseInt(minutes, 10);
      if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
        elements.timeControl.value = deps.lastTimeControl ?? '1+0';
        return;
      }
      deps.customMinutes = parsedMinutes;
      deps.lastTimeControl = 'custom';
    } else {
      deps.customMinutes = null;
      deps.lastTimeControl = selected;
    }
  };
  elements.chessVariant.onchange = () => {
    if (clock.isArmed() && !gameState.gameOver) return;
    updateStatus();
  };

  // Initially hide new game button
  elements.newGameBtn.style.display = 'none';

  // Set up Free4Talk event handlers
  setupFree4TalkHandlers({
    ...deps,
    onClockTick,
    onTimeLoss,
    lastTimeControl: deps.lastTimeControl,
    customMinutes: deps.customMinutes,
  });
}

// Start the app
init();

// Export for testing
export { boardUI, clock, gameState, init, matchController, networkManager, newGame, soundManager };

/**
 * Chess Game - Free4Talk External App
 * Main entry point - wires together all modules
 */

import { Free4TalkClient } from './assets/free4talk-client.js';
import { BoardUI } from './lib/board-ui.js';
import { Clock, formatTime, parseTimeControl } from './lib/clock.js';
import { COLOR, resultForWinner } from './lib/constants.js';
import { GameState } from './lib/game-state.js';
import { MoveListManager } from './lib/move-list.js';
import { UndoRedo } from './lib/undo-redo.js';
import { NetworkManager } from './lib/network.js';
import {
  loadSnapshot,
  createSnapshot,
  saveSnapshot,
  restoreSnapshot,
} from './lib/persistence.js';
import { soundManager } from './lib/sound.js';

// DOM elements cache
const elements = {
  status: null,
  turn: null,
  pgn: null,
  fen: null,
  drawBtn: null,
  resignBtn: null,
  undoBtn: null,
  redoBtn: null,
  newGameBtn: null,
  rematchBtn: null,
  pgnExportBtn: null,
  timeControl: null,
  chessVariant: null,
  boardContainer: null,
  clockWhite: null,
  clockBlack: null,
  moveListDiv: null,
  moveListPanel: null,
  playerId: null,
  playerColor: null,
  opponentColor: null,
  appVersion: null,
};

// Core modules
const gameState = new GameState();
const undoRedo = new UndoRedo(gameState);
// Refresh button enabled states whenever the undo/redo stacks change (every
// move, undo, or redo).
undoRedo.onChange = () => {
  updateSetupControls();
};
const boardUI = new BoardUI();
const clock = new Clock();
const networkManager = new NetworkManager(
  gameState,
  boardUI,
  clock,
  soundManager,
  {}
);
const moveListManager = new MoveListManager(
  null, // will be set after DOM ready
  null,
  gameState
);
let pendingNewGame = null;
let lastTimeControl = '1+0';
let customMinutes = null;
let persistedSnapshot = null;
let hasRestoredGame = false;

/** Initialize DOM element references */
function cacheElements() {
  elements.status = document.getElementById('status');
  elements.turn = document.getElementById('turn');
  elements.pgn = document.getElementById('pgn');
  elements.fen = document.getElementById('fen');
  elements.drawBtn = document.getElementById('drawBtn');
  elements.resignBtn = document.getElementById('resignBtn');
  elements.undoBtn = document.getElementById('undoBtn');
  elements.redoBtn = document.getElementById('redoBtn');
  elements.newGameBtn = document.getElementById('newGameBtn');
  elements.rematchBtn = document.getElementById('rematchBtn');
  elements.pgnExportBtn = document.getElementById('pgnExportBtn');
  elements.timeControl = document.getElementById('timeControl');
  elements.chessVariant = document.getElementById('chessVariant');
  elements.boardContainer = document.getElementById('board');
  elements.clockWhite = document.getElementById('clockWhite');
  elements.clockBlack = document.getElementById('clockBlack');
  elements.moveListDiv = document.getElementById('move-list');
  elements.moveListPanel = document.getElementById('move-list-panel');
  elements.playerId = document.getElementById('player-id');
  elements.playerColor = document.getElementById('player-color-value');
  elements.opponentColor = document.getElementById('opponent-color-value');
  elements.appVersion = document.getElementById('app-version');

  // Initialize move list manager with DOM elements
  moveListManager.moveListDiv = elements.moveListDiv;
  moveListManager.moveListPanel = elements.moveListPanel;
}

/** Update UI status display */
function updateStatus() {
  const turn = gameState.getTurnColor();
  const isMyTurn = turn === gameState.myColor;
  elements.turn.innerHTML = `
    <span class="turn-indicator">
      <span class="turn-dot ${turn}-turn"></span>
      ${turn === COLOR.white ? 'White' : 'Black'} to move${
    isMyTurn ? ' (your turn)' : ''
  }
    </span>
  `;

  // Update clock display
  const time = gameState.getClockTime();
  if (elements.clockWhite && elements.clockBlack) {
    elements.clockWhite.textContent = formatTime(time.white);
    elements.clockBlack.textContent = formatTime(time.black);
  }

  if (gameState.isCheck()) {
    elements.turn.querySelector('.turn-indicator').textContent += ' (Check!)';
    // Highlight king in check
    const kingSquare = gameState.getKingSquare();
    if (kingSquare) {
      boardUI.highlightCheck(kingSquare);
    }
    // Play check sound
    soundManager.play('check');
  }

  elements.pgn.textContent = gameState.getPGN();
  elements.fen.textContent = gameState.getFEN();
}

/** Update the player color indicators (You: White/Black, Opponent: Black/White). */
function updatePlayerIndicators() {
  const myColor = gameState.myColor;
  const opponentColor = myColor === COLOR.white ? COLOR.black : COLOR.white;

  if (elements.playerColor) {
    elements.playerColor.textContent = myColor
      ? myColor.charAt(0).toUpperCase() + myColor.slice(1)
      : '?';
  }
  if (elements.opponentColor) {
    elements.opponentColor.textContent = opponentColor
      ? opponentColor.charAt(0).toUpperCase() + opponentColor.slice(1)
      : '?';
  }
}

let lastMovePlayed = false;

/** Handle move input from user */
function handleMoveInput(event) {
  if (!gameState.canMove()) return false;

  // Only allow moves on our turn
  switch (event.type) {
    case 'moveInputStarted': {
      lastMovePlayed = false;
      // Show legal moves for the selected piece
      boardUI.showLegalMoves(event.square, gameState.game);
      return true;
    }

    case 'validateMoveInput': {
      // Validate the move with chess.js
      const move = gameState.makeMove({
        from: event.squareFrom,
        to: event.squareTo,
        promotion: event.promotion || 'q',
      });

      if (move) {
        lastMovePlayed = true;

        // Award increment before syncing so the payload includes it.
        clock.addIncrement(gameState.myColor);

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

    case 'moveInputCanceled':
      boardUI.clearHighlights();
      lastMovePlayed = false;
      return true;

    case 'moveInputFinished':
      if (!lastMovePlayed) boardUI.clearHighlights();
      lastMovePlayed = false;
      return true;
  }
  return true;
}

/** Clock tick callback */
function onClockTick(whiteTime, blackTime) {
  gameState.setClockTime(whiteTime, blackTime);
  if (elements.clockWhite)
    elements.clockWhite.textContent = formatTime(whiteTime);
  if (elements.clockBlack)
    elements.clockBlack.textContent = formatTime(blackTime);

  // The owner is the clock authority; keep the opponent aligned.
  if (Free4TalkClient.isOwner()) {
    networkManager.sendClockState(whiteTime, blackTime, clock.isPaused());
  }
}

/** Clock time loss callback */
function onTimeLoss(winner) {
  const winnerText = winner === COLOR.white ? 'White' : 'Black';
  elements.status.textContent = `Time loss! ${winnerText} wins on time!`;
  elements.status.className = 'status game-over';
  boardUI.disableMoveInput();
  elements.newGameBtn.style.display = 'inline-block';
  elements.rematchBtn.style.display = 'inline-block';
  elements.pgnExportBtn.style.display = 'inline-block';

  gameState.gameOver = true;
  clock.stop();
  updateSetupControls();
  persistGame(resultForWinner(winner), 'time loss');

  // The owner broadcasts the authoritative result; the guest shows the
  // local timeout and will receive the same game-over message.
  if (Free4TalkClient.isOwner()) {
    networkManager.broadcastGameOver(resultForWinner(winner), 'time loss');
  }
}

/** Network UI callbacks */
const networkUICallbacks = {
  onStateLoad: () => {
    updateStatus();
    moveListManager.render();
    persistGame();
  },
  onMoveApplied: move => {
    updateStatus();
    moveListManager.render();
    persistGame();
  },
  onGameOver: (message, result, reason) => {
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
    elements.drawBtn.onclick = acceptDraw;
  },
  onDrawResponse: accept => {
    elements.drawBtn.textContent = 'Offer Draw';
    elements.drawBtn.onclick = offerDraw;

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
  onOpponentResign: winner => {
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
  onClockState: (white, black) => {
    if (elements.clockWhite)
      elements.clockWhite.textContent = formatTime(white);
    if (elements.clockBlack)
      elements.clockBlack.textContent = formatTime(black);
  },
  onNewGame: data => applyRemoteNewGame(data),
  onDrawOffer: () => {
    elements.status.textContent = 'Draw offered...';
    elements.status.className = 'status draw-offer';
    elements.drawBtn.textContent = 'Cancel Offer';
    elements.drawBtn.onclick = cancelDrawOffer;
  },
  onDrawCancel: () => {
    elements.status.textContent = 'Draw offer cancelled';
    elements.status.className = 'status';
    elements.drawBtn.textContent = 'Offer Draw';
    elements.drawBtn.onclick = offerDraw;
  },
  onResign: winner => {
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

// Assign callbacks to network manager
networkManager.uiCallbacks = networkUICallbacks;

/** Offer a draw */
function offerDraw() {
  if (gameState.gameOver) return;
  networkManager.offerDraw();
}

/** Cancel draw offer */
function cancelDrawOffer() {
  networkManager.cancelDrawOffer();
}

/** Accept draw offer */
function acceptDraw() {
  networkManager.acceptDraw();
}

/** Resign game */
function resign() {
  networkManager.resign();
}

/** Undo the last move on the local board view (local-only, not synced). */
function undoMove() {
  if (!undoRedo.undo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Redo the last undone move on the local board view (local-only, not synced). */
function redoMove() {
  if (!undoRedo.redo()) return;
  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  moveListManager.render();
  updateStatus();
  updateSetupControls();
}

/** Read the current time-control selection, including custom minutes. */
function readTimeControlSettings() {
  const selected = elements.timeControl.value;
  if (selected === 'unlimited') {
    return {
      base: Infinity,
      increment: 0,
      label: 'unlimited',
      unlimited: true,
    };
  }
  if (selected === 'custom') {
    const base = (customMinutes ?? 5) * 60;
    return { base, increment: 0, label: 'custom' };
  }
  const parsed = parseTimeControl(selected);
  if (parsed) return { ...parsed, label: selected };
  // Default to unlimited time when no specific time control is selected
  return { base: Infinity, increment: 0, label: 'unlimited', unlimited: true };
}

/** Build the settings needed by the persistence snapshot. */
function currentSettings() {
  const settings = readTimeControlSettings();
  return {
    variant: gameState.chessVariant,
    timeControl: settings.label,
    base: settings.base,
    increment: settings.increment,
    unlimited: settings.unlimited,
  };
}

/** Save the current position, clocks, sequence, and settings. */
function persistGame(result = null, reason = null) {
  const snapshot = createSnapshot(
    gameState,
    clock,
    currentSettings(),
    result,
    reason
  );
  saveSnapshot(sessionStorage, snapshot);
}

function gameOverMessage(result, reason) {
  if (result === '1-0') return `White wins by ${reason}!`;
  if (result === '0-1') return `Black wins by ${reason}!`;
  if (result === '1/2-1/2') return `Draw by ${reason}!`;
  return 'Game over';
}

/** Restore a snapshot into the live game, board, clock, and UI. */
function restorePersistedGame(snapshot) {
  if (!restoreSnapshot(gameState, clock, snapshot)) return false;
  undoRedo.reset();

  boardUI.setPosition(gameState.getFEN(), false);
  boardUI.clearHighlights();
  const history = gameState.getHistory({ verbose: true });
  if (history.length > 0) {
    const last = history[history.length - 1];
    boardUI.highlightLastMove(last.from, last.to);
  }

  if (
    snapshot.variant &&
    Array.from(elements.chessVariant.options).some(
      o => o.value === snapshot.variant
    )
  ) {
    elements.chessVariant.value = snapshot.variant;
  }
  if (
    snapshot.timeControl &&
    Array.from(elements.timeControl.options).some(
      o => o.value === snapshot.timeControl
    )
  ) {
    elements.timeControl.value = snapshot.timeControl;
    if (snapshot.timeControl === 'custom') {
      customMinutes = Math.round(
        (Number.isFinite(snapshot.base) ? snapshot.base : 300) / 60
      );
    }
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
    const result = snapshot.result || details?.result;
    const reason = snapshot.reason || details?.reason;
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
  hasRestoredGame = true;
  return true;
}

/** Enable setup controls only when no game is armed/running and the user can act. */
function updateSetupControls() {
  if (gameState.isSpectator) {
    elements.timeControl.disabled = true;
    elements.chessVariant.disabled = true;
    elements.newGameBtn.style.display = 'none';
    elements.rematchBtn.style.display = 'none';
    elements.pgnExportBtn.style.display = 'none';
    elements.drawBtn.disabled = true;
    elements.resignBtn.disabled = true;
  } else {
    const inProgress = clock.isArmed() && !gameState.gameOver;
    elements.timeControl.disabled = inProgress;
    elements.chessVariant.disabled = inProgress;
  }

  // Undo/Redo operate on the local board view only (never synced to opponent).
  const canAct = !gameState.isSpectator && !gameState.gameOver;
  elements.undoBtn.disabled = !canAct || !undoRedo.canUndo();
  elements.redoBtn.disabled = !canAct || !undoRedo.canRedo();
}

/** Apply a new game locally and optionally broadcast the setup. */
function applyNewGameState({
  variant,
  timeControl,
  base,
  increment,
  white = base,
  black = base,
  announce = true,
  unlimited = true,
}) {
  hasRestoredGame = false;
  undoRedo.reset();
  const startFEN = gameState.initializeVariant(variant);
  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();

  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;

  clock.reset(white, black, increment);
  clock.setUnlimited(unlimited);
  gameState.setClockTime(white, black);
  gameState.setClockIncrement(increment);

  elements.status.textContent = 'New game started';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  updateStatus();

  if (announce && !gameState.isSpectator) {
    networkManager.sendNewGame({
      variant,
      timeControl,
      base,
      increment,
      white,
      black,
      unlimited,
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

/** Queue a new game until the board is ready (late NEW_GAME messages). */
function resetGameState(config, announce = true) {
  if (!boardUI.getBoard()) {
    pendingNewGame = { ...config, announce };
    return;
  }
  pendingNewGame = null;
  applyNewGameState({ ...config, announce });
}

/** Start a new game with the current selector settings. */
function newGame() {
  if (gameState.isSpectator) return;
  const settings = readTimeControlSettings();
  resetGameState(
    {
      variant: elements.chessVariant.value,
      timeControl: settings.label,
      base: settings.base,
      increment: settings.increment,
      unlimited: settings.unlimited,
    },
    true
  );
}

/** Rematch: start a fresh game with the same opponent. */
function rematch() {
  newGame();
}

/** Export game as PGN */
function exportPGN() {
  const moves = gameState.getHistory({ verbose: true });
  let pgn = '';

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    const moveNumber = Math.floor(i / 2) + 1;

    if (i % 2 === 0) {
      pgn += `${moveNumber}. `;
    }

    pgn += move.san;

    if (i < moves.length - 1) {
      pgn += ' ';
    }
  }
  pgn += ' *';

  // Create download link
  const link = document.createElement('a');
  link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(pgn);
  link.download = 'chess-game.pgn';
  link.click();
}

/** Apply a NEW_GAME received from the opponent. */
function applyRemoteNewGame(data) {
  if (
    data.variant &&
    Array.from(elements.chessVariant.options).some(
      o => o.value === data.variant
    )
  ) {
    elements.chessVariant.value = data.variant;
  }
  if (
    data.timeControl &&
    Array.from(elements.timeControl.options).some(
      o => o.value === data.timeControl
    )
  ) {
    elements.timeControl.value = data.timeControl;
    if (data.timeControl === 'custom') {
      customMinutes = Math.round(
        (Number.isFinite(data.base) ? data.base : 300) / 60
      );
    }
  }

  const base = Number.isFinite(data.base)
    ? data.base
    : Number.isFinite(data.white)
    ? data.white
    : 5 * 60;
  const increment = Number.isFinite(data.increment) ? data.increment : 0;
  const white = Number.isFinite(data.white) ? data.white : base;
  const black = Number.isFinite(data.black) ? data.black : base;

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

/** Handle time control change (applies to the next new game). */
function onTimeControlChange() {
  const selected = elements.timeControl.value;

  if (selected === 'custom') {
    const minutes = prompt('Enter minutes per player:');
    if (minutes === null) {
      elements.timeControl.value = lastTimeControl;
      return;
    }
    const parsedMinutes = parseInt(minutes, 10);
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      elements.timeControl.value = lastTimeControl;
      return;
    }
    customMinutes = parsedMinutes;
    lastTimeControl = 'custom';
  } else {
    customMinutes = null;
    lastTimeControl = selected;
  }

  const { base, increment } = readTimeControlSettings();

  // During a game the controls are disabled; this is a safety guard so a
  // change can't reset the clock mid-game.
  if (clock.isArmed() && !gameState.gameOver) return;

  clock.reset(base, base, increment);
  gameState.setClockTime(base, base);
  gameState.setClockIncrement(increment);
  updateStatus();
}

/** Handle variant change (applies to the next new game). */
function onVariantChange() {
  if (clock.isArmed() && !gameState.gameOver) return;
  updateStatus();
}

/** Initialize the application */
async function init() {
  // Cache DOM elements
  cacheElements();

  // Show app version from package.json
  try {
    const res = await fetch('./package.json');
    if (res.ok) {
      const pkg = await res.json();
      if (elements.appVersion && pkg.version) {
        elements.appVersion.textContent = `v${pkg.version}`;
      }
    }
  } catch {
    // version unavailable; keep placeholder
  }

  // Restore the last game before the room/role handlers can start a new one.
  persistedSnapshot = loadSnapshot(sessionStorage);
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
  Free4TalkClient.on('me', me => {
    console.log('My info:', me);
    // Set color based on role: Owner = White, Guest = Black, Spectator = none.
    const isSpectator = me.role === Free4TalkClient.ROLE.SPECTATOR;
    gameState.myColor = isSpectator
      ? null
      : me.role === Free4TalkClient.ROLE.OWNER
      ? COLOR.white
      : COLOR.black;
    networkManager.setMyColor(gameState.myColor);

    // Update player ID display
    if (elements.playerId && me.id) {
      elements.playerId.textContent = me.id.substring(0, 8) + '...';
    }

    updatePlayerIndicators();

    // Spectators view from White's orientation but never control the board.
    boardUI.init(
      'board',
      isSpectator ? COLOR.white : gameState.myColor,
      handleMoveInput
    );
    updateStatus();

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

    if (mode === Free4TalkClient.DISPLAY_MODE.MINIMIZED) {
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

  // Set up button handlers
  elements.drawBtn.onclick = offerDraw;
  elements.resignBtn.onclick = resign;
  elements.undoBtn.onclick = undoMove;
  elements.redoBtn.onclick = redoMove;
  elements.newGameBtn.onclick = newGame;
  elements.rematchBtn.onclick = rematch;
  elements.pgnExportBtn.onclick = exportPGN;
  elements.timeControl.onchange = onTimeControlChange;
  elements.chessVariant.onchange = onVariantChange;

  // Initially hide new game button
  elements.newGameBtn.style.display = 'none';

  // Notify Free4Talk we're ready
  Free4TalkClient.sendReady();
}

// Start the app
init();

// Export for testing
export {
  boardUI,
  clock,
  gameState,
  init,
  networkManager,
  newGame,
  soundManager,
};

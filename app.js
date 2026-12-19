/**
 * Chess Game - Free4Talk External App
 * Main entry point - wires together all modules
 */

import { Free4TalkClient } from './assets/free4talk-client.js';
import { BoardUI } from './lib/board-ui.js';
import { ChatManager } from './lib/chat.js';
import { Clock, formatTime, parseTimeControl } from './lib/clock.js';
import {
  COLOR
} from './lib/constants.js';
import { GameState } from './lib/game-state.js';
import { MoveListManager } from './lib/move-list.js';
import { NetworkManager } from './lib/network.js';
import { soundManager } from './lib/sound.js';

// DOM elements cache
const elements = {
  status: null,
  turn: null,
  pgn: null,
  fen: null,
  drawBtn: null,
  resignBtn: null,
  newGameBtn: null,
  rematchBtn: null,
  pgnExportBtn: null,
  chatInput: null,
  sendChatBtn: null,
  timeControl: null,
  chessVariant: null,
  boardContainer: null,
  clockWhite: null,
  clockBlack: null,
  moveListDiv: null,
  moveListPanel: null,
  chatContainer: null,
  chatMessages: null,
  playerId: null,
};

// Core modules
const gameState = new GameState();
const boardUI = new BoardUI();
const clock = new Clock();
const networkManager = new NetworkManager(gameState, boardUI, clock, soundManager, {});
const moveListManager = new MoveListManager(
  null, // will be set after DOM ready
  null,
  gameState,
  boardUI,
  networkManager
);
let chatManager = null;

/** Initialize DOM element references */
function cacheElements() {
  elements.status = document.getElementById('status');
  elements.turn = document.getElementById('turn');
  elements.pgn = document.getElementById('pgn');
  elements.fen = document.getElementById('fen');
  elements.drawBtn = document.getElementById('drawBtn');
  elements.resignBtn = document.getElementById('resignBtn');
  elements.newGameBtn = document.getElementById('newGameBtn');
  elements.rematchBtn = document.getElementById('rematchBtn');
  elements.pgnExportBtn = document.getElementById('pgnExportBtn');
  elements.chatInput = document.getElementById('chatInput');
  elements.sendChatBtn = document.getElementById('sendChatBtn');
  elements.timeControl = document.getElementById('timeControl');
  elements.chessVariant = document.getElementById('chessVariant');
  elements.boardContainer = document.getElementById('board');
  elements.clockWhite = document.getElementById('clockWhite');
  elements.clockBlack = document.getElementById('clockBlack');
  elements.moveListDiv = document.getElementById('move-list');
  elements.moveListPanel = document.getElementById('move-list-panel');
  elements.chatContainer = document.getElementById('chat-container');
  elements.chatMessages = document.getElementById('chat-messages');
  elements.playerId = document.getElementById('player-id');

  // Initialize move list manager with DOM elements
  moveListManager.moveListDiv = elements.moveListDiv;
  moveListManager.moveListPanel = elements.moveListPanel;

  // Initialize chat manager
  chatManager = new ChatManager(
    elements.chatInput,
    elements.sendChatBtn,
    elements.chatContainer,
    elements.chatMessages,
    networkManager
  );
}

/** Update UI status display */
function updateStatus() {
  const turn = gameState.getTurn() === COLOR.white ? 'White' : 'Black';
  elements.turn.textContent = `${turn} to move`;

  // Update clock display
  const time = gameState.getClockTime();
  if (elements.clockWhite && elements.clockBlack) {
    elements.clockWhite.textContent = formatTime(time.white);
    elements.clockBlack.textContent = formatTime(time.black);
  }

  if (gameState.isCheck()) {
    elements.turn.textContent += ' (Check!)';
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

/** Handle move input from user */
function handleMoveInput(event) {
  if (gameState.gameOver) return false;

  // Only allow moves on our turn
  if (gameState.getTurn() !== gameState.myColor) {
    return false;
  }

  switch (event.type) {
    case 'moveInputStarted': {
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

        return true;
      }
      return false;
    }

    case 'moveInputCanceled':
    case 'moveInputFinished': {
      boardUI.clearHighlights();
      return true;
    }
  }
  return true;
}

/** Clock tick callback */
function onClockTick(whiteTime, blackTime) {
  gameState.setClockTime(whiteTime, blackTime);
  if (elements.clockWhite) elements.clockWhite.textContent = formatTime(whiteTime);
  if (elements.clockBlack) elements.clockBlack.textContent = formatTime(blackTime);
}

/** Clock time loss callback */
function onTimeLoss(winner) {
  elements.status.textContent = `Time loss! ${winner} wins on time!`;
  elements.status.className = 'status game-over';
  boardUI.disableMoveInput();
  elements.newGameBtn.style.display = 'inline-block';
}

/** Network UI callbacks */
const networkUICallbacks = {
  onStateLoad: () => {
    updateStatus();
    moveListManager.render();
  },
  onMoveApplied: (move) => {
    updateStatus();
    moveListManager.render();
  },
  onGameOver: (message, result, reason) => {
    elements.status.textContent = message;
    elements.status.className = 'status game-over';
    boardUI.disableMoveInput();
    elements.newGameBtn.style.display = 'inline-block';
    elements.rematchBtn.style.display = 'inline-block';
    elements.pgnExportBtn.style.display = 'inline-block';
    moveListManager.render();
  },
  onDrawOfferReceived: () => {
    elements.status.textContent = 'Opponent offers a draw!';
    elements.status.className = 'status draw-offer';
    elements.drawBtn.textContent = 'Accept Draw';
    elements.drawBtn.onclick = acceptDraw;
  },
  onDrawResponse: (accept) => {
    elements.drawBtn.textContent = 'Offer Draw';
    elements.drawBtn.onclick = offerDraw;

    if (accept) {
      elements.status.textContent = 'Draw agreed!';
      elements.status.className = 'status game-over';
      boardUI.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      elements.rematchBtn.style.display = 'inline-block';
      elements.pgnExportBtn.style.display = 'inline-block';
    } else {
      elements.status.textContent = 'Draw offer declined';
      elements.status.className = 'status';
    }
  },
  onOpponentResign: (winner) => {
    elements.status.textContent = `Opponent resigned. ${winner} wins!`;
    elements.status.className = 'status game-over';
    boardUI.disableMoveInput();
    elements.newGameBtn.style.display = 'inline-block';
    elements.rematchBtn.style.display = 'inline-block';
    elements.pgnExportBtn.style.display = 'inline-block';
  },
  onChat: (from, text) => {
    chatManager.displayMessage(from, text);
  },
  onDrawOffer: () => {
    elements.status.textContent = 'Draw offered...';
    elements.status.className = 'status draw-offer';
    elements.drawBtn.textContent = 'Cancel Offer';
    elements.drawBtn.onclick = cancelDrawOffer;
  },
  onDrawAccept: () => {
    elements.drawBtn.textContent = 'Offer Draw';
    elements.drawBtn.onclick = offerDraw;
  },
  onDrawCancel: () => {
    elements.status.textContent = 'Draw offer cancelled';
    elements.status.className = 'status';
    elements.drawBtn.textContent = 'Offer Draw';
    elements.drawBtn.onclick = offerDraw;
  },
  onResign: (winner) => {
    elements.status.textContent = `You resigned. ${winner} wins!`;
    elements.status.className = 'status game-over';
    boardUI.disableMoveInput();
    elements.newGameBtn.style.display = 'inline-block';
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

/** Start a new game */
function newGame() {
  const variant = elements.chessVariant.value;
  const startFEN = gameState.initializeVariant(variant);

  boardUI.setPosition(startFEN, false);
  boardUI.clearHighlights();
  gameState.gameOver = false;
  gameState.pendingDrawOffer = false;

  elements.status.textContent = 'New game started';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  elements.rematchBtn.style.display = 'none';
  elements.pgnExportBtn.style.display = 'none';

  updateStatus();
  boardUI.enableMoveInput();

  // Owner sends initial state
  if (Free4TalkClient.isOwner()) {
    networkManager.sendGameState();
    clock.start(gameState.game);
  }

  moveListManager.render();
}

/** Rematch: start a new game with same opponent, colors swapped */
function rematch() {
  elements.rematchBtn.style.display = 'none';
  elements.newGameBtn.style.display = 'inline-block';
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

/** Handle time control change */
function onTimeControlChange() {
  const selected = elements.timeControl.value;

  if (selected === 'custom') {
    const minutes = prompt('Enter minutes per player:');
    if (minutes && !isNaN(minutes)) {
      const seconds = parseInt(minutes, 10) * 60;
      gameState.setClockTime(seconds, seconds);
      clock.setTime(seconds, seconds);
      updateStatus();
    }
  } else {
    const parsed = parseTimeControl(selected);
    if (parsed) {
      gameState.setClockTime(parsed.base, parsed.base);
      gameState.setClockIncrement(parsed.increment);
      clock.setTime(parsed.base, parsed.base);
      clock.setIncrement(parsed.increment);
      updateStatus();
    }
  }

  // Restart clock with new time control
  clock.stop();
  if (!gameState.gameOver && Free4TalkClient.isOwner()) {
    clock.start(gameState.game);
  }
}

/** Handle variant change */
function onVariantChange() {
  // Variant change requires a new game
  updateStatus();
}

/** Initialize the application */
async function init() {
  // Cache DOM elements
  cacheElements();

  // Set up clock callbacks
  clock.onTick(onClockTick);
  clock.onTimeLoss(onTimeLoss);

  // Set up Free4Talk event handlers
  Free4TalkClient.on('me', (me) => {
    console.log('My info:', me);
    // Set color based on role: Owner = White, Guest = Black
    gameState.myColor = me.role === Free4TalkClient.ROLE.OWNER ? COLOR.white : COLOR.black;
    networkManager.setMyColor(gameState.myColor);

    // Update player ID display
    if (elements.playerId && me.id) {
      elements.playerId.textContent = me.id.substring(0, 8) + '...';
    }

    boardUI.init('board', gameState.myColor, handleMoveInput);
    updateStatus();
  });

  Free4TalkClient.on('participant-list', (list) => {
    console.log('Participants:', list);
    // If we're a guest and board is ready, request sync
    if (Free4TalkClient.isGuest() && boardUI.getBoard()) {
      networkManager.requestSync();
    }
    // Check if this is a spectator joining
    const me = Free4TalkClient.getState().me;
    if (me && me.role === 'SPECTATOR' && !gameState.isSpectator) {
      gameState.isSpectator = true;
      networkManager.setSpectator(true);
      elements.status.textContent = 'Joined as spectator';
      elements.status.className = 'status';
      elements.newGameBtn.style.display = 'none';
      elements.rematchBtn.style.display = 'none';
      elements.pgnExportBtn.style.display = 'none';
    }
  });

  Free4TalkClient.on('display-mode', (mode) => {
    console.log('Display mode:', mode);
    // Mute sounds if minimized
    if (mode === Free4TalkClient.DISPLAY_MODE.MINIMIZED) {
      soundManager.setMuted(true);
      elements.status.textContent = 'Your turn (app minimized)';
      elements.status.className = 'status';
    } else {
      soundManager.setMuted(false);
      updateStatus();
    }
  });

  Free4TalkClient.on('ready', () => {
    console.log('Free4Talk ready');
    // If owner, send initial game state
    if (Free4TalkClient.isOwner()) {
      networkManager.sendGameState();
      clock.start(gameState.game);
    }
  });

  Free4TalkClient.on('message', (msg) => networkManager.handleMessage(msg));

  // Set up button handlers
  elements.drawBtn.onclick = offerDraw;
  elements.resignBtn.onclick = resign;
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
  clock, gameState, init, networkManager, newGame, soundManager
};

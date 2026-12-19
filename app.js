/**
 * Chess Game Logic for Free4Talk External App
 * Uses chess.js for game rules and cm-chessboard for UI
 * REALTIME SYNC: Owner-authoritative with move sequence numbers
 */

import { Chess } from 'chess.js';
import { Chessboard, FEN, INPUT_EVENT_TYPE, COLOR } from 'cm-chessboard/Chessboard.js';

// MARKER_TYPE is provided by the Markers extension, not Chessboard.js
import { Markers } from 'cm-chessboard/extensions/markers/Markers.js';
import { PromotionDialog } from 'cm-chessboard/extensions/promotion-dialog/PromotionDialog.js';
import { Arrows } from 'cm-chessboard/extensions/arrows/Arrows.js';

// Marker types - from cm-chessboard Markers extension
const MARKER_TYPE = { square: 'square', circle: 'circle', frame: 'frame' };

// Marker colors - cm-chessboard does not export MARKER_COLOR; define locally
const MARKER_COLOR = { red: 'red', green: 'green', yellow: 'yellow' };

import { Free4TalkClient } from './assets/free4talk-client.js';

// Game state
const game = new Chess();
let board = null;
let myColor = COLOR.white; // Will be set based on role
let pendingDrawOffer = false;
let gameOver = false;

// Clock state
let clockTime = { white: 5 * 60, black: 5 * 60 }; // 5 minutes each in seconds
let clockInterval = null;
let isRunning = false;
let isSpectator = false;
let timeControl = '1+0';
let chessVariant = 'standard'; // standard, chess960, kingofthehill, threecheck

// Move sequence tracking for realtime sync
let moveSequence = 0;
let lastAcknowledgedSequence = 0;

// Sound effects
const soundEffects = {
  move: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/ Sounds/casual/Chess/chess-move.wav'),
  capture: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/ Sounds/casual/Chess/chess-capture.wav'),
  check: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/ Sounds/casual/Chess/check.wav'),
  gameOver: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/ Sounds/casual/Chess/game-over.wav'),
};

// Muted state tracking
let isMuted = false;

// DOM elements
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
};

// Message types for chess protocol
const CHESS_MSG = {
  GAME_STATE: 'GAME_STATE',
  MOVE: 'MOVE',
  GAME_OVER: 'GAME_OVER',
  DRAW_OFFER: 'DRAW_OFFER',
  DRAW_RESPONSE: 'DRAW_RESPONSE',
  RESIGN: 'RESIGN',
  SYNC_REQUEST: 'SYNC_REQUEST',
  SYNC_RESPONSE: 'SYNC_RESPONSE',
  ACK: 'ACK',
};

/** Initialize the chessboard */
function initBoard() {
  board = new Chessboard(document.getElementById('board'), {
    position: FEN.start,
    orientation: myColor,
    responsive: true,
    assetsUrl: 'https://cdn.jsdelivr.net/npm/cm-chessboard@8/assets/',
    style: {
      cssClass: 'default',
      showCoordinates: true,
      borderType: 'frame',
      aspectRatio: 1,
      animationDuration: 200,
    },
    extensions: [
      { class: Markers },
      { class: PromotionDialog },
      { class: Arrows },
    ],
  });

  // Enable move input
  board.enableMoveInput(handleMoveInput);

  // Add custom styles for valid move highlights
  addBoardStyles();
}

/** Add custom CSS for move highlighting */
function addBoardStyles() {
  const style = document.createElement('style');
  style.textContent = `
    .cm-chessboard .square.valid-move::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 30%;
      height: 30%;
      border-radius: 50%;
      background: rgba(0, 200, 0, 0.4);
      transform: translate(-50%, -50%);
      pointer-events: none;
    }
    .cm-chessboard .square.valid-capture::after {
      content: '';
      position: absolute;
      top: 5%;
      left: 5%;
      width: 90%;
      height: 90%;
      border: 4px solid rgba(200, 0, 0, 0.6);
      border-radius: 8px;
      pointer-events: none;
      box-sizing: border-box;
    }
    .cm-chessboard .square.last-move {
      background: rgba(255, 255, 0, 0.3) !important;
    }
    .cm-chessboard .square.check {
      background: rgba(255, 0, 0, 0.4) !important;
    }
  `;
  document.head.appendChild(style);
}

/** Handle move input from user */
function handleMoveInput(event) {
  if (gameOver) return false;

  // Only allow moves on our turn
  if (game.turn() !== myColor) {
    return false;
  }

  switch (event.type) {
    case INPUT_EVENT_TYPE.moveInputStarted: {
      // Show legal moves for the selected piece
      const moves = game.moves({ square: event.square, verbose: true });
      if (moves.length > 0) {
        clearHighlights();
        moves.forEach(move => {
          const targetSquare = move.to;
          if (move.captured) {
            board.addMarker(targetSquare, MARKER_TYPE.square, MARKER_COLOR.red);
          } else {
            board.addMarker(targetSquare, MARKER_TYPE.circle, MARKER_COLOR.green);
          }
        });
      }
      return true;
    }

    case INPUT_EVENT_TYPE.validateMoveInput: {
      // Validate the move with chess.js
      const move = game.move({
        from: event.squareFrom,
        to: event.squareTo,
        promotion: event.promotion || 'q',
      });

      if (move) {
        // Increment move sequence for sync
        moveSequence++;
        
        // Play move/capture sound
        if (!isMuted) {
          const captureSound = move.captured ? soundEffects.capture : soundEffects.move;
          captureSound.currentTime = 0;
          captureSound.play().catch(() => {
            // Autoplay policy prevented
          });
        }
        
        // Valid move - send to opponent with sequence number
        clearHighlights();
        highlightLastMove(move.from, move.to);
        updateStatus();
        sendMove(move);
        checkGameOver();
        renderMoveList();

        // Send acknowledgment request (fire-and-ack)
        // The opponent should ACK this move; we'll track it
        return true;
      }
      return false;
    }

    case INPUT_EVENT_TYPE.moveInputCanceled:
    case INPUT_EVENT_TYPE.moveInputFinished: {
      clearHighlights();
      return true;
    }
  }
  return true;
}

/** Clear all board highlights */
function clearHighlights() {
  board.removeMarkers(MARKER_TYPE.circle);
  board.removeMarkers(MARKER_TYPE.square);
  board.removeMarkers(MARKER_TYPE.frame);
}

/** Highlight the last move */
function highlightLastMove(from, to) {
  board.addMarker(from, MARKER_TYPE.frame, MARKER_COLOR.yellow);
  board.addMarker(to, MARKER_TYPE.frame, MARKER_COLOR.yellow);
}

/** Update UI status */
function updateStatus() {
  const turn = game.turn() === COLOR.white ? 'White' : 'Black';
  elements.turn.textContent = `${turn} to move`;

  // Update clock display
  const clockWhiteEl = document.getElementById('clockWhite');
  const clockBlackEl = document.getElementById('clockBlack');
  if (clockWhiteEl && clockBlackEl) {
    clockWhiteEl.textContent = formatTime(clockTime.white);
    clockBlackEl.textContent = formatTime(clockTime.black);
  }

  if (game.isCheck()) {
    elements.turn.textContent += ' (Check!)';
    // Highlight king in check
    const kingSquare = game.turn() === COLOR.white
      ? game.board().find(p => p && p.type === 'k' && p.color === 'w')?.square
      : game.board().find(p => p && p.type === 'k' && p.color === 'b')?.square;
    if (kingSquare) {
      board.addMarker(kingSquare, MARKER_TYPE.square, MARKER_COLOR.red);
    }
    // Play check sound
    if (!isMuted) {
      playSound('check');
    }
  }

  elements.pgn.textContent = game.pgn();
  elements.fen.textContent = game.fen();
}

/** Format time in mm:ss format */
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Start the chess clock */
function startClock() {
  if (isRunning) return;
  isRunning = true;
  clockInterval = setInterval(() => {
    const player = game.turn() === COLOR.white ? 'black' : 'white';
    clockTime[player] -= 1;
    
    // Update UI
    const clockWhiteEl = document.getElementById('clockWhite');
    const clockBlackEl = document.getElementById('clockBlack');
    if (clockWhiteEl) clockWhiteEl.textContent = formatTime(clockTime.white);
    if (clockBlackEl) clockBlackEl.textContent = formatTime(clockTime.black);
    
    // Check for time loss
    if (clockTime.white <= 0 || clockTime.black <= 0) {
      stopClock();
      const winner = clockTime.white <= 0 ? 'Black' : 'White';
      elements.status.textContent = `Time loss! ${winner} wins on time!`;
      elements.status.className = 'status game-over';
      board.disableMoveInput();
      elements.newGameBtn.style.display = 'inline-block';
      clearInterval(clockInterval);
      isRunning = false;
    }
  }, 1000);
}

/** Stop the chess clock */
function stopClock() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
  isRunning = false;
}

/** Play a sound effect */
function playSound(type) {
  const sound = soundEffects[type];
  if (sound) {
    sound.currentTime = 0;
    sound.play().catch(() => {
      // Autoplay policy prevented
    });
  }
}

/** Send move to opponent via Free4Talk with sequence number */
  const sound = soundEffects[type];
  if (sound) {
    sound.currentTime = 0;
    sound.play().catch(() => {
      // Autoplay policy prevented
    });
  }
}


/** Send move to opponent via Free4Talk with sequence number */
function sendMove(move) {
  const msg = {
    type: CHESS_MSG.MOVE,
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
    fen: game.fen(),
    turn: game.turn(),
    pgn: game.pgn(),
    seq: moveSequence, // Move sequence number for sync
  };

  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
}

/** Handle incoming chess message */
function handleChessMessage({ from, data }) {
  if (data.type === CHESS_MSG.GAME_STATE) {
    // Full state sync (for guests joining)
    loadGameState(data);
  } else if (data.type === CHESS_MSG.MOVE) {
    // Opponent made a move - apply with sequence check
    applyOpponentMove(data);
  } else if (data.type === CHESS_MSG.GAME_OVER) {
    handleGameOver(data);
  } else if (data.type === CHESS_MSG.DRAW_OFFER) {
    handleDrawOffer(from);
  } else if (data.type === CHESS_MSG.DRAW_RESPONSE) {
    handleDrawResponse(data.accept);
  } else if (data.type === CHESS_MSG.RESIGN) {
    handleOpponentResign();
  } else if (data.type === CHESS_MSG.SYNC_REQUEST) {
    sendGameState();
  } else if (data.type === CHESS_MSG.SYNC_RESPONSE) {
    loadGameState(data);
  } else if (data.type === "CHAT") {  // Opponent sent a chat message  const chatLine = document.createElement("div");  chatLine.style.cssText = "padding: 4px 8px; margin: 4px 0; background: #f0f0f0; border-radius: 4px; font-size: 0.75rem";  chatLine.textContent = `from ${data.from}: ${data.text}`;  const chatContainer = document.getElementById("chat-container");  if (chatContainer) {  chatContainer.appendChild(chatLine);  chatContainer.scrollTop = chatContainer.scrollHeight;  }  }  } else if (data.type === CHESS_MSG.ACK) {
    // Opponent acknowledged our move
    lastAcknowledgedSequence = data.seq;
    // Optionally: remove move highlighting after ACK
  }
}

/** Apply opponent's move to local board */
function applyOpponentMove(data) {
  // Sequence check: ignore stale moves (out of order)
  if (data.seq !== undefined && data.seq <= lastAcknowledgedSequence) {
    // Stale move, ignore
    return;
  }

  // Apply the move
  const move = game.move({
    from: data.from,
    to: data.to,
    promotion: data.promotion,
  });

  if (move) {
    clearHighlights();
    highlightLastMove(move.from, move.to);
    updateStatus();
    checkGameOver();
    renderMoveList();

    // Update sequence tracking
    if (data.seq !== undefined) {
      lastAcknowledgedSequence = data.seq;
    }
  }
}

/** Send current game state to all participants */
function sendGameState() {
  const msg = {
    type: CHESS_MSG.GAME_STATE,
    fen: game.fen(),
    turn: game.turn(),
    pgn: game.pgn(),
    seq: moveSequence,
  };
  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
}

/** Load game state from message */
function loadGameState(data) {
  game.load(data.fen);
  board.setPosition(data.fen, false);
  clearHighlights();
  updateStatus();

  // If there's a last move in history, highlight it
  const history = game.history({ verbose: true });
  if (history.length > 0) {
    const lastMove = history[history.length - 1];
    highlightLastMove(lastMove.from, lastMove.to);
  }
}

/** Check for game over conditions */
function checkGameOver() {
  if (game.isGameOver()) {
    gameOver = true;
    let result, reason;

    if (game.isCheckmate()) {
      result = game.turn() === COLOR.white ? '0-1' : '1-0';
      reason = 'checkmate';
    } else if (game.isDraw()) {
      result = '1/2-1/2';
      if (game.isStalemate()) reason = 'stalemate';
      else if (game.isThreefoldRepetition()) reason = 'threefold repetition';
      else if (game.isInsufficientMaterial()) reason = 'insufficient material';
      else if (game.isFiftyMoves()) reason = 'fifty-move rule';
      else reason = 'draw';
    }

    const msg = {
      type: CHESS_MSG.GAME_OVER,
      result,
      reason,
    };

    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
    handleGameOver(msg);
  }
  
  stopClock();
}

/** Handle game over */
function handleGameOver(data) {
  gameOver = true;
  let message = '';

  if (data.result === '1-0') {
    message = 'White wins by ' + data.reason + '!';
  } else if (data.result === '0-1') {
    message = 'Black wins by ' + data.reason + '!';
  } else {
    message = 'Draw by ' + data.reason + '!';
  }

  elements.status.textContent = message;
  elements.status.className = 'status game-over';

  // Disable move input
  board.disableMoveInput();

  // Show rematch and new game buttons
  elements.newGameBtn.style.display = 'inline-block';
  // Hide move list panel
  elements.rematchBtn.style.display = 'inline-block';
  
  // Show PGN export button
  elements.pgnExportBtn.style.display = 'inline-block';
}

/** Handle draw offer from opponent */
function handleDrawOffer(from) {
  pendingDrawOffer = true;
  elements.status.textContent = 'Opponent offers a draw!';
  elements.status.className = 'status draw-offer';
  elements.drawBtn.textContent = 'Accept Draw';
  elements.drawBtn.onclick = acceptDraw;
}

/** Handle draw response */
function handleDrawResponse(accept) {
  pendingDrawOffer = false;
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;

  if (accept) {
    gameOver = true;
    elements.status.textContent = 'Draw agreed!';
    elements.status.className = 'status game-over';
    board.disableMoveInput();
    elements.newGameBtn.style.display = 'inline-block';
  } else {
    elements.status.textContent = 'Draw offer declined';
    elements.status.className = 'status';
  }
}

/** Offer a draw */
function offerDraw() {
  if (gameOver) return;

  const msg = { type: CHESS_MSG.DRAW_OFFER };
  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

  elements.status.textContent = 'Draw offered...';
  elements.status.className = 'status draw-offer';
  elements.drawBtn.textContent = 'Cancel Offer';
  elements.drawBtn.onclick = cancelDrawOffer;
}

/** Cancel draw offer */
function cancelDrawOffer() {
  // In a real implementation, you'd send a cancel message
  // For now, just reset UI
  elements.status.textContent = 'Draw offer cancelled';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
}

/** Accept draw offer */
function acceptDraw() {
  const msg = { type: CHESS_MSG.DRAW_RESPONSE, accept: true };
  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

  pendingDrawOffer = false;
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
}

/** Resign game */
function resign() {
  if (gameOver) return;

  const msg = { type: CHESS_MSG.RESIGN };
  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

  gameOver = true;
  const winner = myColor === COLOR.white ? 'Black' : 'White';
  elements.status.textContent = `You resigned. ${winner} wins!`;
  elements.status.className = 'status game-over';
  board.disableMoveInput();
  elements.newGameBtn.style.display = 'inline-block';
}

/** Handle opponent resignation */
function handleOpponentResign() {
  gameOver = true;
  const winner = myColor === COLOR.white ? 'White' : 'Black';
  elements.status.textContent = `Opponent resigned. ${winner} wins!`;
  elements.status.className = 'status game-over';
  board.disableMoveInput();
  elements.newGameBtn.style.display = 'inline-block';
}

/** Start a new game */
function newGame() {
  const variant = elements.chessVariant.value;
  let chessGame;
  
  // Initialize chess.js with the selected variant
  if (variant === 'chess960') {
    chessGame = new Chess({ variant: 'chess960' });
  } else if (variant === 'kingofthehill') {
    chessGame = new Chess({ variant: 'kingofthehill' });
  } else if (variant === 'threecheck') {
    chessGame = new Chess({ variant: 'threecheck' });
  } else {
    chessGame = new Chess();
  }
  
  game.reset();
  game.chessGame = chessGame; // Store for reference
  
  // Set up board with correct starting position
  let startFEN;
  if (variant === 'chess960') {
    // For Chess960, we need to set up the position differently
    // chess960 starts with random piece placement but same king positions
    // We'll use the default FEN and let chess960 handle it
    startFEN = chessGame.fen();
  } else {
    startFEN = FEN.start;
  }
  
  board.setPosition(startFEN, false);
  clearHighlights();
  gameOver = false;
  pendingDrawOffer = false;
  
  elements.status.textContent = 'New game started';
  elements.status.className = 'status';
  elements.drawBtn.textContent = 'Offer Draw';
  elements.drawBtn.onclick = offerDraw;
  elements.newGameBtn.style.display = 'none';
  
  updateStatus();
  board.enableMoveInput(handleMoveInput);
  
  // Owner sends initial state
  if (Free4TalkClient.isOwner()) {
    sendGameState();
    startClock();
  }
  
  renderMoveList();
}

/** Request game state sync (for guests) */
function requestSync() {
  const msg = { type: CHESS_MSG.SYNC_REQUEST };
  Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
}

/** Initialize the application */
async function init() {
  // Cache DOM elements
  elements.status = document.getElementById('status');
  // Update player profile from Free4Talk
  const me = Free4TalkClient.getState().me;  if (me && me.id) {    const playerIdSpan = document.getElementById('player-id');    if (playerIdSpan) {      playerIdSpan.textContent = me.id.substring(0, 8) + "...";    }  }  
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
  elements.boardContainer = document.getElementById('board');

  // Set up Free4Talk event handlers
  Free4TalkClient.on('me', (me) => {
    console.log('My info:', me);
    // Set color based on role: Owner = White, Guest = Black
    myColor = me.role === Free4TalkClient.ROLE.OWNER ? COLOR.white : COLOR.black;
    initBoard();
    updateStatus();
  });

  Free4TalkClient.on('participant-list', (list) => {
    console.log('Participants:', list);
    // If we're a guest and board is ready, request sync
    if (Free4TalkClient.isGuest() && board) {
      requestSync();
    }
    // Check if this is a spectator joining
    const me = Free4TalkClient.getState().me;
    if (me && me.role === 'SPECTATOR' && !isSpectator) {
      // Offer spectator mode
      isSpectator = true;
      elements.status.textContent = 'Joined as spectator';
      elements.status.className = 'status';
      board.disableMoveInput();
      elements.newGameBtn.style.display = 'none';
      elements.rematchBtn.style.display = 'none';
      elements.pgnExportBtn.style.display = 'none';
    }
  });

  Free4TalkClient.on('display-mode', (mode) => {
    console.log('Display mode:', mode);
    // Mute sounds if minimized (we don't have sounds, but good practice)
    if (mode === Free4TalkClient.DISPLAY_MODE.MINIMIZED) {
      isMuted = true;
      // Show "your turn" indicator when minimized
      elements.status.textContent = 'Your turn (app minimized)';
      elements.status.className = 'status';
    } else {
      // Restore normal status when app is restored
      isMuted = false;
      updateStatus();
    }
  });

  Free4TalkClient.on('ready', () => {
    console.log('Free4Talk ready');
    // If owner, send initial game state
    if (Free4TalkClient.isOwner()) {
      sendGameState();
    }
  });

  Free4TalkClient.on('message', handleChessMessage);

  // Set up button handlers
  elements.drawBtn.onclick = offerDraw;
  elements.resignBtn.onclick = resign;
  elements.newGameBtn.onclick = newGame;
  elements.rematchBtn.onclick = rematch;
  // Emoji reaction handlers
  const emojiButtons = document.querySelectorAll("#chat-container + div > div > button");
  // Actually, emojis are in the controls div - use a different approach
  const emojiReactions = ["🙂", "🙁", "❤️", "👍"];
  // Emoji reactions will be sent as chat messages with special format
  elements.chatInput.disabled = true;
  setTimeout(() => { elements.chatInput.disabled = false; }, 100);
}
  elements.sendChatBtn.onclick = sendChat;
  elements.timeControl.onchange = onTimeControlChange;
  elements.chessVariant.onchange = onVariantChange;
  elements.newGameBtn.style.display = 'none';

  // Notify Free4Talk we're ready
    Free4TalkClient.sendReady();
  }

  /** Handle time control change */
  function onTimeControlChange() {
    const selected = elements.timeControl.value;
    timeControl = selected;
  
    if (selected === 'custom') {
      // Prompt for custom time control
      const minutes = prompt('Enter minutes per player:');
      if (minutes && !isNaN(minutes)) {
        const seconds = parseInt(minutes) * 60;
        clockTime.white = seconds;
        clockTime.black = seconds;
        updateStatus();
      }
    } else {
      // Parse time control (e.g., "5+3" means 5 minutes + 3 second increment)
      const parts = selected.split('+');
      if (parts.length === 2) {
        const baseMinutes = parseInt(parts[0]);
        const increment = parseInt(parts[1]);
        const baseSeconds = baseMinutes * 60;
        clockTime.white = baseSeconds;
        clockTime.black = baseSeconds;
        // Store increment for future use
        clockIncrement = increment;
      }
    }
  
    // Restart clock with new time control
    stopClock();
    startClock();
  }


  /** Handle variant change */
  function onVariantChange() {
    // Variant change requires a new game
    // Just update the display; newGame() will use the selected variant
    updateStatus();
  }


/** Rematch: start a new game with same opponent, colors swapped */function rematch() {  elements.rematchBtn.style.display = 'none';  elements.newGameBtn.style.display = 'inline-block';  newGame();}
  
/** Export game as PGN */
function exportPGN() {
  // Generate PGN from game history
  const moves = game.history({ verbose: true });
  let pgn = "1. ";
  for (let i = 0; i < moves.length; i++) {
    const move = moves[i];
    pgn += move.san;
    if (i < moves.length - 1) {
      pgn += " - ";
    }
    if (move.captured) {
      pgn += "x";
    }
  }
  pgn += " *.";
  // Create download link
  const link = document.createElement("a");
  link.href = "data:text/plain;charset=utf-8," + encodeURIComponent(pgn);
  link.download = "chess-game.pgn";
  link.textContent = "Download PGN";
  // Trigger click
  link.click();
}


/** Render move list UI */
function renderMoveList() {
  const moves = game.history({ verbose: true });
  const moveListDiv = document.getElementById('move-list');
  const moveListPanel = document.getElementById('move-list-panel');
  
  if (moves.length === 0) {
    moveListDiv.innerHTML = 'No moves yet';
    moveListPanel.style.display = 'none';
    return;
  }
  
  moveListPanel.style.display = 'block';
  let html = '';
  
  moves.forEach((move, index) => {
    const san = move.san;
    const moveNumber = Math.floor(index / 2) + 1;
    const isWhiteMove = index % 2 === 0;
    const opponentColor = isWhiteMove ? 'Black' : 'White';
    
    // Add annotation based on move type
    let annotation = '';
    if (move.captured) {
      annotation = ' (capture)';
    }
    
    // Highlight the move if it's the current position boundary
    const isCurrent = index === game.history().length - 1;
    
    html += `<div style="padding: 2px 4px; border-radius: 3px; margin: 2px 0;
      cursor: pointer; color: ${isCurrent ? 'var(--accent)' : 'var(--muted-foreground)'}"
      onclick="navigateToMove(${index})">
      <span style="width: 30px;">${moveNumber}.</span>
      <span>${san}${annotation}</span>
    </div>`;
  });
  
  moveListDiv.innerHTML = html;
}

/** Navigate to move at given index */
function navigateToMove(moveIndex) {
  const moves = game.history({ verbose: true });
  if (moveIndex < 0 || moveIndex >= moves.length) return;
  
  // Make the move and update board
  for (let i = 0; i <= moveIndex; i++) {
    game.makeMove(moves[i]);
  }
  
  board.setPosition(game.fen(), false);
  clearHighlights();
  updateStatus();
  checkGameOver();
  
  // Hide move list
  document.getElementById('move-list-panel').style.display = 'none';
}


/** Send a chat message */function sendChat() {  const message = elements.chatInput.value.trim();  if (!message) return;  // Send via Free4Talk MESSAGE protocol  Free4TalkClient.sendMessage(null, { type: "CHAT", text: message });  elements.chatInput.value = "";  elements.chatInput.disabled = true;  setTimeout(() => { elements.chatInput.disabled = false; }, 100);}
/** Start the app *//** Start the app */
init();
export { init, newGame };

/** Network messaging - Free4Talk protocol handling */

import { Free4TalkClient } from '../assets/free4talk-client.js';
import {
  CHESS_MSG,
  COLOR,
} from './constants.js';

class NetworkManager {
  constructor(gameState, boardUI, clock, soundManager, uiCallbacks) {
    this.gameState = gameState;
    this.boardUI = boardUI;
    this.clock = clock;
    this.soundManager = soundManager;
    this.uiCallbacks = uiCallbacks; // { onGameOver, onDrawOffer, onDrawResponse, onOpponentResign, onStatusUpdate }
  }

  /** Send move to opponent with sequence number */
  sendMove(move) {
    const seq = this.gameState.incrementSequence();

    const msg = {
      type: CHESS_MSG.MOVE,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      san: move.san,
      fen: this.gameState.getFEN(),
      turn: this.gameState.getTurn(),
      pgn: this.gameState.getPGN(),
      seq,
    };

    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
  }

  /** Send current game state to all participants */
  sendGameState() {
    const msg = {
      type: CHESS_MSG.GAME_STATE,
      fen: this.gameState.getFEN(),
      turn: this.gameState.getTurn(),
      pgn: this.gameState.getPGN(),
      seq: this.gameState.getSequence(),
    };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
  }

  /** Request game state sync (for guests) */
  requestSync() {
    const msg = { type: CHESS_MSG.SYNC_REQUEST };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
  }

  /** Offer a draw */
  offerDraw() {
    if (this.gameState.gameOver) return;

    const msg = { type: CHESS_MSG.DRAW_OFFER };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    if (this.uiCallbacks.onDrawOffer) {
      this.uiCallbacks.onDrawOffer();
    }
  }

  /** Cancel draw offer */
  cancelDrawOffer() {
    // In a real implementation, you'd send a cancel message
    // For now, just reset UI via callback
    if (this.uiCallbacks.onDrawCancel) {
      this.uiCallbacks.onDrawCancel();
    }
  }

  /** Accept draw offer */
  acceptDraw() {
    const msg = { type: CHESS_MSG.DRAW_RESPONSE, accept: true };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    if (this.uiCallbacks.onDrawAccept) {
      this.uiCallbacks.onDrawAccept();
    }
  }

  /** Resign game */
  resign() {
    if (this.gameState.gameOver) return;

    const msg = { type: CHESS_MSG.RESIGN };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    this.gameState.gameOver = true;
    const winner = this.gameState.myColor === COLOR.white ? 'Black' : 'White';
    if (this.uiCallbacks.onResign) {
      this.uiCallbacks.onResign(winner);
    }
  }

  /** Send chat message */
  sendChat(text) {
    if (!text.trim()) return;

    Free4TalkClient.sendMessage(null, { type: CHESS_MSG.CHAT, text });
  }

  /** Handle incoming chess message */
  handleMessage({ from, data }) {
    switch (data.type) {
      case CHESS_MSG.GAME_STATE:
        this.handleGameState(data);
        break;
      case CHESS_MSG.MOVE:
        this.handleOpponentMove(data);
        break;
      case CHESS_MSG.GAME_OVER:
        this.handleGameOver(data);
        break;
      case CHESS_MSG.DRAW_OFFER:
        this.handleDrawOffer(from);
        break;
      case CHESS_MSG.DRAW_RESPONSE:
        this.handleDrawResponse(data.accept);
        break;
      case CHESS_MSG.RESIGN:
        this.handleOpponentResign();
        break;
      case CHESS_MSG.SYNC_REQUEST:
        this.sendGameState();
        break;
      case CHESS_MSG.SYNC_RESPONSE:
        this.handleGameState(data);
        break;
      case CHESS_MSG.ACK:
        this.handleAck(data.seq);
        break;
      case CHESS_MSG.CHAT:
        this.handleChat(from, data.text);
        break;
      default:
        break;
    }
  }

  /** Handle full game state sync */
  handleGameState(data) {
    this.gameState.loadFEN(data.fen);
    this.boardUI.setPosition(data.fen, false);
    this.boardUI.clearHighlights();

    // Update sequence tracking
    if (data.seq !== undefined) {
      this.gameState.updateAcknowledgedSequence(data.seq);
    }

    // If there's a last move in history, highlight it
    const history = this.gameState.getHistory({ verbose: true });
    if (history.length > 0) {
      const lastMove = history[history.length - 1];
      this.boardUI.highlightLastMove(lastMove.from, lastMove.to);
    }

    if (this.uiCallbacks.onStateLoad) {
      this.uiCallbacks.onStateLoad();
    }
  }

  /** Apply opponent's move */
  handleOpponentMove(data) {
    // Sequence check: ignore stale moves (out of order)
    if (data.seq !== undefined && data.seq <= this.gameState.getAcknowledgedSequence()) {
      return; // Stale move, ignore
    }

    // Apply the move
    const move = this.gameState.applyOpponentMove(data);

    if (move) {
      this.boardUI.clearHighlights();
      this.boardUI.highlightLastMove(move.from, move.to);

      // Play sound
      this.soundManager.playMoveSound(move);

      // Update sequence tracking
      if (data.seq !== undefined) {
        this.gameState.updateAcknowledgedSequence(data.seq);
      }

      if (this.uiCallbacks.onMoveApplied) {
        this.uiCallbacks.onMoveApplied(move);
      }

      // Check for game over
      this.checkGameOver();
    }
  }

  /** Handle game over message */
  handleGameOver(data) {
    this.gameState.gameOver = true;
    this.clock.stop();
    this.boardUI.disableMoveInput();

    let message = '';
    if (data.result === '1-0') {
      message = 'White wins by ' + data.reason + '!';
    } else if (data.result === '0-1') {
      message = 'Black wins by ' + data.reason + '!';
    } else {
      message = 'Draw by ' + data.reason + '!';
    }

    if (this.uiCallbacks.onGameOver) {
      this.uiCallbacks.onGameOver(message, data.result, data.reason);
    }
  }

  /** Handle draw offer from opponent */
  handleDrawOffer(from) {
    this.gameState.pendingDrawOffer = true;
    if (this.uiCallbacks.onDrawOfferReceived) {
      this.uiCallbacks.onDrawOfferReceived();
    }
  }

  /** Handle draw response */
  handleDrawResponse(accept) {
    this.gameState.pendingDrawOffer = false;
    if (this.uiCallbacks.onDrawResponse) {
      this.uiCallbacks.onDrawResponse(accept);
    }
  }

  /** Handle opponent resignation */
  handleOpponentResign() {
    this.gameState.gameOver = true;
    this.clock.stop();
    this.boardUI.disableMoveInput();

    const winner = this.gameState.myColor === COLOR.white ? 'White' : 'Black';
    if (this.uiCallbacks.onOpponentResign) {
      this.uiCallbacks.onOpponentResign(winner);
    }
  }

  /** Handle ACK from opponent */
  handleAck(seq) {
    this.gameState.updateAcknowledgedSequence(seq);
  }

  /** Handle chat message */
  handleChat(from, text) {
    if (this.uiCallbacks.onChat) {
      this.uiCallbacks.onChat(from, text);
    }
  }

  /** Check for game over conditions */
  checkGameOver() {
    if (this.gameState.isGameOver()) {
      this.gameState.gameOver = true;
      const details = this.gameState.getGameOverDetails();

      const msg = {
        type: CHESS_MSG.GAME_OVER,
        result: details.result,
        reason: details.reason,
      };

      Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
      this.handleGameOver(msg);
    }

    // Check time loss
    const timeLoss = this.gameState.checkTimeLoss();
    if (timeLoss) {
      this.clock.stop();
      this.gameState.gameOver = true;
      this.boardUI.disableMoveInput();

      const msg = {
        type: CHESS_MSG.GAME_OVER,
        result: timeLoss.winner === 'White' ? '1-0' : '0-1',
        reason: 'time loss',
      };

      Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
      this.handleGameOver(msg);
    }
  }

  /** Set my color */
  setMyColor(color) {
    this.gameState.myColor = color;
  }

  /** Set spectator mode */
  setSpectator(isSpectator) {
    this.gameState.isSpectator = isSpectator;
    if (isSpectator) {
      this.boardUI.disableMoveInput();
    }
  }
}

export { NetworkManager };

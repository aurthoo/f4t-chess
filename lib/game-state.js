/** Core game state management */

import { Chess } from 'chess.js';
import {
  CHESS_VARIANTS,
  COLOR,
  DEFAULT_CLOCK_TIME,
  colorFromTurn,
  resultForWinner,
} from './constants.js';

class GameState {
  constructor() {
    this.game = new Chess();
    this.chessVariant = CHESS_VARIANTS.standard;
    this.gameOver = false;
    this.pendingDrawOffer = false;
    this.moveSequence = 0;
    this.lastAcknowledgedSequence = 0;
    this.myColor = COLOR.white;
    this.isSpectator = false;
    this.clockTime = { white: DEFAULT_CLOCK_TIME, black: DEFAULT_CLOCK_TIME };
    this.clockIncrement = 0;
  }

  /** Reset game to initial state */
  reset() {
    this.game.reset();
    this.gameOver = false;
    this.pendingDrawOffer = false;
    this.moveSequence = 0;
    this.lastAcknowledgedSequence = 0;
    this.clockTime = { white: DEFAULT_CLOCK_TIME, black: DEFAULT_CLOCK_TIME };
    this.clockIncrement = 0;
  }

  /** Initialize chess.js with selected variant */
  initializeVariant(variant) {
    this.chessVariant = variant;
    let chessGame;

    switch (variant) {
      case CHESS_VARIANTS.chess960:
        chessGame = new Chess({ variant: 'chess960' });
        break;
      case CHESS_VARIANTS.kingofthehill:
        chessGame = new Chess({ variant: 'kingofthehill' });
        break;
      case CHESS_VARIANTS.threecheck:
        chessGame = new Chess({ variant: 'threecheck' });
        break;
      default:
        chessGame = new Chess();
    }

    this.game = chessGame;
    return chessGame.fen();
  }

  /** Get starting FEN for current variant */
  getStartFEN() {
    if (this.chessVariant === CHESS_VARIANTS.chess960) {
      return this.game.fen();
    }
    return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  }

  /** Make a move and return move object */
  makeMove(moveData) {
    const move = this.game.move({
      from: moveData.from,
      to: moveData.to,
      promotion: moveData.promotion || 'q',
    });
    return move;
  }

  /** Apply opponent's move */
  applyOpponentMove(moveData) {
    return this.game.move({
      from: moveData.from,
      to: moveData.to,
      promotion: moveData.promotion,
    });
  }

  /** Load position from FEN */
  loadFEN(fen) {
    return this.game.load(fen);
  }

  /** Get current FEN */
  getFEN() {
    return this.game.fen();
  }

  /** Get current PGN */
  getPGN() {
    return this.game.pgn();
  }

  /** Get whose turn it is (chess.js code: 'w' | 'b') */
  getTurn() {
    return this.game.turn();
  }

  /** Get whose turn it is as an app color ('white' | 'black') */
  getTurnColor() {
    return colorFromTurn(this.game.turn());
  }

  /** Whether the local player can move right now. */
  canMove() {
    return !this.gameOver && !this.isSpectator && this.getTurnColor() === this.myColor;
  }

  /** Check if game is over */
  isGameOver() {
    return this.game.isGameOver();
  }

  /** Get game over details */
  getGameOverDetails() {
    if (this.game.isCheckmate()) {
      const mated = this.getTurnColor();
      return {
        result: resultForWinner(mated === COLOR.white ? COLOR.black : COLOR.white),
        reason: 'checkmate',
      };
    }
    if (this.game.isDraw()) {
      let reason = 'draw';
      if (this.game.isStalemate()) reason = 'stalemate';
      else if (this.game.isThreefoldRepetition()) reason = 'threefold repetition';
      else if (this.game.isInsufficientMaterial()) reason = 'insufficient material';
      else if (this.game.isFiftyMoves()) reason = 'fifty-move rule';
      return { result: '1/2-1/2', reason };
    }
    return null;
  }

  /** Get move history */
  getHistory(options = {}) {
    return this.game.history(options);
  }

  /** Check if in check */
  isCheck() {
    return this.game.isCheck();
  }

  /** Get king square for side to move */
  getKingSquare() {
    const turn = this.game.turn();
    const board = this.game.board();
    for (const row of board) {
      for (const piece of row) {
        if (piece && piece.type === 'k' && piece.color === (turn === 'w' ? 'w' : 'b')) {
          return piece.square;
        }
      }
    }
    return null;
  }

  /** Increment move sequence */
  incrementSequence() {
    this.moveSequence++;
    return this.moveSequence;
  }

  /** Get current sequence */
  getSequence() {
    return this.moveSequence;
  }

  /** Update acknowledged sequence */
  updateAcknowledgedSequence(seq) {
    if (seq !== undefined && seq > this.lastAcknowledgedSequence) {
      this.lastAcknowledgedSequence = seq;
    }
  }

  /** Get acknowledged sequence */
  getAcknowledgedSequence() {
    return this.lastAcknowledgedSequence;
  }

  /** Set clock time */
  setClockTime(white, black) {
    this.clockTime.white = white;
    this.clockTime.black = black;
  }

  /** Get clock time */
  getClockTime() {
    return { ...this.clockTime };
  }

  /** Decrement clock for current player */
  decrementClock() {
    const player = colorFromTurn(this.game.turn());
    this.clockTime[player] -= 1;
    return this.clockTime[player];
  }

  /** Set clock increment */
  setClockIncrement(increment) {
    this.clockIncrement = increment;
  }

  /** Get clock increment */
  getClockIncrement() {
    return this.clockIncrement;
  }

  /** Check for time loss */
  checkTimeLoss() {
    if (this.clockTime.white <= 0) return { winner: COLOR.black, reason: 'time' };
    if (this.clockTime.black <= 0) return { winner: COLOR.white, reason: 'time' };
    return null;
  }
}

export { GameState };

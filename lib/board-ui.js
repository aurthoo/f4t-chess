/** Board UI management - cm-chessboard initialization, rendering, highlights */

import { Chessboard, FEN } from 'cm-chessboard/Chessboard.js';
import { Markers } from 'cm-chessboard/extensions/markers/Markers.js';
import { PromotionDialog } from 'cm-chessboard/extensions/promotion-dialog/PromotionDialog.js';
import { Arrows } from 'cm-chessboard/extensions/arrows/Arrows.js';
import {
  MARKER_TYPE,
  MARKER_COLOR,
  COLOR,
  INPUT_EVENT_TYPE,
} from './constants.js';

class BoardUI {
  constructor() {
    this.board = null;
    this.moveInputHandler = null;
  }

  /** Initialize the chessboard */
  init(containerId, orientation, moveInputHandler) {
    this.moveInputHandler = moveInputHandler;

    this.board = new Chessboard(document.getElementById(containerId), {
      position: FEN.start,
      orientation,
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
    this.board.enableMoveInput(this.handleMoveInput.bind(this));

    // Add custom styles for valid move highlights
    this.addBoardStyles();

    return this.board;
  }

  /** Add custom CSS for move highlighting */
  addBoardStyles() {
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
  handleMoveInput(event) {
    if (this.moveInputHandler) {
      return this.moveInputHandler(event);
    }
    return true;
  }

  /** Clear all board highlights */
  clearHighlights() {
    if (!this.board) return;
    this.board.removeMarkers(MARKER_TYPE.circle);
    this.board.removeMarkers(MARKER_TYPE.square);
    this.board.removeMarkers(MARKER_TYPE.frame);
  }

  /** Highlight the last move */
  highlightLastMove(from, to) {
    if (!this.board) return;
    this.board.addMarker(from, MARKER_TYPE.frame, MARKER_COLOR.yellow);
    this.board.addMarker(to, MARKER_TYPE.frame, MARKER_COLOR.yellow);
  }

  /** Show legal moves for selected piece */
  showLegalMoves(square, game) {
    if (!this.board) return;
    const moves = game.moves({ square, verbose: true });
    if (moves.length > 0) {
      this.clearHighlights();
      moves.forEach(move => {
        const targetSquare = move.to;
        if (move.captured) {
          this.board.addMarker(targetSquare, MARKER_TYPE.square, MARKER_COLOR.red);
        } else {
          this.board.addMarker(targetSquare, MARKER_TYPE.circle, MARKER_COLOR.green);
        }
      });
    }
  }

  /** Highlight king in check */
  highlightCheck(kingSquare) {
    if (!this.board || !kingSquare) return;
    this.board.addMarker(kingSquare, MARKER_TYPE.square, MARKER_COLOR.red);
  }

  /** Set board position */
  setPosition(fen, animate = false) {
    if (!this.board) return;
    this.board.setPosition(fen, animate);
  }

  /** Get board instance */
  getBoard() {
    return this.board;
  }

  /** Enable move input */
  enableMoveInput() {
    if (this.board) {
      this.board.enableMoveInput(this.handleMoveInput.bind(this));
    }
  }

  /** Disable move input */
  disableMoveInput() {
    if (this.board) {
      this.board.disableMoveInput();
    }
  }

  /** Set board orientation */
  setOrientation(color) {
    if (this.board) {
      this.board.setOrientation(color);
    }
  }
}

export { BoardUI };

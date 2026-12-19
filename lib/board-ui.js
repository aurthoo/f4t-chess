/** Board UI management - cm-chessboard initialization, rendering, highlights */

import { COLOR, INPUT_EVENT_TYPE } from './constants.js';

class BoardUI {
  constructor() {
    this.board = null;
    this.moveInputHandler = null;
    this.moveInputEnabled = false;
    this.orientation = COLOR.white;
    this.moveInputGuard = null;
    this._projectionQueue = Promise.resolve();
    this._latestProjection = null;
  }

  /** Initialize the chessboard */
  async init(containerId, orientation, moveInputHandler) {
    const [
      { Chessboard, FEN, COLOR: CMB_COLOR },
      { Markers, MARKER_TYPE },
      { PromotionDialog },
      { Arrows },
    ] = await Promise.all([
      import('cm-chessboard/Chessboard.js'),
      import('cm-chessboard/extensions/markers/Markers.js'),
      import('cm-chessboard/extensions/promotion-dialog/PromotionDialog.js'),
      import('cm-chessboard/extensions/arrows/Arrows.js'),
    ]);
    this.moveInputHandler = moveInputHandler;
    this.orientation = orientation;

    const cmOrientation =
      orientation === COLOR.white ? CMB_COLOR.white : CMB_COLOR.black;

    this.board = new Chessboard(document.getElementById(containerId), {
      position: FEN.start,
      orientation: cmOrientation,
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
        { class: Markers, props: { autoMarkers: null } },
        { class: PromotionDialog },
        { class: Arrows },
      ],
    });

    // Ensure orientation is applied after construction so each player sees
    // their own color at the bottom of the board.
    this.board.setOrientation(cmOrientation);

    this.moveInputEnabled = false;
    this.markerType = MARKER_TYPE;

    return this.board;
  }

  setMoveInputGuard(guard) {
    this.moveInputGuard = typeof guard === 'function' ? guard : null;
  }

  isMoveInputAllowed() {
    return this.moveInputGuard ? this.moveInputGuard() === true : true;
  }

  /** Handle move input from user */
  handleMoveInput(event) {
    if (!this.isMoveInputAllowed()) return false;
    if (this.moveInputHandler) {
      return this.moveInputHandler(event);
    }
    return true;
  }

  /** Clear all board highlights */
  clearHighlights() {
    if (!this.board) return;
    this.board.removeMarkers();
  }

  /** Highlight the last move */
  highlightLastMove(from, to) {
    if (!this.board) return;
    this.board.addMarker(this.markerType.frame, from);
    this.board.addMarker(this.markerType.frame, to);
  }

  /** Show legal moves for selected piece */
  showLegalMoves(square, game) {
    if (!this.board) return;
    const moves = game.moves({ square, verbose: true });
    if (moves.length > 0) {
      this.clearHighlights();
      this.board.addLegalMovesMarkers(moves);
    }
  }

  /** Highlight king in check */
  highlightCheck(kingSquare) {
    if (!this.board || !kingSquare) return;
    this.board.addMarker(this.markerType.circleDanger, kingSquare);
  }

  /** Project canonical FEN and its last-move markers onto the board. */
  projectPosition(fen, lastMove) {
    if (!this.board) return Promise.resolve();

    const request = {
      ticket: (this._latestProjection?.ticket ?? 0) + 1,
      fen,
      lastMove,
    };
    this._latestProjection = request;

    const projection = this._projectionQueue
      .catch(() => {})
      .then(async () => {
        if (request !== this._latestProjection) return;
        await this.board.setPosition(request.fen, false);
        if (request !== this._latestProjection) return;
        this.clearHighlights();
        if (request.lastMove?.from && request.lastMove?.to) {
          this.highlightLastMove(request.lastMove.from, request.lastMove.to);
        }
      });
    this._projectionQueue = projection;
    return projection;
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
    if (!this.isMoveInputAllowed()) {
      this.disableMoveInput();
      return false;
    }
    if (this.board && !this.moveInputEnabled) {
      this.board.enableMoveInput(this.handleMoveInput.bind(this));
      this.moveInputEnabled = true;
    }
    return this.moveInputEnabled;
  }

  /** Disable move input */
  disableMoveInput() {
    if (this.board) {
      this.board.disableMoveInput();
      this.moveInputEnabled = false;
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

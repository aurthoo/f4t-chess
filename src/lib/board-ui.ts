/** Board UI management - cm-chessboard initialization, rendering, highlights */

import { COLOR as CMB_COLOR, FEN } from 'cm-chessboard/Chessboard.js';
import { Markers, MARKER_TYPE } from 'cm-chessboard/extensions/markers/Markers.js';
import { PromotionDialog } from 'cm-chessboard/extensions/promotion-dialog/PromotionDialog.js';
import { Arrows } from 'cm-chessboard/extensions/arrows/Arrows.js';
import { COLOR } from './constants.js';
import type { MoveInputEvent } from 'cm-chessboard/Chessboard.js';
import type { ChessInstance } from 'chess.js';
import type { BoardUILike } from '../types/deps.js';

interface CMBChessboardInstance {
  setPosition(position: string, animate?: boolean): void;
  getPosition(): Record<string, string>;
  setOrientation(orientation: string): void;
  enableMoveInput(handler: (event: MoveInputEvent) => boolean): void;
  disableMoveInput(): void;
  addMarker(type: string, square: string, color?: string): void;
  removeMarkers(type?: string): void;
  addLegalMovesMarkers(moves: unknown[]): void;
  on(event: string, handler: (...args: unknown[]) => void): void;
  off(event: string, handler: (...args: unknown[]) => void): void;
  destroy(): void;
  projectPosition(
    fen: string,
    lastMove: { from: string; to: string } | null,
    options?: { animate?: boolean }
  ): Promise<void>;
}

class BoardUI implements BoardUILike {
  board: CMBChessboardInstance | null;
  moveInputHandler: ((event: MoveInputEvent) => boolean) | null;
  moveInputEnabled: boolean;
  orientation: string;
  _projectionQueue: Promise<void>;
  _latestProjection: { ticket: number; fen: string; lastMove: { from: string; to: string } | null; animate: boolean } | null;

  constructor() {
    this.board = null;
    this.moveInputHandler = null;
    this.moveInputEnabled = false;
    this.orientation = COLOR.white;
    this._projectionQueue = Promise.resolve();
    this._latestProjection = null;
  }

  /** Initialize the chessboard */
  async init(containerId: string, orientation: string, moveInputHandler: (event: MoveInputEvent) => boolean): Promise<CMBChessboardInstance> {
    this.moveInputHandler = moveInputHandler;
    this.orientation = orientation;

    const cmOrientation =
      orientation === COLOR.white ? CMB_COLOR.white : CMB_COLOR.black;

    const container = document.getElementById(containerId);
    if (!container) {
      throw new Error(`Container element not found: ${containerId}`);
    }

    // Chessboard is loaded from CDN via importmap.
    const ChessboardModule = (await import('cm-chessboard/Chessboard.js')) as unknown as {
      default?: new (
        container: HTMLElement,
        options: Record<string, unknown>
      ) => CMBChessboardInstance;
      Chessboard?: new (
        container: HTMLElement,
        options: Record<string, unknown>
      ) => CMBChessboardInstance;
    };
    const ChessboardClass = ChessboardModule.default ?? ChessboardModule.Chessboard;
    if (!ChessboardClass) {
      throw new Error('cm-chessboard Chessboard export not found');
    }
    this.board = new ChessboardClass(container, {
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

    // Enable move input
    this.board.enableMoveInput(this.handleMoveInput.bind(this));
    this.moveInputEnabled = true;

    return this.board;
  }

  /** Handle move input from user */
  handleMoveInput(event: MoveInputEvent): boolean {
    if (this.moveInputHandler) {
      return this.moveInputHandler(event);
    }
    return true;
  }

  /** Clear all board highlights */
  clearHighlights(): void {
    if (!this.board) return;
    this.board.removeMarkers();
  }

  /** Highlight the last move */
  highlightLastMove(from: string, to: string): void {
    if (!this.board) return;
    this.board.addMarker(MARKER_TYPE.frame, from);
    this.board.addMarker(MARKER_TYPE.frame, to);
  }

  /** Show legal moves for selected piece */
  showLegalMoves(square: string, game: ChessInstance): void {
    if (!this.board) return;
    const moves = game.moves({ square, verbose: true });
    this.clearHighlights();
    if (moves.length > 0) {
      this.board.addLegalMovesMarkers(moves);
    }
  }

  /** Highlight king in check */
  highlightCheck(kingSquare: string): void {
    if (!this.board || !kingSquare) return;
    this.board.addMarker(MARKER_TYPE.circleDanger, kingSquare);
  }

  /** Set board position */
  setPosition(fen: string, animate = false): void {
    if (!this.board) return;
    this.board.setPosition(fen, animate);
  }

  /** Get board instance */
  getBoard(): CMBChessboardInstance | null {
    return this.board;
  }

  /** Enable move input */
  enableMoveInput(): void {
    if (this.board && !this.moveInputEnabled) {
      this.board.enableMoveInput(this.handleMoveInput.bind(this));
      this.moveInputEnabled = true;
    }
  }

  /** Disable move input */
  disableMoveInput(): void {
    if (this.board) {
      this.board.disableMoveInput();
      this.moveInputEnabled = false;
    }
  }

  /** Set a move input guard function that gates whether moves are allowed. */
  setMoveInputGuard(guard: () => boolean): void {
    this._moveInputGuard = guard;
  }

  /** Check the move input guard before allowing a move. */
  checkMoveInputGuard(): boolean {
    return this._moveInputGuard ? this._moveInputGuard() : true;
  }

  private _moveInputGuard: (() => boolean) | null = null;

  /** Project a position onto the board (used for sync/restore). */
  projectPosition(fen: string, lastMove: { from: string; to: string } | null, options: { animate?: boolean } = {}): Promise<void> {
    if (!this.board) return Promise.resolve();

    const request = {
      ticket: (this._latestProjection?.ticket ?? 0) + 1,
      fen,
      lastMove,
      animate: options.animate ?? false,
    };
    this._latestProjection = request;

    const projection = this._projectionQueue
      .catch(() => {})
      .then(async () => {
        if (request !== this._latestProjection) return;
        const board = this.board;
        if (!board) return;
        await board.setPosition(request.fen, request.animate);
        if (request !== this._latestProjection) return;
        this.clearHighlights();
        if (request.lastMove?.from && request.lastMove?.to) {
          this.highlightLastMove(request.lastMove.from, request.lastMove.to);
        }
      });
    this._projectionQueue = projection;
    return projection;
  }
  setOrientation(color: string): void {
    if (this.board) {
      this.board.setOrientation(color);
    }
  }
}

export { BoardUI };
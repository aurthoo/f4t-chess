// Minimal type declarations for cm-chessboard (https://github.com/shaack/cm-chessboard)
// Only types actually used by this codebase

export type Color = 'white' | 'black';

export interface Position {
  [square: string]: string; // e.g., 'e2': 'wp', 'e4': ''
}

export interface StyleOptions {
  cssClass?: string;
  showCoordinates?: boolean;
  borderType?: 'frame' | 'thin' | 'none';
  aspectRatio?: number;
  animationDuration?: number;
}

export interface ChessboardOptions {
  position?: Position | 'start';
  orientation?: Color;
  responsive?: boolean;
  assetsUrl?: string;
  style?: StyleOptions;
  extensions?: ChessboardExtension[];
}

export interface ChessboardExtension {
  class: ExtensionClass;
  props?: Record<string, unknown>;
}

export interface ExtensionClass {
  new (board: Chessboard, props?: Record<string, unknown>): ExtensionInstance;
}

export interface ExtensionInstance {
  // Base extension interface
}

export interface Chessboard {
  new (container: HTMLElement, options: ChessboardOptions): Chessboard;
  setPosition(position: Position | 'start', animate?: boolean): void;
  getPosition(): Position;
  setOrientation(orientation: Color): void;
  enableMoveInput(handler: (event: MoveInputEvent) => boolean): void;
  disableMoveInput(): void;
  addMarker(type: MarkerType, square: string, color?: string): void;
  removeMarkers(type?: MarkerType): void;
  addLegalMovesMarkers(moves: Move[]): void;
  on(event: string, handler: (...args: unknown[]) => void): void;
  off(event: string, handler: (...args: unknown[]) => void): void;
  destroy(): void;
}

export type MarkerType = 'square' | 'circle' | 'frame' | 'dot';

export interface MoveInputEvent {
  type: InputEventType;
  square?: string;
  squareFrom?: string;
  squareTo?: string;
  promotion?: string;
  piece?: string;
}

export type InputEventType =
  'moveInputStarted' | 'validateMoveInput' | 'moveInputCanceled' | 'moveInputFinished';

export const COLOR: { white: 'white'; black: 'black' };
export const FEN: { start: Position; empty: Position };
export const INPUT_EVENT_TYPE: {
  moveInputStarted: 'moveInputStarted';
  validateMoveInput: 'validateMoveInput';
  moveInputCanceled: 'moveInputCanceled';
  moveInputFinished: 'moveInputFinished';
};

// Extensions
export interface Markers extends ExtensionInstance {
  addMarker(type: MarkerType, square: string, color?: string): void;
  removeMarkers(type?: MarkerType): void;
  setAutoMarkers(markers: Array<{ type: MarkerType; square: string; color?: string }> | null): void;
}

export interface PromotionDialog extends ExtensionInstance {
  // Promotion dialog extension - no public API needed
}

export interface Arrows extends ExtensionInstance {
  addArrow(from: string, to: string, color?: string): void;
  removeArrows(): void;
}

export const Markers: {
  new (
    board: Chessboard,
    props?: { autoMarkers?: Array<{ type: MarkerType; square: string; color?: string }> | null },
  ): Markers;
};
export const PromotionDialog: {
  new (board: Chessboard, props?: Record<string, unknown>): PromotionDialog;
};
export const Arrows: { new (board: Chessboard, props?: Record<string, unknown>): Arrows };
export const MARKER_TYPE: {
  square: 'square';
  circle: 'circle';
  frame: 'frame';
  dot: 'dot';
  circleDanger: 'circleDanger';
};

// Type exports barrel file

export * from './deps';

// Re-export chess.js types
export { Chess } from './chess';
export type {
  ChessInstance,
  Color as ChessColor,
  PieceSymbol,
  Square,
  Move as ChessMove,
} from './chess';

// Re-export cm-chessboard types (use export type for all to satisfy isolatedModules)
export type {
  Chessboard,
  ChessboardOptions,
  Position,
  StyleOptions,
  ChessboardExtension,
  ExtensionClass,
  ExtensionInstance,
  MarkerType,
  MoveInputEvent,
  InputEventType,
  Color,
  FEN as FENType,
  INPUT_EVENT_TYPE as InputEventTypeType,
  MARKER_TYPE as MarkerTypeType,
  Markers as MarkersType,
  PromotionDialog as PromotionDialogType,
  Arrows as ArrowsType,
} from './cm-chessboard';
export {
  COLOR as CMB_COLOR,
  FEN,
  INPUT_EVENT_TYPE,
  MARKER_TYPE,
  Markers,
  PromotionDialog,
  Arrows,
} from './cm-chessboard';

/** Game constants and shared enums */

// Marker types - from cm-chessboard Markers extension
export const MARKER_TYPE = {
  square: 'square',
  circle: 'circle',
  frame: 'frame',
};

// Marker colors - cm-chessboard does not export MARKER_COLOR; define locally
export const MARKER_COLOR = {
  red: 'red',
  green: 'green',
  yellow: 'yellow',
};

// Chess colors from cm-chessboard
export const COLOR = {
  white: 'white',
  black: 'black',
};

// Input event types from cm-chessboard
export const INPUT_EVENT_TYPE = {
  moveInputStarted: 'moveInputStarted',
  validateMoveInput: 'validateMoveInput',
  moveInputCanceled: 'moveInputCanceled',
  moveInputFinished: 'moveInputFinished',
};

// Message types for chess protocol
export const CHESS_MSG = {
  GAME_STATE: 'GAME_STATE',
  MOVE: 'MOVE',
  GAME_OVER: 'GAME_OVER',
  DRAW_OFFER: 'DRAW_OFFER',
  DRAW_RESPONSE: 'DRAW_RESPONSE',
  RESIGN: 'RESIGN',
  SYNC_REQUEST: 'SYNC_REQUEST',
  SYNC_RESPONSE: 'SYNC_RESPONSE',
  ACK: 'ACK',
  CHAT: 'CHAT',
};

// Default time control (5 minutes each)
export const DEFAULT_TIME_CONTROL = '5+0';
export const DEFAULT_CLOCK_TIME = 5 * 60; // seconds

// Chess variants
export const CHESS_VARIANTS = {
  standard: 'standard',
  chess960: 'chess960',
  kingofthehill: 'kingofthehill',
  threecheck: 'threecheck',
};

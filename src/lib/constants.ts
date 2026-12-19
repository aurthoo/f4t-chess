/** Game constants and shared enums */

// Chess colors from cm-chessboard
export const COLOR = {
  white: 'white',
  black: 'black',
} as const;

// Chess.js turn codes
export const TURN = {
  white: 'w',
  black: 'b',
} as const;

/** Normalize a chess.js turn code or app color to an app color. */
export function normalizeColor(color: string): string | null {
  if (color === COLOR.white || color === TURN.white) return COLOR.white;
  if (color === COLOR.black || color === TURN.black) return COLOR.black;
  return null;
}

/** Convert a chess.js turn code ('w' | 'b') to an app color ('white' | 'black'). */
export function colorFromTurn(turn: string | null): string {
  if (turn === null) return COLOR.white;
  return normalizeColor(turn) ?? COLOR.white;
}

/** Convert an app color to a chess.js turn code. */
export function turnFromColor(color: string): string {
  return normalizeColor(color) === COLOR.black ? TURN.black : TURN.white;
}

/** Result string for the winning color. */
export function resultForWinner(winner: string): string {
  if (winner === COLOR.white) return '1-0';
  if (winner === COLOR.black) return '0-1';
  return '1/2-1/2';
}

// Input event types from cm-chessboard
export const INPUT_EVENT_TYPE = {
  moveInputStarted: 'moveInputStarted',
  validateMoveInput: 'validateMoveInput',
  moveInputCanceled: 'moveInputCanceled',
  moveInputFinished: 'moveInputFinished',
} as const;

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
  CLOCK_STATE: 'CLOCK_STATE',
  NEW_GAME: 'NEW_GAME',
  STATE_SNAPSHOT: 'STATE_SNAPSHOT',
} as const;

// Default time control (5 minutes each)
export const DEFAULT_TIME_CONTROL = '5+0';
export const DEFAULT_CLOCK_TIME = 5 * 60; // seconds

// Chess variants
export const CHESS_VARIANTS = {
  standard: 'standard',
  chess960: 'chess960',
  kingofthehill: 'kingofthehill',
  threecheck: 'threecheck',
} as const;

// Match protocol envelope kinds (match-controller.js imports these)
export const MATCH_KINDS = {
  MATCH_CHALLENGE: 'MATCH_CHALLENGE',
  MATCH_ACCEPT: 'MATCH_ACCEPT',
  MATCH_DECLINE: 'MATCH_DECLINE',
  MATCH_CANCEL: 'MATCH_CANCEL',
  MATCH_START: 'MATCH_START',
  MATCH_START_ACK: 'MATCH_START_ACK',
  MATCH_MOVE: 'MATCH_MOVE',
  MOVE: 'MOVE',
  STATE_SNAPSHOT: 'STATE_SNAPSHOT',
  CLOCK_SNAPSHOT: 'CLOCK_SNAPSHOT',
  SYNC_REQUEST: 'SYNC_REQUEST',
  GAME_RESULT: 'GAME_RESULT',
  MATCH_PAUSE: 'MATCH_PAUSE',
  MATCH_RESUME: 'MATCH_RESUME',
  ACK: 'ACK',
} as const;

export type MatchKind = typeof MATCH_KINDS[keyof typeof MATCH_KINDS];

export const MATCH_PROTOCOL_VERSION = 1;

/** Backwards-compatible alias for the envelope kind map. */
export const MATCH_MSG = MATCH_KINDS;

// Type exports
export type Color = typeof COLOR[keyof typeof COLOR];
export type Turn = typeof TURN[keyof typeof TURN];
export type ChessVariant = typeof CHESS_VARIANTS[keyof typeof CHESS_VARIANTS];

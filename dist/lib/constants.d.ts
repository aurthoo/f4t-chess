/** Game constants and shared enums */
export declare const COLOR: {
    readonly white: "white";
    readonly black: "black";
};
export declare const TURN: {
    readonly white: "w";
    readonly black: "b";
};
/** Normalize a chess.js turn code or app color to an app color. */
export declare function normalizeColor(color: string): string | null;
/** Convert a chess.js turn code ('w' | 'b') to an app color ('white' | 'black'). */
export declare function colorFromTurn(turn: string | null): string;
/** Convert an app color to a chess.js turn code. */
export declare function turnFromColor(color: string): string;
/** Result string for the winning color. */
export declare function resultForWinner(winner: string): string;
export declare const INPUT_EVENT_TYPE: {
    readonly moveInputStarted: "moveInputStarted";
    readonly validateMoveInput: "validateMoveInput";
    readonly moveInputCanceled: "moveInputCanceled";
    readonly moveInputFinished: "moveInputFinished";
};
export declare const CHESS_MSG: {
    readonly GAME_STATE: "GAME_STATE";
    readonly MOVE: "MOVE";
    readonly GAME_OVER: "GAME_OVER";
    readonly DRAW_OFFER: "DRAW_OFFER";
    readonly DRAW_RESPONSE: "DRAW_RESPONSE";
    readonly RESIGN: "RESIGN";
    readonly SYNC_REQUEST: "SYNC_REQUEST";
    readonly SYNC_RESPONSE: "SYNC_RESPONSE";
    readonly ACK: "ACK";
    readonly CLOCK_STATE: "CLOCK_STATE";
    readonly NEW_GAME: "NEW_GAME";
    readonly STATE_SNAPSHOT: "STATE_SNAPSHOT";
};
export declare const DEFAULT_TIME_CONTROL = "5+0";
export declare const DEFAULT_CLOCK_TIME: number;
export declare const CHESS_VARIANTS: {
    readonly standard: "standard";
    readonly chess960: "chess960";
    readonly kingofthehill: "kingofthehill";
    readonly threecheck: "threecheck";
};
export declare const MATCH_KINDS: {
    readonly MATCH_CHALLENGE: "MATCH_CHALLENGE";
    readonly MATCH_ACCEPT: "MATCH_ACCEPT";
    readonly MATCH_DECLINE: "MATCH_DECLINE";
    readonly MATCH_CANCEL: "MATCH_CANCEL";
    readonly MATCH_START: "MATCH_START";
    readonly MATCH_START_ACK: "MATCH_START_ACK";
    readonly MATCH_MOVE: "MATCH_MOVE";
    readonly MOVE: "MOVE";
    readonly STATE_SNAPSHOT: "STATE_SNAPSHOT";
    readonly CLOCK_SNAPSHOT: "CLOCK_SNAPSHOT";
    readonly SYNC_REQUEST: "SYNC_REQUEST";
    readonly GAME_RESULT: "GAME_RESULT";
    readonly MATCH_PAUSE: "MATCH_PAUSE";
    readonly MATCH_RESUME: "MATCH_RESUME";
    readonly ACK: "ACK";
};
export type MatchKind = typeof MATCH_KINDS[keyof typeof MATCH_KINDS];
export declare const MATCH_PROTOCOL_VERSION = 1;
/** Backwards-compatible alias for the envelope kind map. */
export declare const MATCH_MSG: {
    readonly MATCH_CHALLENGE: "MATCH_CHALLENGE";
    readonly MATCH_ACCEPT: "MATCH_ACCEPT";
    readonly MATCH_DECLINE: "MATCH_DECLINE";
    readonly MATCH_CANCEL: "MATCH_CANCEL";
    readonly MATCH_START: "MATCH_START";
    readonly MATCH_START_ACK: "MATCH_START_ACK";
    readonly MATCH_MOVE: "MATCH_MOVE";
    readonly MOVE: "MOVE";
    readonly STATE_SNAPSHOT: "STATE_SNAPSHOT";
    readonly CLOCK_SNAPSHOT: "CLOCK_SNAPSHOT";
    readonly SYNC_REQUEST: "SYNC_REQUEST";
    readonly GAME_RESULT: "GAME_RESULT";
    readonly MATCH_PAUSE: "MATCH_PAUSE";
    readonly MATCH_RESUME: "MATCH_RESUME";
    readonly ACK: "ACK";
};
export type Color = typeof COLOR[keyof typeof COLOR];
export type Turn = typeof TURN[keyof typeof TURN];
export type ChessVariant = typeof CHESS_VARIANTS[keyof typeof CHESS_VARIANTS];
//# sourceMappingURL=constants.d.ts.map
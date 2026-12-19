// Shared type definitions for the Free4Talk chess app

// ============================================
// DOM Elements Map
// ============================================
export interface Elements {
  board: HTMLElement;
  moveListDiv: HTMLElement;
  moveListPanel: HTMLElement;
  status: HTMLElement;
  clockWhite: HTMLElement;
  clockBlack: HTMLElement;
  drawBtn: HTMLButtonElement;
  resignBtn: HTMLButtonElement;
  undoBtn: HTMLButtonElement;
  redoBtn: HTMLButtonElement;
  newGameBtn: HTMLButtonElement;
  rematchBtn: HTMLButtonElement;
  pgnExportBtn: HTMLButtonElement;
  timeControl: HTMLSelectElement;
  chessVariant: HTMLSelectElement;
  turn: HTMLElement;
  pgn: HTMLElement;
  fen: HTMLElement;
  playerId?: HTMLElement;
  appVersion?: HTMLElement;
  appAuthor?: HTMLElement;
}

// ============================================
// Time Control Types
// ============================================
export interface TimeControlSettings {
  base: number;
  increment: number;
  label: string;
  unlimited?: boolean;
}

export interface CurrentSettings {
  variant: string;
  timeControl: string;
  base: number;
  increment: number;
  white: number;
  black: number;
  unlimited: boolean;
}

// ============================================
// Snapshot Types (Persistence)
// ============================================
export interface SnapshotMove {
  from: string;
  to: string;
  promotion: string | null;
}

export interface Snapshot {
  version: number;
  savedAt: number;
  fen: string;
  variant: string;
  timeControl: string;
  base: number | null;
  increment: number | null;
  white: number;
  black: number;
  moveSequence: number;
  lastAcknowledgedSequence: number;
  myColor: string | null;
  isSpectator: boolean;
  gameOver: boolean;
  result: string | null;
  reason: string | null;
  moves: SnapshotMove[];
  unlimited?: boolean;
  matchId?: string;
  authorityRole?: string;
}

// ============================================
// Network Message Types
// ============================================
export interface NewGameData {
  variant?: string;
  timeControl?: string;
  base?: number;
  increment?: number;
  white?: number;
  black?: number;
  unlimited?: boolean;
  announce?: boolean;
}

// ============================================
// Chess.js Move Type (from chess.js)
// ============================================
export interface ChessMove {
  from: string;
  to: string;
  promotion?: string;
  san?: string;
  captured?: string;
  piece?: string;
  color?: 'w' | 'b';
  flags?: string;
  big?: boolean;
}

// ============================================
// GameState-like Interface (minimal for deps)
// ============================================
export interface GameStateLike {
  game: import('chess.js').ChessInstance;
  myColor: string | null;
  isSpectator: boolean;
  gameOver: boolean;
  pendingDrawOffer: boolean;
  clockTime: { white: number; black: number };
  clockIncrement: number;
  moveSequence: number;
  lastAcknowledgedSequence: number;
  chessVariant: string;
  checkCounts: { white: number; black: number };
  getFEN(): string;
  getPGN(): string;
  getHistory(options?: { verbose?: boolean }): ChessMove[];
  getTurn(): string | null;
  getTurnColor(): string | null;
  getClockTime(): { white: number; black: number };
  getClockIncrement(): number;
  setClockTime(white: number, black: number): void;
  setClockIncrement(increment: number): void;
  updateAcknowledgedSequence(seq: number): void;
  makeMove(moveData: { from: string; to: string; promotion?: string }): ChessMove | null;
  applyOpponentMove(moveData: { from: string; to: string; promotion?: string }): ChessMove | null;
  replayMoves(moves: SnapshotMove[]): void;
  initializeVariant(variant: string): void;
  loadFEN(fen: string): boolean;
  loadPgn(pgn: string): void;
  isGameOver(): boolean;
  getGameOverDetails(): { result: string; reason: string } | null;
  canMove(): boolean;
  incrementSequence(): number;
  getSequence(): number;
  getAcknowledgedSequence(): number;
  decrementClock(): number;
  checkTimeLoss(): { winner: string; reason: string } | null;
  createMatchSnapshot(
    matchState?: string,
    clocks?: { white?: number; black?: number },
    sequence?: number,
  ): Record<string, unknown>;
  applyMatchSnapshot(snapshot: unknown): boolean;
}

// ============================================
// Clock-like Interface (minimal for deps)
// ============================================
export interface ClockLike {
  clockTime: { white: number; black: number };
  clockIncrement: number;
  isRunning: boolean;
  paused: boolean;
  stopped: boolean;
  unlimited: boolean;
  setUnlimited(unlimited: boolean): void;
  setTime(white: number, black: number): void;
  setIncrement(increment: number): void;
  getTime(): { white: number; black: number };
  getIncrement(): number;
  onTick(callback: (white: number, black: number) => void): void;
  onTimeLoss(callback: (winner: string) => void): void;
  start(game: import('chess.js').ChessInstance): ClockLike;
  stop(): ClockLike;
  pause(): ClockLike;
  resume(): ClockLike;
  reset(white: number, black: number, increment?: number): ClockLike;
  tick(
    game?: import('chess.js').ChessInstance,
  ): { timedOut: boolean; winner?: string; unlimited?: boolean } | null;
  addIncrement(playerColor: string): boolean;
  notifyTick(): void;
  notifyTimeLoss(winner: string): void;
  getIsRunning(): boolean;
  isArmed(): boolean;
  isPaused(): boolean;
}

// ============================================
// BoardUI-like Interface (minimal for deps)
// ============================================
export interface BoardUILike {
  init(containerId: string, orientation: string, moveInputHandler: MoveInputHandler): unknown;
  clearHighlights(): void;
  highlightLastMove(from: string, to: string): void;
  showLegalMoves(square: string, game: import('chess.js').ChessInstance): void;
  highlightCheck(kingSquare: string): void;
  setPosition(fen: string, animate?: boolean): void;
  projectPosition(
    fen: string,
    lastMove: { from: string; to: string } | null,
    options?: { animate?: boolean },
  ): void | Promise<void>;
  getBoard(): unknown;
  enableMoveInput(): void;
  disableMoveInput(): void;
  setOrientation(color: string): void;
}

// ============================================
// NetworkManager-like Interface (minimal for deps)
// ============================================
export interface NetworkManagerLike {
  uiCallbacks: NetworkUICallbacks;
  setMyColor(color: string | null): void;
  setSpectator(isSpectator: boolean): void;
  sendMove(move: ChessMove): void;
  sendGameState(): void;
  sendClockState(white: number, black: number, paused: boolean): void;
  broadcastGameOver(result: string, reason: string): void;
  sendNewGame(data: NewGameData): void;
  requestSync(): void;
  offerDraw(): void;
  cancelDrawOffer(): void;
  acceptDraw(): void;
  resign(): void;
  handleMessage(msg: unknown): void;
  checkGameOver(): void;
}

// ============================================
// SoundManager-like Interface (minimal for deps)
// ============================================
export interface SoundManagerLike {
  play(type: string): void;
  playMoveSound(move: ChessMove): void;
  setMuted(muted: boolean): void;
  getIsMuted(): boolean;
  toggleMute(): boolean;
}

// ============================================
// MoveListManager-like Interface (minimal for deps)
// ============================================
export interface MoveListManagerLike {
  render(): void;
  show(): void;
  hide(): void;
}

// ============================================
// UndoRedo-like Interface (minimal for deps)
// ============================================
export interface UndoRedoLike {
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): boolean;
  redo(): boolean;
  reset(): void;
  onChange: (() => void) | null;
}

// ============================================
// Function Type Aliases
// ============================================
export type MoveInputHandler = (event: import('./cm-chessboard').MoveInputEvent) => boolean;

export type CreateSnapshotFn = (
  gameState: GameStateLike,
  clock: ClockLike,
  settings: CurrentSettings,
  result?: string | null,
  reason?: string | null,
) => Snapshot;

export type SaveSnapshotFn = (storage: Storage, snapshot: Snapshot) => boolean;

export type LoadSnapshotFn = (storage?: Storage) => Snapshot | null;

export type RestoreSnapshotFn = (
  gameState: GameStateLike,
  clock: ClockLike,
  snapshot: Snapshot,
) => boolean;

export type ApplyNewGameStateFn = (config: NewGameData, announce?: boolean) => void;

// ============================================
// Network UI Callbacks
// ============================================
export interface NetworkUICallbacks {
  onStateLoad: () => void;
  onMoveApplied: (move: ChessMove) => void;
  onGameOver: (message: string, result: string, reason: string) => void;
  onDrawOfferReceived: () => void;
  onDrawResponse: (accept: boolean) => void;
  onOpponentResign: (winner: string) => void;
  onClockState: (white: number, black: number, paused?: boolean) => void;
  onNewGame: (data: NewGameData) => void;
  onDrawOffer: () => void;
  onDrawCancel: () => void;
  onResign: (winner: string) => void;
}

// ============================================
// Full Deps Interface (all dependencies wired in app.ts)
// ============================================
export interface MatchControllerLike {
  localId: string;
  localRole: string;
  matchId: string | null;
  opponentId: string | null;
  state: string;
  setParticipants(participants: Array<{ id: string; role: string }>): void;
  getState(): string;
  getSnapshot(): {
    state: string;
    matchId: string | null;
    opponentId: string | null;
    settings: Record<string, unknown> | null;
  };
  offerChallenge(
    settings?: Record<string, unknown>,
  ): { matchId: string; settings: Record<string, unknown> } | null;
  acceptChallenge(matchId: string, participantId: string): boolean;
  declineChallenge(matchId: string, participantId?: string): boolean;
  cancelChallenge(matchId?: string): boolean;
  startMatch(): boolean;
  pauseMatch(): boolean;
  resumeMatch(): boolean;
  finishMatch(): boolean;
  handleEnvelope(envelope: unknown): boolean;
}

export interface Deps {
  // Core modules
  gameState: GameStateLike;
  boardUI: BoardUILike;
  clock: ClockLike;
  networkManager: NetworkManagerLike;
  soundManager: SoundManagerLike;
  elements: Elements;
  moveListManager: MoveListManagerLike;
  undoRedo: UndoRedoLike;
  matchController: MatchControllerLike;

  // Time control
  readTimeControlSettings: (elements: Elements, customMinutes?: number) => TimeControlSettings;
  formatTime: (seconds: number) => string;

  // Persistence
  createSnapshot: CreateSnapshotFn;
  saveSnapshot: SaveSnapshotFn;
  loadSnapshot: LoadSnapshotFn;
  restoreSnapshot: RestoreSnapshotFn;

  // UI functions
  cacheElements: (elements: Elements) => void;
  updateStatus: (message?: string, className?: string) => void;
  updateSetupControls: () => void;

  // Game management functions
  applyNewGameState: ApplyNewGameStateFn;
  resetGameState: (config: NewGameData, announce?: boolean) => void;
  newGame: () => void;
  offerDraw: () => void;
  cancelDrawOffer: () => void;
  acceptDraw: () => void;
  resign: () => void;
  undoMove: () => void;
  redoMove: () => void;
  exportPGN: () => void;
  currentSettings: () => CurrentSettings;
  persistGame: (result?: string, reason?: string) => void;

  // Move handler
  handleMoveInput: MoveInputHandler;

  // Restore
  restorePersistedGame: (snapshot: Snapshot) => boolean;

  // Network callbacks
  applyRemoteNewGame: (data: NewGameData) => void;

  // Custom minutes for custom time control
  customMinutes: number | null;
  lastTimeControl: string | null;
}

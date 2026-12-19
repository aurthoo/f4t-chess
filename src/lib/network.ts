/** Network messaging - Free4Talk protocol handling */

import { Free4TalkClient } from './free4talk-client.js';
import { CHESS_MSG, COLOR, resultForWinner } from './constants.js';
import { isMatchEnvelope, validateMatchEnvelope, createMatchEnvelope, MATCH_KINDS } from './match-protocol.js';
import type { NetworkManagerLike, Deps, GameStateLike, ClockLike, BoardUILike, SoundManagerLike, NetworkUICallbacks, NewGameData } from '../types/deps.js';

interface MatchContext {
  active?: boolean;
  matchId?: string;
  localId?: string;
  ownerId?: string;
  participantIds?: string[];
  assignedPlayers?: Record<string, string>;
  isOwner?: boolean;
  lastSequence?: number;
  seenSequences?: Set<number>;
  sequencePolicy?: string;
  allowSequenceReplay?: boolean;
  matchState?: string;
}

class NetworkManager implements NetworkManagerLike {
  gameState: GameStateLike;
  boardUI: BoardUILike;
  clock: ClockLike;
  soundManager: SoundManagerLike;
  uiCallbacks: NetworkUICallbacks;
  matchContext: MatchContext;

  constructor(gameState: GameStateLike, boardUI: BoardUILike, clock: ClockLike, soundManager: SoundManagerLike, uiCallbacks: NetworkUICallbacks) {
    this.gameState = gameState;
    this.boardUI = boardUI;
    this.clock = clock;
    this.soundManager = soundManager;
    this.uiCallbacks = uiCallbacks;
    this.matchContext = {};
  }

  setMatchContext(context: Partial<MatchContext> = {}): boolean {
    const hasMatchId = typeof context.matchId === 'string' && context.matchId.length > 0;
    const hasParticipants = Array.isArray(context.participantIds) &&
      context.participantIds.length > 0 &&
      context.participantIds.every(id => typeof id === 'string' && id.length > 0);
    if (context.active === false || !hasMatchId || !hasParticipants) {
      this.matchContext = {};
      return false;
    }
    this.matchContext = { ...context, active: true } as MatchContext;
    return true;
  }

  setMatchAuthority(context: Partial<MatchContext> = {}): boolean {
    this.matchContext = {
      ...this.matchContext,
      ...context,
      isOwner: context.isOwner === true,
    } as MatchContext;
    return true;
  }

  sendStateSnapshot(matchState = this.matchContext.matchState): Record<string, unknown> {
    const now = this.clock.getTime();
    const snapshot = this.gameState.createMatchSnapshot(
      matchState,
      now,
      this.gameState.getSequence()
    );
    if (this.matchContext.active &&
        typeof this.matchContext.matchId === 'string' &&
        typeof this.matchContext.localId === 'string') {
      const envelope = createMatchEnvelope(
        this.matchContext.localId,
        this.matchContext.matchId,
        this.gameState.getSequence(),
        MATCH_KINDS.STATE_SNAPSHOT,
        snapshot
      );
      Free4TalkClient.broadcast(envelope, { protocol: Free4TalkClient.PROTOCOL.TCP });
    } else {
      Free4TalkClient.broadcast(snapshot, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
    return snapshot as Record<string, unknown>;
  }

  sendAck(sequence: number): void {
    if (this.matchContext.active) {
      if (typeof this.matchContext.matchId !== 'string' ||
          typeof this.matchContext.localId !== 'string') {
        return;
      }
      Free4TalkClient.broadcast(
        createMatchEnvelope(
          this.matchContext.localId,
          this.matchContext.matchId,
          sequence,
          MATCH_KINDS.ACK,
          { seq: sequence }
        ),
        { protocol: Free4TalkClient.PROTOCOL.TCP }
      );
      return;
    }
    Free4TalkClient.broadcast(
      { type: CHESS_MSG.ACK, seq: sequence },
      { protocol: Free4TalkClient.PROTOCOL.TCP }
    );
  }

  handleMatchMove(data: unknown, senderId: string): boolean {
    if (!this.matchContext.isOwner) return false;
    const assigned = this.matchContext.assignedPlayers;
    const turn = this.gameState.getTurnColor();
    if (assigned && assigned[turn as string] !== senderId) return false;
    if (!assigned && senderId && (senderId === this.matchContext.localId || senderId === this.matchContext.ownerId)) {
      return false;
    }
    if (!data || typeof data !== 'object' || typeof (data as Record<string, unknown>).from !== 'string' || typeof (data as Record<string, unknown>).to !== 'string') return false;
    const move = this.gameState.makeMove(data as { from: string; to: string; promotion?: string });
    if (!move) return false;
    this.gameState.incrementSequence();
    this.sendStateSnapshot(this.matchContext.matchState);
    (this.boardUI as any).projectPosition(this.gameState.getFEN(), { from: move.from, to: move.to }, { animate: true });
    return true;
  }

  handleStateSnapshot(data: unknown): boolean {
    if (!data || typeof data !== 'object' || (data as Record<string, unknown>).type !== CHESS_MSG.STATE_SNAPSHOT) return false;
    const snap = data as Record<string, unknown>;
    const sequence = Number.isFinite(snap.sequence as number) ? snap.sequence as number : null;
    if (sequence !== null &&
        (sequence < this.gameState.getSequence() ||
         sequence < this.gameState.getAcknowledgedSequence())) {
      return false;
    }
    if (sequence === null) return false;
    if (!this.gameState.applyMatchSnapshot(data)) return false;
    (this.boardUI as any).projectPosition(this.gameState.getFEN(), null);
    if (this.uiCallbacks.onStateLoad) this.uiCallbacks.onStateLoad();
    if (this.matchContext.active) this.sendAck(sequence);
    return true;
  }

  /** Send move to opponent with sequence number */
  sendMove(move: { from: string; to: string; promotion?: string; san?: string }): void {
    const seq = this.gameState.incrementSequence();
    const now = this.clock.getTime();

    const payload = {
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      san: move.san,
      fen: this.gameState.getFEN(),
      turn: this.gameState.getTurn(),
      pgn: this.gameState.getPGN(),
      seq,
      white: now.white,
      black: now.black,
    };

    if (this.matchContext.active &&
        typeof this.matchContext.matchId === 'string' &&
        typeof this.matchContext.localId === 'string') {
      Free4TalkClient.broadcast(
        createMatchEnvelope(
          this.matchContext.localId,
          this.matchContext.matchId,
          seq,
          MATCH_KINDS.MATCH_MOVE,
          payload
        ),
        { protocol: Free4TalkClient.PROTOCOL.TCP }
      );
      return;
    }

    const msg = { type: CHESS_MSG.MOVE, ...payload };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
  }

  /** Send current game state to all participants */
  sendGameState(): void {
    const now = this.clock.getTime();

    const msg = {
      type: CHESS_MSG.GAME_STATE,
      fen: this.gameState.getFEN(),
      turn: this.gameState.getTurn(),
      pgn: this.gameState.getPGN(),
      seq: this.gameState.getSequence(),
      variant: this.gameState.chessVariant,
      white: now.white,
      black: now.black,
      increment: this.clock.getIncrement(),
    };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
  }

  /** Broadcast the authoritative clock to the opponent. */
  sendClockState(white: number, black: number, paused = false): void {
    Free4TalkClient.broadcast(
      {
        type: CHESS_MSG.CLOCK_STATE,
        white,
        black,
        paused,
      },
      { protocol: Free4TalkClient.PROTOCOL.TCP }
    );
  }

  /** Broadcast a game over result without handling it locally. */
  broadcastGameOver(result: string, reason: string): void {
    Free4TalkClient.broadcast(
      {
        type: CHESS_MSG.GAME_OVER,
        result,
        reason,
      },
      { protocol: Free4TalkClient.PROTOCOL.TCP }
    );
  }

  /** Broadcast a new-game setup to the opponent. */
  sendNewGame(data: {
    variant?: string;
    timeControl?: string;
    base?: number;
    increment?: number;
    white?: number;
    black?: number;
    unlimited?: boolean;
  }): void {
    Free4TalkClient.broadcast(
      {
        type: CHESS_MSG.NEW_GAME,
        variant: data.variant,
        timeControl: data.timeControl,
        base: data.base,
        increment: data.increment,
        white: data.white,
        black: data.black,
        unlimited: data.unlimited ?? false,
      },
      { protocol: Free4TalkClient.PROTOCOL.TCP }
    );
  }

  /** Request game state sync (for guests) */
  requestSync(): void {
    const msg = { type: CHESS_MSG.SYNC_REQUEST };
    if (this.matchContext.active &&
        typeof this.matchContext.matchId === 'string' &&
        typeof this.matchContext.localId === 'string') {
      const envelope = createMatchEnvelope(
        this.matchContext.localId,
        this.matchContext.matchId,
        this.gameState.getSequence(),
        MATCH_KINDS.SYNC_REQUEST,
        {}
      );
      Free4TalkClient.broadcast(envelope, { protocol: Free4TalkClient.PROTOCOL.TCP });
    } else {
      Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });
    }
  }

  /** Offer a draw */
  offerDraw(): void {
    if (this.gameState.gameOver) return;

    const msg = { type: CHESS_MSG.DRAW_OFFER };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    if (this.uiCallbacks.onDrawOffer) {
      this.uiCallbacks.onDrawOffer();
    }
  }

  /** Cancel draw offer */
  cancelDrawOffer(): void {
    // In a real implementation, you'd send a cancel message
    // For now, just reset UI via callback
    if (this.uiCallbacks.onDrawCancel) {
      this.uiCallbacks.onDrawCancel();
    }
  }

  /** Accept draw offer */
  acceptDraw(): void {
    const msg = { type: CHESS_MSG.DRAW_RESPONSE, accept: true };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    // Handle the local acceptance too; the opponent receives the same message.
    if (this.uiCallbacks.onDrawResponse) {
      this.uiCallbacks.onDrawResponse(true);
    }
  }

  /** Resign game */
  resign(): void {
    if (this.gameState.gameOver) return;

    const msg = { type: CHESS_MSG.RESIGN };
    Free4TalkClient.broadcast(msg, { protocol: Free4TalkClient.PROTOCOL.TCP });

    this.gameState.gameOver = true;
    const winner =
      this.gameState.myColor === COLOR.white ? COLOR.black : COLOR.white;
    if (this.uiCallbacks.onResign) {
      this.uiCallbacks.onResign(winner);
    }
  }

  /** Handle incoming chess message */
  handleMessage(msg: { from: string; data: unknown }): void {
    const { from } = msg;
    let data: unknown = msg.data;
    if (this.matchContext.active === true &&
        data &&
        typeof data === 'object' &&
        (data as Record<string, unknown>).type === CHESS_MSG.ACK &&
        !isMatchEnvelope(data)) {
      return;
    }
    if (isMatchEnvelope(data)) {
      const activeContext =
        this.matchContext.active === true &&
        typeof this.matchContext.matchId === 'string' &&
        this.matchContext.matchId.length > 0 &&
        Array.isArray(this.matchContext.participantIds);
      if (!activeContext) return;
      const context = {
        from,
        matchId: this.matchContext.matchId,
        participantIds: this.matchContext.participantIds,
        lastSequence: this.matchContext.lastSequence,
        seenSequences: this.matchContext.seenSequences,
        sequencePolicy: this.matchContext.sequencePolicy,
        allowSequenceReplay: this.matchContext.allowSequenceReplay,
      };
      const result = validateMatchEnvelope(data, context);
      if (!result.valid) return;
      const envelope = data as unknown as Record<string, unknown>;
      if (envelope.type === MATCH_KINDS.MATCH_MOVE ||
          envelope.type === MATCH_KINDS.MOVE) {
        if (this.matchContext.isOwner) {
          this.handleMatchMove(envelope.payload, envelope.senderId as string);
        } else if (envelope.senderId !== this.matchContext.localId &&
                   this.handleOpponentMove({
                     ...(envelope.payload as Record<string, unknown>),
                     type: CHESS_MSG.MOVE,
                     seq: envelope.seq,
                   })) {
          this.sendAck(envelope.seq as number);
        }
        return;
      }
      if (envelope.type === MATCH_KINDS.ACK) {
        if (!envelope.payload ||
            (envelope.payload as Record<string, unknown>).seq !== envelope.seq) {
          return;
        }
        data = { ...(envelope.payload as Record<string, unknown>), type: CHESS_MSG.ACK };
      } else {
        data = { ...(envelope.payload as Record<string, unknown>), type: envelope.type };
      }
    }

    switch ((data as Record<string, unknown>).type) {
      case CHESS_MSG.STATE_SNAPSHOT:
        this.handleStateSnapshot(data);
        break;
      case CHESS_MSG.GAME_STATE:
        this.handleGameState(data as Record<string, unknown>);
        break;
      case CHESS_MSG.MOVE:
        this.handleOpponentMove(data as Record<string, unknown>);
        break;
      case CHESS_MSG.GAME_OVER:
        this.handleGameOver(data as Record<string, unknown>);
        break;
      case CHESS_MSG.DRAW_OFFER:
        this.handleDrawOffer(from);
        break;
      case CHESS_MSG.DRAW_RESPONSE:
        this.handleDrawResponse((data as Record<string, unknown>).accept as boolean);
        break;
      case CHESS_MSG.RESIGN:
        this.handleOpponentResign();
        break;
      case CHESS_MSG.SYNC_REQUEST:
        if (this.matchContext.isOwner) this.sendStateSnapshot(this.matchContext.matchState);
        else this.sendGameState();
        break;
      case CHESS_MSG.SYNC_RESPONSE:
        this.handleGameState(data as Record<string, unknown>);
        break;
      case CHESS_MSG.ACK:
        this.handleAck((data as Record<string, unknown>).seq as number);
        break;
      case CHESS_MSG.CLOCK_STATE:
        this.handleClockState(data as Record<string, unknown>);
        break;
      case CHESS_MSG.NEW_GAME:
        this.handleNewGame(data as Record<string, unknown>);
        break;
      default:
        break;
    }
  }

  /** Handle full game state sync */
  handleGameState(data: Record<string, unknown>): void {
    if (
      data.seq !== undefined &&
      Number.isFinite(data.seq as number) &&
      data.seq as number <= this.gameState.getAcknowledgedSequence()
    ) {
      return;
    }
    if (typeof data.fen !== 'string' || data.fen.length === 0) return;
    const rollbackFen = this.gameState.getFEN();
    const rollbackVariant = this.gameState.chessVariant;
    if (data.variant && data.variant !== this.gameState.chessVariant) {
      this.gameState.initializeVariant(data.variant as string);
    }

    try {
      this.gameState.loadFEN(data.fen);
    } catch {
      if (rollbackVariant !== this.gameState.chessVariant) {
        this.gameState.initializeVariant(rollbackVariant);
      }
      this.gameState.loadFEN(rollbackFen);
      return;
    }
    const canonicalFen = this.gameState.getFEN();
    if (canonicalFen !== data.fen) {
      if (rollbackVariant !== this.gameState.chessVariant) {
        this.gameState.initializeVariant(rollbackVariant);
      }
      this.gameState.loadFEN(rollbackFen);
      return;
    }
    const history = this.gameState.getHistory({ verbose: true });
    const lastMove = history.length > 0 ? history[history.length - 1] : null;
    (this.boardUI as any).projectPosition(canonicalFen, lastMove
      ? { from: lastMove.from, to: lastMove.to }
      : null);

    // Update sequence tracking
    if (data.seq !== undefined) {
      this.gameState.updateAcknowledgedSequence(data.seq as number);
    }

    // Sync the authoritative clock when present.
    if (Number.isFinite(data.white as number) && Number.isFinite(data.black as number)) {
      this.clock.setTime(data.white as number, data.black as number);
      this.gameState.setClockTime(data.white as number, data.black as number);
    }
    if (Number.isFinite(data.increment as number)) {
      this.clock.setIncrement(data.increment as number);
      this.gameState.setClockIncrement(data.increment as number);
    }

    // Spectators follow the synced position but never run a local clock.
    if (this.gameState.isSpectator) {
      this.boardUI.disableMoveInput();
      this.clock.pause();
    } else if (!this.clock.isArmed() && !this.gameState.gameOver) {
      this.clock.start(this.gameState.game as any);
    }

    if (this.uiCallbacks.onStateLoad) {
      this.uiCallbacks.onStateLoad();
    }
  }

  /** Apply a new-game setup received from the opponent. */
  handleNewGame(data: Record<string, unknown>): void {
    if (this.uiCallbacks.onNewGame) {
      this.uiCallbacks.onNewGame(data as NewGameData);
    }
    // Set the clock's unlimited flag from the new game data,
    // so time-loss checks are skipped for unlimited games.
    if (data.unlimited !== undefined) {
      this.clock.setUnlimited(data.unlimited as boolean);
    }
  }

  /** Apply the authoritative clock state received from the opponent. */
  handleClockState(data: Record<string, unknown>): void {
    const white = Number(data.white);
    const black = Number(data.black);

    if (Number.isFinite(white) && Number.isFinite(black)) {
      this.clock.setTime(white, black);
      this.gameState.setClockTime(white, black);
    }

    if (this.gameState.isSpectator) {
      // A spectator follows the authoritative clock but never runs it locally.
      this.clock.pause();
    } else if ((data as Record<string, unknown>).paused) {
      this.clock.pause();
    } else if (!this.gameState.gameOver && this.clock.isArmed()) {
      this.clock.resume();
    }

    if (this.uiCallbacks.onClockState) {
      this.uiCallbacks.onClockState(white, black, !!(data as Record<string, unknown>).paused);
    }
  }

  /** Apply opponent's move */
  handleOpponentMove(data: Record<string, unknown>): boolean {
    if (
      data.seq !== undefined &&
      Number.isFinite(data.seq as number) &&
      data.seq as number <= this.gameState.getAcknowledgedSequence()
    ) {
      return false;
    }
    if (
      this.matchContext.active &&
      data.seq !== undefined &&
      Number.isFinite(data.seq as number) &&
      data.seq as number > this.gameState.getAcknowledgedSequence() + 1
    ) {
      this.requestSync();
      return false;
    }
    if (
      typeof data.fen !== 'string' ||
      data.fen.length === 0 ||
      typeof data.from !== 'string' ||
      typeof data.to !== 'string'
    ) {
      return false;
    }

    const previousFen = this.gameState.getFEN();
    if (data.fen === previousFen) return false;

    const move = this.gameState.applyOpponentMove(data as { from: string; to: string; promotion?: string });
    if (!move) {
      this.gameState.loadFEN(previousFen);
      return false;
    }

    const canonicalFen = this.gameState.getFEN();
    if (canonicalFen !== data.fen) {
      this.gameState.loadFEN(previousFen);
      return false;
    }

    (this.boardUI as any).projectPosition(canonicalFen, { from: move.from, to: move.to }, { animate: true });

    // Play sound
    this.soundManager.playMoveSound(move);

    // Update sequence tracking
    if (data.seq !== undefined) {
      this.gameState.updateAcknowledgedSequence(data.seq as number);
    }

    // Keep the local clock aligned with the authoritative clock.
    if (this.gameState.isSpectator) {
      if (Number.isFinite(data.white as number) && Number.isFinite(data.black as number)) {
        this.clock.setTime(data.white as number, data.black as number);
        this.gameState.setClockTime(data.white as number, data.black as number);
      }
    } else if (this.gameState.myColor === COLOR.white) {
      // Local White is the owner; the mover is Black. Add increment and
      // broadcast the new authoritative clock immediately.
      this.clock.addIncrement(COLOR.black);
      const now = this.clock.getTime();
      this.sendClockState(now.white, now.black, false);
    } else if (Number.isFinite(data.white as number) && Number.isFinite(data.black as number)) {
      // Local Black is the guest; the sender is the owner and its payload
      // already includes the incremented clock.
      this.clock.setTime(data.white as number, data.black as number);
      this.gameState.setClockTime(data.white as number, data.black as number);
    } else {
      this.clock.addIncrement(COLOR.white);
    }

    if (this.uiCallbacks.onMoveApplied) {
      this.uiCallbacks.onMoveApplied(move);
    }

    // Check for game over
    this.checkGameOver();
    return true;
  }

  /** Handle game over message */
  handleGameOver(data: Record<string, unknown>): void {
    this.gameState.gameOver = true;
    this.clock.stop();
    this.boardUI.disableMoveInput();

    let message = '';
    if (data.result === '1-0') {
      message = `White wins by ${data.reason}!`;
    } else if (data.result === '0-1') {
      message = `Black wins by ${data.reason}!`;
    } else {
      message = `Draw by ${data.reason}!`;
    }

    if (this.uiCallbacks.onGameOver) {
      this.uiCallbacks.onGameOver(message, data.result as string, data.reason as string);
    }
  }

  /** Handle draw offer from opponent */
  handleDrawOffer(from: string): void {
    this.gameState.pendingDrawOffer = true;
    if (this.uiCallbacks.onDrawOfferReceived) {
      this.uiCallbacks.onDrawOfferReceived();
    }
  }

  /** Handle draw response */
  handleDrawResponse(accept: boolean): void {
    this.gameState.pendingDrawOffer = false;
    if (this.uiCallbacks.onDrawResponse) {
      this.uiCallbacks.onDrawResponse(accept);
    }
  }

  /** Handle opponent resignation */
  handleOpponentResign(): void {
    this.gameState.gameOver = true;
    this.clock.stop();
    this.boardUI.disableMoveInput();

    const winner = this.gameState.myColor;
    if (this.uiCallbacks.onOpponentResign) {
      this.uiCallbacks.onOpponentResign(winner as string);
    }
  }

  /** Handle ACK from opponent */
  handleAck(seq: number): void {
    this.gameState.updateAcknowledgedSequence(seq);
  }

  /** Check for game over conditions */
  checkGameOver(): void {
    if (this.gameState.isGameOver()) {
      this.gameState.gameOver = true;
      const details = this.gameState.getGameOverDetails();

      const msg = {
        type: CHESS_MSG.GAME_OVER,
        result: details?.result,
        reason: details?.reason,
      };

      Free4TalkClient.broadcast(msg, {
        protocol: Free4TalkClient.PROTOCOL.TCP,
      });
      this.handleGameOver(msg as Record<string, unknown>);
    }

    // Check time loss (skipped when playing with unlimited time)
    if (!this.clock.unlimited) {
      const timeLoss = this.gameState.checkTimeLoss();
      if (timeLoss) {
        this.clock.stop();
        this.gameState.gameOver = true;
        this.boardUI.disableMoveInput();

        const msg = {
          type: CHESS_MSG.GAME_OVER,
          result: resultForWinner(timeLoss.winner),
          reason: 'time loss',
        };

        Free4TalkClient.broadcast(msg, {
          protocol: Free4TalkClient.PROTOCOL.TCP,
        });
        this.handleGameOver(msg as Record<string, unknown>);
      }
    }
  }

  /** Set my color */
  setMyColor(color: string | null): void {
    this.gameState.myColor = color;
  }

  /** Set spectator mode */
  setSpectator(isSpectator: boolean): void {
    this.gameState.isSpectator = isSpectator;
    if (isSpectator) {
      this.boardUI.disableMoveInput();
      this.clock.pause();
    } else {
      this.boardUI.enableMoveInput();
      if (!this.gameState.gameOver) this.clock.resume();
    }
  }
}

export { NetworkManager };
/** Network messaging - Free4Talk protocol handling */
import type { NetworkManagerLike, GameStateLike, ClockLike, BoardUILike, SoundManagerLike, NetworkUICallbacks } from '../types/deps.js';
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
declare class NetworkManager implements NetworkManagerLike {
    gameState: GameStateLike;
    boardUI: BoardUILike;
    clock: ClockLike;
    soundManager: SoundManagerLike;
    uiCallbacks: NetworkUICallbacks;
    matchContext: MatchContext;
    constructor(gameState: GameStateLike, boardUI: BoardUILike, clock: ClockLike, soundManager: SoundManagerLike, uiCallbacks: NetworkUICallbacks);
    setMatchContext(context?: Partial<MatchContext>): boolean;
    setMatchAuthority(context?: Partial<MatchContext>): boolean;
    sendStateSnapshot(matchState?: string | undefined): Record<string, unknown>;
    sendAck(sequence: number): void;
    handleMatchMove(data: unknown, senderId: string): boolean;
    handleStateSnapshot(data: unknown): boolean;
    /** Send move to opponent with sequence number */
    sendMove(move: {
        from: string;
        to: string;
        promotion?: string;
        san?: string;
    }): void;
    /** Send current game state to all participants */
    sendGameState(): void;
    /** Broadcast the authoritative clock to the opponent. */
    sendClockState(white: number, black: number, paused?: boolean): void;
    /** Broadcast a game over result without handling it locally. */
    broadcastGameOver(result: string, reason: string): void;
    /** Broadcast a new-game setup to the opponent. */
    sendNewGame(data: {
        variant?: string;
        timeControl?: string;
        base?: number;
        increment?: number;
        white?: number;
        black?: number;
        unlimited?: boolean;
    }): void;
    /** Request game state sync (for guests) */
    requestSync(): void;
    /** Offer a draw */
    offerDraw(): void;
    /** Cancel draw offer */
    cancelDrawOffer(): void;
    /** Accept draw offer */
    acceptDraw(): void;
    /** Resign game */
    resign(): void;
    /** Handle incoming chess message */
    handleMessage(msg: {
        from: string;
        data: unknown;
    }): void;
    /** Handle full game state sync */
    handleGameState(data: Record<string, unknown>): void;
    /** Apply a new-game setup received from the opponent. */
    handleNewGame(data: Record<string, unknown>): void;
    /** Apply the authoritative clock state received from the opponent. */
    handleClockState(data: Record<string, unknown>): void;
    /** Apply opponent's move */
    handleOpponentMove(data: Record<string, unknown>): boolean;
    /** Handle game over message */
    handleGameOver(data: Record<string, unknown>): void;
    /** Handle draw offer from opponent */
    handleDrawOffer(from: string): void;
    /** Handle draw response */
    handleDrawResponse(accept: boolean): void;
    /** Handle opponent resignation */
    handleOpponentResign(): void;
    /** Handle ACK from opponent */
    handleAck(seq: number): void;
    /** Check for game over conditions */
    checkGameOver(): void;
    /** Set my color */
    setMyColor(color: string | null): void;
    /** Set spectator mode */
    setSpectator(isSpectator: boolean): void;
}
export { NetworkManager };
//# sourceMappingURL=network.d.ts.map
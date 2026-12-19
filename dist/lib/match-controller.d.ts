/** Match controller - manages match lifecycle (challenge, accept, start, pause, resume, finish).
 *
 * Ported from lib/match-controller.js. Uses match envelopes for reliable
 * ordered delivery between matched participants.
 */
export declare const MATCH_STATES: Readonly<{
    LOBBY: "LOBBY";
    CHALLENGE_SENT: "CHALLENGE_SENT";
    CHALLENGE_RECEIVED: "CHALLENGE_RECEIVED";
    START_PENDING: "START_PENDING";
    STARTED: "STARTED";
    PAUSED: "PAUSED";
    FINISHED: "FINISHED";
}>;
type MatchState = (typeof MATCH_STATES)[keyof typeof MATCH_STATES];
interface Participant {
    id: string;
    role: string;
}
export declare class MatchController {
    localId: string;
    localRole: string;
    matchId: string | null;
    opponentId: string | null;
    state: MatchState;
    settings: Record<string, unknown> | null;
    accepted: boolean;
    sequence: number;
    participants: Participant[];
    send: (envelope: Record<string, unknown>) => void;
    constructor(options?: {
        localId?: string;
        localRole?: string;
        participants?: Participant[];
        send?: (envelope: Record<string, unknown>) => void;
    });
    setParticipants(participants: Participant[]): void;
    eligibleOpponentIds(): string[];
    getState(): MatchState;
    getSnapshot(): {
        state: MatchState;
        matchId: string | null;
        opponentId: string | null;
        settings: Record<string, unknown> | null;
    };
    isEligibleParticipant(participantId: string): boolean;
    _emit(type: string, payload?: Record<string, unknown>): Record<string, unknown>;
    offerChallenge(settings?: Record<string, unknown>): {
        matchId: string;
        settings: Record<string, unknown>;
    } | null;
    acceptChallenge(matchId: string, participantId: string): boolean;
    declineChallenge(matchId: string, participantId?: string): boolean;
    cancelChallenge(matchId?: string): boolean;
    startMatch(): boolean;
    pauseMatch(): boolean;
    resumeMatch(): boolean;
    finishMatch(): boolean;
    handleEnvelope(envelope: unknown): boolean;
}
export {};
//# sourceMappingURL=match-controller.d.ts.map
/** Match protocol envelope handling for match-based messaging.
 *
 * Wraps chess messages in match envelopes for reliable, ordered delivery
 * between matched participants. Falls back to plain chess messages when
 * no match context is active.
 */
import { MATCH_KINDS } from './constants.js';
import type { MatchKind } from './constants.js';
export { MATCH_KINDS };
export type { MatchKind };
export interface MatchEnvelope {
    matchId: string;
    matchVersion: number;
    protocolVersion: number;
    senderId: string;
    seq: number;
    type: MatchKind;
    payload: Record<string, unknown>;
}
export interface MatchValidationContext {
    matchId?: string;
    currentMatchId?: string;
    from?: string;
    senderId?: string;
    participantIds?: Array<string | {
        id: string;
    }>;
    participants?: Array<string | {
        id: string;
    }>;
    allowSequenceReplay?: boolean;
    sequencePolicy?: {
        allowReplay?: boolean;
    } | string;
    seenSequences?: Array<number> | Set<number>;
    appliedSequences?: Array<number> | Set<number>;
    lastSequence?: number;
    lastSeq?: number;
}
/** Create a match envelope for broadcasting. */
export declare function createMatchEnvelope(senderId: string, matchId: string, seq: number, type: MatchKind, payload: Record<string, unknown>): MatchEnvelope;
/** Increment the match sequence number. */
export declare function nextMatchSequence(current: number): number;
/** Check if a value looks like a match envelope (used for routing). */
export declare function isMatchEnvelope(value: unknown): boolean;
/** Validate a match envelope against context. */
export declare function validateMatchEnvelope(envelope: unknown, context?: MatchValidationContext): {
    valid: boolean;
    reason: string | null;
};
//# sourceMappingURL=match-protocol.d.ts.map
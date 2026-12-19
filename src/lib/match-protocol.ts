/** Match protocol envelope handling for match-based messaging.
 *
 * Wraps chess messages in match envelopes for reliable, ordered delivery
 * between matched participants. Falls back to plain chess messages when
 * no match context is active.
 */

import { MATCH_KINDS, MATCH_PROTOCOL_VERSION } from './constants.js';
import type { MatchKind } from './constants.js';

export { MATCH_KINDS };
export type { MatchKind };

const ALLOWED_ENVELOPE_FIELDS = new Set([
  'matchId',
  'matchVersion',
  'protocolVersion',
  'senderId',
  'seq',
  'type',
  'payload',
]);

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
  participantIds?: Array<string | { id: string }>;
  participants?: Array<string | { id: string }>;
  allowSequenceReplay?: boolean;
  sequencePolicy?: { allowReplay?: boolean } | string;
  seenSequences?: Array<number> | Set<number>;
  appliedSequences?: Array<number> | Set<number>;
  lastSequence?: number;
  lastSeq?: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Create a match envelope for broadcasting. */
export function createMatchEnvelope(
  senderId: string,
  matchId: string,
  seq: number,
  type: MatchKind,
  payload: Record<string, unknown>
): MatchEnvelope {
  return {
    matchId,
    matchVersion: MATCH_PROTOCOL_VERSION,
    protocolVersion: MATCH_PROTOCOL_VERSION,
    senderId,
    seq,
    type,
    payload,
  };
}

/** Increment the match sequence number. */
export function nextMatchSequence(current: number): number {
  return Number.isInteger(current) && current >= 0 ? current + 1 : 1;
}

/** Check if a value looks like a match envelope (used for routing). */
export function isMatchEnvelope(value: unknown): boolean {
  return (
    isPlainObject(value) &&
    ('matchId' in value ||
      'matchVersion' in value ||
      'protocolVersion' in value ||
      'senderId' in value)
  );
}

/** Validate a match envelope against context. */
export function validateMatchEnvelope(
  envelope: unknown,
  context: MatchValidationContext = {}
): { valid: boolean; reason: string | null } {
  if (!isPlainObject(envelope)) return { valid: false, reason: 'malformed envelope' };
  if (Object.keys(envelope).some((key) => !ALLOWED_ENVELOPE_FIELDS.has(key))) {
    return { valid: false, reason: 'malformed envelope' };
  }

  const env = envelope as unknown as MatchEnvelope;

  if (!Object.values(MATCH_KINDS).includes(env.type)) {
    return { valid: false, reason: 'unknown message kind' };
  }
  if (!isPlainObject(env.payload)) return { valid: false, reason: 'malformed payload' };
  if (!Number.isInteger(env.seq) || env.seq < 0) {
    return { valid: false, reason: 'malformed sequence' };
  }

  const expectedMatchId = context.matchId ?? context.currentMatchId;
  if (expectedMatchId !== undefined && env.matchId !== expectedMatchId) {
    return { valid: false, reason: 'match mismatch' };
  }
  if (typeof env.matchId !== 'string' || env.matchId.length === 0) {
    return { valid: false, reason: 'malformed envelope' };
  }

  if (
    env.matchVersion !== MATCH_PROTOCOL_VERSION ||
    env.protocolVersion !== MATCH_PROTOCOL_VERSION
  ) {
    return { valid: false, reason: 'protocol version mismatch' };
  }

  if (typeof env.senderId !== 'string' || env.senderId.length === 0) {
    return { valid: false, reason: 'malformed sender' };
  }

  const from = context.from ?? context.senderId;
  if (typeof from === 'string' && env.senderId !== from) {
    return { valid: false, reason: 'sender mismatch' };
  }

  const participants = context.participantIds ?? context.participants;
  if (participants !== undefined) {
    const ids = Array.isArray(participants)
      ? participants.map((participant) =>
          isPlainObject(participant) ? participant.id : participant
        )
      : [];
    if (!ids.includes(env.senderId)) return { valid: false, reason: 'unknown sender' };
  }

  const policy = context.sequencePolicy;
  const replayAllowed =
    context.allowSequenceReplay === true ||
    context.sequencePolicy === 'allow-replay' ||
    (isPlainObject(policy) && policy.allowReplay === true);
  const seenRaw = context.seenSequences ?? context.appliedSequences ?? [];
  const seen = Array.isArray(seenRaw) ? seenRaw : Array.from(seenRaw as Set<number>);
  if (!replayAllowed && Array.isArray(seen) && seen.includes(env.seq)) {
    return { valid: false, reason: 'duplicate sequence' };
  }
  const rawLast = context.lastSequence ?? context.lastSeq;
  const last = typeof rawLast === 'number' && Number.isInteger(rawLast) ? rawLast : null;
  if (!replayAllowed && last !== null && env.seq < last) {
    return { valid: false, reason: 'stale sequence' };
  }
  if (!replayAllowed && last !== null && env.seq === last &&
      Array.isArray(seen) && seen.includes(last)) {
    return { valid: false, reason: 'duplicate sequence' };
  }
  if (!replayAllowed && last !== null && env.seq === last) {
    return { valid: false, reason: 'stale sequence' };
  }

  return { valid: true, reason: null };
}
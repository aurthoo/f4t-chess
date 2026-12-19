import { MATCH_KINDS, MATCH_PROTOCOL_VERSION } from './constants.js';

const ALLOWED_ENVELOPE_FIELDS = new Set([
  'matchId',
  'matchVersion',
  'protocolVersion',
  'senderId',
  'seq',
  'type',
  'payload',
]);

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function createMatchEnvelope(senderId, matchId, seq, type, payload) {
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

export function nextMatchSequence(current) {
  return Number.isInteger(current) && current >= 0 ? current + 1 : 1;
}

export function isMatchEnvelope(value) {
  return isPlainObject(value) &&
    ('matchId' in value || 'matchVersion' in value || 'protocolVersion' in value ||
      'senderId' in value);
}

export function validateMatchEnvelope(envelope, context = {}) {
  if (!isPlainObject(envelope)) return { valid: false, reason: 'malformed envelope' };
  if (Object.keys(envelope).some(key => !ALLOWED_ENVELOPE_FIELDS.has(key))) {
    return { valid: false, reason: 'malformed envelope' };
  }

  if (!Object.values(MATCH_KINDS).includes(envelope.type)) {
    return { valid: false, reason: 'unknown message kind' };
  }
  if (!isPlainObject(envelope.payload)) return { valid: false, reason: 'malformed payload' };
  if (!Number.isInteger(envelope.seq) || envelope.seq < 0) {
    return { valid: false, reason: 'malformed sequence' };
  }

  const expectedMatchId = context.matchId ?? context.currentMatchId;
  if (expectedMatchId !== undefined && envelope.matchId !== expectedMatchId) {
    return { valid: false, reason: 'match mismatch' };
  }
  if (typeof envelope.matchId !== 'string' || envelope.matchId.length === 0) {
    return { valid: false, reason: 'malformed envelope' };
  }

  if (envelope.matchVersion !== MATCH_PROTOCOL_VERSION ||
      envelope.protocolVersion !== MATCH_PROTOCOL_VERSION) {
    return { valid: false, reason: 'protocol version mismatch' };
  }

  if (typeof envelope.senderId !== 'string' || envelope.senderId.length === 0) {
    return { valid: false, reason: 'malformed sender' };
  }

  const from = context.from ?? context.senderId;
  if (typeof from === 'string' && envelope.senderId !== from) {
    return { valid: false, reason: 'sender mismatch' };
  }

  const participants = context.participantIds ?? context.participants;
  if (participants !== undefined) {
    const ids = Array.isArray(participants)
      ? participants.map(participant => isPlainObject(participant) ? participant.id : participant)
      : [];
    if (!ids.includes(envelope.senderId)) return { valid: false, reason: 'unknown sender' };
  }

  const replayAllowed = context.allowSequenceReplay === true ||
    context.sequencePolicy === 'allow-replay' ||
    (context.sequencePolicy && context.sequencePolicy.allowReplay === true);
  const seen = context.seenSequences ?? context.appliedSequences ?? [];
  if (!replayAllowed && Array.isArray(seen) && seen.includes(envelope.seq)) {
    return { valid: false, reason: 'duplicate sequence' };
  }
  const last = context.lastSequence ?? context.lastSeq;
  if (!replayAllowed && Number.isInteger(last) && envelope.seq < last) {
    return { valid: false, reason: 'stale sequence' };
  }
  if (!replayAllowed && Number.isInteger(last) && envelope.seq === last &&
      context.seenSequences?.includes(last)) {
    return { valid: false, reason: 'duplicate sequence' };
  }
  if (!replayAllowed && Number.isInteger(last) && envelope.seq === last) {
    return { valid: false, reason: 'stale sequence' };
  }

  return { valid: true, reason: null };
}

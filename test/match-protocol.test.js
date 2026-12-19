import test from 'node:test';
import assert from 'node:assert/strict';

const { createMatchEnvelope, validateMatchEnvelope, nextMatchSequence } = await import('../lib/match-protocol.js');

const envelopeContext = (overrides = {}) => ({
  matchId: 'match-1',
  from: 'alice',
  participantIds: ['alice', 'bob'],
  lastSequence: 0,
  seenSequences: [],
  ...overrides,
});

test('creates and validates a valid match envelope', () => {
  const envelope = createMatchEnvelope('alice', 'match-1', 1, 'MOVE', { from: 'e2', to: 'e4' });
  assert.deepEqual(validateMatchEnvelope(envelope, envelopeContext()), { valid: true, reason: null });
});

test('rejects wrong sender', () => {
  const envelope = createMatchEnvelope('mallory', 'match-1', 1, 'MOVE', { from: 'e2', to: 'e4' });
  assert.equal(validateMatchEnvelope(envelope, envelopeContext()).valid, false);
  assert.equal(validateMatchEnvelope(envelope, envelopeContext()).reason, 'sender mismatch');
});

test('rejects wrong match', () => {
  const envelope = createMatchEnvelope('alice', 'other-match', 1, 'MOVE', { from: 'e2', to: 'e4' });
  assert.equal(validateMatchEnvelope(envelope, envelopeContext()).reason, 'match mismatch');
});

test('rejects stale sequence', () => {
  const envelope = createMatchEnvelope('alice', 'match-1', 2, 'MOVE', { from: 'e2', to: 'e4' });
  assert.equal(validateMatchEnvelope(envelope, envelopeContext({ lastSequence: 3 })).reason, 'stale sequence');
});

test('rejects duplicate sequence', () => {
  const envelope = createMatchEnvelope('alice', 'match-1', 3, 'MOVE', { from: 'e2', to: 'e4' });
  assert.equal(validateMatchEnvelope(envelope, envelopeContext({ lastSequence: 3, seenSequences: [3] })).reason, 'duplicate sequence');
});

test('rejects malformed payload', () => {
  const envelope = createMatchEnvelope('alice', 'match-1', 1, 'MOVE', null);
  assert.equal(validateMatchEnvelope(envelope, envelopeContext()).reason, 'malformed payload');
});

test('nextMatchSequence increments numeric sequences', () => {
  assert.equal(nextMatchSequence(0), 1);
  assert.equal(nextMatchSequence(41), 42);
});

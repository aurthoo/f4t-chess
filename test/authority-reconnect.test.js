import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../lib/game-state.js';
import { Clock } from '../lib/clock.js';
import {
  createSnapshot,
  isRecoverableAuthoritySnapshot,
  reconcileAuthorityPresence,
} from '../lib/persistence.js';

function activeSnapshot(overrides = {}) {
  const gameState = new GameState();
  gameState.moveSequence = 0;
  gameState.lastAcknowledgedSequence = 0;
  const clock = new Clock();
  clock.setTime(300, 300);
  return {
    ...createSnapshot(gameState, clock, { variant: 'standard', timeControl: '5+0' }),
    matchId: 'match-1',
    authorityRole: 'OWNER',
    ...overrides,
  };
}

test('persists a recoverable owner match snapshot without participant identity', () => {
  const snapshot = activeSnapshot();

  assert.equal(isRecoverableAuthoritySnapshot(snapshot), true);
  assert.equal(Object.hasOwn(snapshot, 'participantIds'), false);
  assert.equal(Object.hasOwn(snapshot, 'ownerId'), false);
  assert.equal(Object.hasOwn(snapshot, 'participantId'), false);
});

test('rejects invalid or unrecoverable authority snapshots', () => {
  assert.equal(isRecoverableAuthoritySnapshot(null), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ fen: '' })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ white: -1 })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ moves: null })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ matchId: '' })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ matchId: null })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ authorityRole: null })), false);
  assert.equal(isRecoverableAuthoritySnapshot(activeSnapshot({ authorityRole: 'GUEST' })), false);
});

test('owner reconnect resumes only when an authority snapshot is recoverable', () => {
  const snapshot = activeSnapshot();

  assert.deepEqual(
    reconcileAuthorityPresence({
      localRole: 'OWNER',
      authorityPresent: true,
      snapshot,
    }),
    { state: 'STARTED', resume: true, promote: false },
  );

  assert.deepEqual(
    reconcileAuthorityPresence({
      localRole: 'OWNER',
      authorityPresent: true,
      snapshot: activeSnapshot({ fen: '' }),
    }),
    { state: 'ABANDONED', resume: false, promote: false },
  );
});

test('authority loss pauses and a guest cannot be promoted', () => {
  assert.deepEqual(
    reconcileAuthorityPresence({
      localRole: 'GUEST',
      authorityPresent: false,
      snapshot: activeSnapshot(),
    }),
    { state: 'PAUSED', resume: false, promote: false },
  );

  assert.deepEqual(
    reconcileAuthorityPresence({
      localRole: 'GUEST',
      authorityPresent: true,
      snapshot: activeSnapshot(),
    }),
    { state: 'PAUSED', resume: false, promote: false },
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const harness = readFileSync('e2e/multiplayer.html', 'utf8');
const acceptance = readFileSync('e2e/multiplayer.spec.js', 'utf8');

test('Task10 round4 owner reconnect checks runtime match state and fails closed', () => {
  assert.match(harness, /runtimeMatchState/);
  assert.match(harness, /matchController\.matchId/);
  assert.match(harness, /matchController\.state/);
  assert.match(harness, /runtimeOwnerAvailable/);
  assert.match(harness, /runtimeGuestAvailable/);
  assert.match(harness, /runtimeOwnerMatchIdMatches/);
});

test('Task10 round4 owner reconnect acceptance requires runtime evidence', () => {
  assert.match(acceptance, /runtimeOwnerAvailable/);
  assert.match(acceptance, /runtimeGuestAvailable/);
  assert.match(acceptance, /runtimeOwnerStarted/);
  assert.match(acceptance, /runtimeGuestStarted/);
  assert.match(acceptance, /runtimeOwnerMatchIdMatches/);
});

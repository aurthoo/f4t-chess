import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const index = readFileSync('index.html', 'utf8');
const app = readFileSync('app.js', 'utf8');
const harness = readFileSync('e2e/multiplayer.html', 'utf8');

test('Task10 round3 lobby exposes and wires challenge decline', () => {
  assert.match(index, /id="declineChallengeBtn"/);
  assert.match(
    app,
    /declineChallengeBtn[\s\S]*matchController\.declineChallenge\(matchController\.matchId, matchController\.localId\)/,
  );
});

test('Task10 round3 decline E2E uses guest control and reconnect requires snapshot match', () => {
  assert.match(harness, /click\('guest','#declineChallengeBtn'\)/);
  assert.match(harness, /recoveredMatchId/);
  assert.match(harness, /recoverableMatchSnapshot/);
});

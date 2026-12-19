import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = {
  location: { href: 'https://example.com/' },
  addEventListener: () => {},
  parent: { postMessage: () => {} },
};

const { NetworkManager } = await import('../lib/network.js');
const { createMatchEnvelope } = await import('../lib/match-protocol.js');

function createNetwork(t) {
  let moveHandled = 0;
  const gameState = {
    getAcknowledgedSequence: () => 0,
    updateAcknowledgedSequence: () => {},
    applyOpponentMove: () => {
      moveHandled += 1;
      return null;
    },
  };
  const network = new NetworkManager(
    gameState,
    {},
    {},
    {},
    {},
  );
  return {
    network,
    count: () => moveHandled,
    increment: () => { moveHandled += 1; },
  };
}

test('handleMessage rejects match envelopes without active trusted context', (t) => {
  const { network, count, increment } = createNetwork(t);
  const envelope = createMatchEnvelope('alice', 'match-1', 1, 'MOVE', { from: 'e2', to: 'e4' });

  network.handleOpponentMove = increment;
  network.handleMessage({ from: 'alice', data: envelope });
  assert.equal(count(), 0);
});

test('handleMessage rejects an envelope for a different trusted match', (t) => {
  const { network, count, increment } = createNetwork(t);
  network.setMatchContext({
    matchId: 'match-1',
    participantIds: ['alice', 'bob'],
  });
  const envelope = createMatchEnvelope('alice', 'match-2', 1, 'MOVE', { from: 'e2', to: 'e4' });

  network.handleOpponentMove = increment;
  network.handleMessage({ from: 'alice', data: envelope });
  assert.equal(count(), 0);
});

test('setMatchContext replaces context and clear requires trusted context', (t) => {
  const { network } = createNetwork(t);
  network.setMatchContext({ matchId: 'match-1', participantIds: ['alice', 'bob'] });
  assert.equal(network.matchContext.matchId, 'match-1');

  network.setMatchContext({});
  assert.deepEqual(network.matchContext, {});
});

test('active match rejects un-enveloped ACK messages', (t) => {
  const { network } = createNetwork(t);
  let acknowledged = null;
  network.gameState.updateAcknowledgedSequence = sequence => {
    acknowledged = sequence;
  };
  network.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['alice', 'bob'],
  });

  network.handleMessage({ from: 'alice', data: { type: 'ACK', seq: 1 } });
  assert.equal(acknowledged, null);
});

test('active match handles match-bound ACK envelopes', (t) => {
  const { network } = createNetwork(t);
  let acknowledged = null;
  network.gameState.updateAcknowledgedSequence = sequence => {
    acknowledged = sequence;
  };
  network.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['alice', 'bob'],
  });
  const envelope = createMatchEnvelope('alice', 'match-1', 1, 'ACK', { seq: 1 });

  network.handleMessage({ from: 'alice', data: envelope });
  assert.equal(acknowledged, 1);
});

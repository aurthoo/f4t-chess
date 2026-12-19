import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = {
  location: { href: 'https://example.com/' },
  addEventListener: () => {},
  parent: { postMessage: () => {} },
};

const { NetworkManager } = await import('../lib/network.js');
const { GameState } = await import('../lib/game-state.js');
const { Free4TalkClient } = await import('../assets/free4talk-client.js');

const boardUI = {
  projectPosition() {},
  disableMoveInput() {},
  enableMoveInput() {},
};
const clock = {
  getTime: () => ({ white: 300, black: 300 }),
  getIncrement: () => 2,
  setTime() {},
  setIncrement() {},
  isArmed: () => false,
  start() {},
  pause() {},
  resume() {},
};

test('owner accepts an opponent legal move and publishes a full snapshot', () => {
  const gameState = new GameState();
  const sent = [];
  Free4TalkClient.broadcast = message => sent.push(message);
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});
  network.setMatchAuthority({
    isOwner: true,
    localId: 'owner',
    assignedPlayers: { white: 'owner', black: 'guest' },
  });

  gameState.makeMove({ from: 'e2', to: 'e4' });
  assert.equal(network.handleMatchMove({ from: 'e7', to: 'e5', seq: 1 }, 'guest'), true);
  assert.equal(gameState.getFEN().includes(' w '), true);
  const snapshot = sent.find(message => message.type === 'STATE_SNAPSHOT');
  assert.ok(snapshot);
  assert.equal(snapshot.fen, gameState.getFEN());
  assert.deepEqual(snapshot.history.map(move => move.san), ['e4', 'e5']);
  assert.equal(snapshot.turn, 'w');
  assert.equal(snapshot.variant, gameState.chessVariant);
  assert.equal(snapshot.sequence, gameState.getSequence());
});

test('owner snapshot answers guest sync request', () => {
  const gameState = new GameState();
  gameState.makeMove({ from: 'e2', to: 'e4' });
  const sent = [];
  Free4TalkClient.broadcast = message => sent.push(message);
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});
  network.setMatchAuthority({ isOwner: true, matchState: 'STARTED' });

  network.handleMessage({ from: 'guest', data: { type: 'SYNC_REQUEST' } });
  const snapshot = sent.find(message => message.type === 'STATE_SNAPSHOT');
  assert.ok(snapshot);
  assert.equal(snapshot.matchState, 'STARTED');
  assert.equal(snapshot.fen, gameState.getFEN());
  assert.deepEqual(snapshot.history.map(move => move.san), ['e4']);
});

test('late join snapshot projection restores position, turn, and history', () => {
  const ownerState = new GameState();
  ownerState.makeMove({ from: 'e2', to: 'e4' });
  ownerState.makeMove({ from: 'e7', to: 'e5' });
  const snapshot = ownerState.createMatchSnapshot('STARTED', {
    white: 280,
    black: 275,
  }, 2);

  const guestState = new GameState();
  const guestNetwork = new NetworkManager(guestState, boardUI, clock, { playMoveSound() {} }, {});
  guestNetwork.handleStateSnapshot(snapshot);

  assert.equal(guestState.getFEN(), ownerState.getFEN());
  assert.equal(guestState.getTurn(), 'w');
  assert.deepEqual(guestState.getHistory(), ['e4', 'e5']);
});

test('a stale snapshot cannot regress move sequence', () => {
  const gameState = new GameState();
  gameState.moveSequence = 5;
  gameState.lastAcknowledgedSequence = 5;
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});

  assert.equal(network.handleStateSnapshot({
    type: 'STATE_SNAPSHOT', fen: '8/8/8/8/8/8/8/8 w - - 0 1', turn: 'w',
    pgn: '', history: [], sequence: 4, variant: 'standard',
  }), false);
  assert.equal(gameState.getSequence(), 5);
});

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
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});
  network.setMatchAuthority({
    isOwner: true,
    localId: 'owner',
    assignedPlayers: { white: 'owner', black: 'guest' },
  });

  gameState.makeMove({ from: 'e2', to: 'e4' });
  assert.equal(network.handleMatchMove({ from: 'e7', to: 'e5', seq: 1 }, 'guest'), true);
  assert.equal(gameState.getFEN().includes(' w '), true);
  const snapshot = sent.find((message) => message.type === 'STATE_SNAPSHOT');
  assert.ok(snapshot);
  assert.equal(snapshot.fen, gameState.getFEN());
  assert.deepEqual(
    snapshot.history.map((move) => move.san),
    ['e4', 'e5'],
  );
  assert.equal(snapshot.turn, 'w');
  assert.equal(snapshot.variant, gameState.chessVariant);
  assert.equal(snapshot.sequence, gameState.getSequence());
});

test('owner snapshot answers guest sync request', () => {
  const gameState = new GameState();
  gameState.makeMove({ from: 'e2', to: 'e4' });
  const sent = [];
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});
  network.setMatchAuthority({ isOwner: true, matchState: 'STARTED' });

  network.handleMessage({ from: 'guest', data: { type: 'SYNC_REQUEST' } });
  const snapshot = sent.find((message) => message.type === 'STATE_SNAPSHOT');
  assert.ok(snapshot);
  assert.equal(snapshot.matchState, 'STARTED');
  assert.equal(snapshot.fen, gameState.getFEN());
  assert.deepEqual(
    snapshot.history.map((move) => move.san),
    ['e4'],
  );
});

test('late join snapshot projection restores position, turn, and history', () => {
  const ownerState = new GameState();
  ownerState.makeMove({ from: 'e2', to: 'e4' });
  ownerState.makeMove({ from: 'e7', to: 'e5' });
  const snapshot = ownerState.createMatchSnapshot(
    'STARTED',
    {
      white: 280,
      black: 275,
    },
    2,
  );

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

  assert.equal(
    network.handleStateSnapshot({
      type: 'STATE_SNAPSHOT',
      fen: '8/8/8/8/8/8/8/8 w - - 0 1',
      turn: 'w',
      pgn: '',
      history: [],
      sequence: 4,
      variant: 'standard',
    }),
    false,
  );
  assert.equal(gameState.getSequence(), 5);
});

test('active match MOVE transport reaches owner and publishes snapshot', () => {
  const gameState = new GameState();
  const sent = [];
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound() {} }, {});
  network.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['owner', 'guest'],
    localId: 'owner',
    isOwner: true,
    matchState: 'STARTED',
    assignedPlayers: { white: 'owner', black: 'guest' },
  });
  gameState.makeMove({ from: 'e2', to: 'e4' });
  gameState.incrementSequence();

  network.handleMessage({
    from: 'guest',
    data: {
      matchId: 'match-1',
      matchVersion: 1,
      protocolVersion: 1,
      senderId: 'guest',
      seq: 2,
      type: 'MOVE',
      payload: { from: 'e7', to: 'e5' },
    },
  });

  assert.equal(gameState.getHistory().includes('e5'), true);
  const snapshotEnvelope = sent.find((message) => message.type === 'STATE_SNAPSHOT');
  assert.ok(snapshotEnvelope);
  assert.equal(snapshotEnvelope.payload.fen, gameState.getFEN());
  assert.deepEqual(
    snapshotEnvelope.payload.history.map((move) => move.san),
    ['e4', 'e5'],
  );
});

test('active match snapshot transport projects guest state', () => {
  const ownerState = new GameState();
  ownerState.makeMove({ from: 'e2', to: 'e4' });
  const snapshot = ownerState.createMatchSnapshot(
    'STARTED',
    {
      white: 300,
      black: 300,
    },
    1,
  );
  const guestState = new GameState();
  const guestNetwork = new NetworkManager(guestState, boardUI, clock, { playMoveSound() {} }, {});
  guestNetwork.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['owner', 'guest'],
    localId: 'guest',
    isOwner: false,
  });

  guestNetwork.handleMessage({
    from: 'owner',
    data: {
      matchId: 'match-1',
      matchVersion: 1,
      protocolVersion: 1,
      senderId: 'owner',
      seq: 1,
      type: 'STATE_SNAPSHOT',
      payload: snapshot,
    },
  });

  assert.equal(guestState.getFEN(), ownerState.getFEN());
  assert.deepEqual(guestState.getHistory(), ['e4']);
});

test('sendMove uses a match envelope only for an active match', () => {
  const activeState = new GameState();
  activeState.makeMove({ from: 'e2', to: 'e4' });
  const sent = [];
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const activeNetwork = new NetworkManager(activeState, boardUI, clock, { playMoveSound() {} }, {});
  activeNetwork.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['owner', 'guest'],
    localId: 'guest',
  });

  activeNetwork.sendMove({ from: 'e7', to: 'e5' });
  assert.equal(sent.at(-1).type, 'MATCH_MOVE');
  assert.equal(sent.at(-1).matchId, 'match-1');
  assert.equal(sent.at(-1).senderId, 'guest');

  sent.length = 0;
  const legacyState = new GameState();
  const legacyNetwork = new NetworkManager(legacyState, boardUI, clock, { playMoveSound() {} }, {});
  legacyNetwork.sendMove({ from: 'e2', to: 'e4' });
  assert.equal(sent.at(-1).type, 'MOVE');
  assert.equal('matchId' in sent.at(-1), false);
});

test('guest applies active MATCH_MOVE payload and acknowledges move', () => {
  const guestState = new GameState();
  guestState.makeMove({ from: 'e2', to: 'e4' });
  guestState.updateAcknowledgedSequence(1);
  guestState.myColor = 'black';
  const sent = [];
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const guestNetwork = new NetworkManager(guestState, boardUI, clock, { playMoveSound() {} }, {});
  guestNetwork.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['owner', 'guest'],
    localId: 'guest',
    isOwner: false,
  });
  const ownerState = new GameState();
  ownerState.makeMove({ from: 'e2', to: 'e4' });
  ownerState.makeMove({ from: 'e7', to: 'e5' });

  guestNetwork.handleMessage({
    from: 'owner',
    data: {
      matchId: 'match-1',
      matchVersion: 1,
      protocolVersion: 1,
      senderId: 'owner',
      seq: 2,
      type: 'MATCH_MOVE',
      payload: {
        from: 'e7',
        to: 'e5',
        fen: ownerState.getFEN(),
        white: 300,
        black: 300,
      },
    },
  });

  assert.deepEqual(guestState.getHistory(), ['e4', 'e5']);
  assert.ok(
    sent.some(
      (message) =>
        message.type === 'ACK' &&
        message.matchId === 'match-1' &&
        message.senderId === 'guest' &&
        message.seq === 2 &&
        message.payload?.seq === 2,
    ),
  );
});

test('active snapshot projection sends a snapshot acknowledgement', () => {
  const guestState = new GameState();
  const sent = [];
  Free4TalkClient.broadcast = (message) => sent.push(message);
  const guestNetwork = new NetworkManager(guestState, boardUI, clock, { playMoveSound() {} }, {});
  guestNetwork.setMatchContext({
    active: true,
    matchId: 'match-1',
    participantIds: ['owner', 'guest'],
    localId: 'guest',
  });
  const snapshot = guestState.createMatchSnapshot(
    'STARTED',
    {
      white: 300,
      black: 300,
    },
    1,
  );

  guestNetwork.handleMessage({
    from: 'owner',
    data: {
      matchId: 'match-1',
      matchVersion: 1,
      protocolVersion: 1,
      senderId: 'owner',
      seq: 1,
      type: 'STATE_SNAPSHOT',
      payload: snapshot,
    },
  });

  assert.ok(
    sent.some(
      (message) =>
        message.type === 'ACK' &&
        message.matchId === 'match-1' &&
        message.senderId === 'guest' &&
        message.seq === 1 &&
        message.payload?.seq === 1,
    ),
  );
});

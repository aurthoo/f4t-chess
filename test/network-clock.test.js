import test from 'node:test';
import assert from 'node:assert/strict';

// free4talk-client.js reads window at module load.
globalThis.window = {
  location: { href: 'https://example.com/' },
  addEventListener: () => {},
  parent: { postMessage: () => {} },
};

const { NetworkManager } = await import('../lib/network.js');
const { GameState } = await import('../lib/game-state.js');
const { Clock } = await import('../lib/clock.js');
const { Free4TalkClient } = await import('../assets/free4talk-client.js');
const { COLOR } = await import('../lib/constants.js');

const boardUI = {
  projectPosition() {},
  setPosition() {},
  clearHighlights() {},
  highlightLastMove() {},
  disableMoveInput() {},
  enableMoveInput() {},
};
const soundManager = { playMoveSound() {} };

let owner;
let guest;
let handlerNetwork = null;

function createPlayer(id, color) {
  const gameState = new GameState();
  gameState.myColor = color;
  const clock = new Clock();
  const network = new NetworkManager(gameState, boardUI, clock, soundManager, {});
  network.setMyColor(color);
  return { id, gameState, clock, network };
}

function setup() {
  owner = createPlayer('owner', COLOR.white);
  guest = createPlayer('guest', COLOR.black);

  Free4TalkClient.broadcast = (msg) => {
    const target = handlerNetwork === owner ? guest : owner;
    target.network.handleMessage({ from: handlerNetwork.id, data: msg });
  };
}

function sendFrom(player, fn) {
  const previous = handlerNetwork;
  handlerNetwork = player;
  try {
    return fn();
  } finally {
    handlerNetwork = previous;
  }
}

// Mirrors app.js: apply locally, award increment, then send. The extra
// sequence increment mirrors the current app; sequence values are not the
// subject of these tests.
function localMove(player, move) {
  player.gameState.makeMove(move);
  player.clock.addIncrement(player.gameState.myColor);
  player.gameState.incrementSequence();
  sendFrom(player, () => player.network.sendMove(move));
}

test('owner/guest clocks stay synced through moves and increments', (t) => {
  setup();
  t.after(() => {
    owner.clock.stop();
    guest.clock.stop();
  });

  owner.clock.setTime(60, 60);
  owner.clock.setIncrement(3);
  guest.clock.setTime(60, 60);
  guest.clock.setIncrement(3);

  localMove(owner, { from: 'e2', to: 'e4' });
  assert.deepEqual(owner.clock.getTime(), { white: 63, black: 60 });
  assert.deepEqual(guest.clock.getTime(), { white: 63, black: 60 });

  localMove(guest, { from: 'e7', to: 'e5' });
  assert.deepEqual(owner.clock.getTime(), { white: 63, black: 63 });
  assert.deepEqual(guest.clock.getTime(), { white: 63, black: 63 });
  assert.equal(owner.gameState.getHistory().length, 2);
  assert.equal(guest.gameState.getHistory().length, 2);
});

test('NEW_GAME resets the opponent clock and game', (t) => {
  setup();
  t.after(() => {
    owner.clock.stop();
    guest.clock.stop();
  });

  localMove(owner, { from: 'e2', to: 'e4' });
  assert.equal(guest.gameState.getHistory().length, 1);

  guest.network.uiCallbacks.onNewGame = (data) => {
    guest.gameState.initializeVariant(data.variant);
    guest.clock.reset(data.white, data.black, data.increment);
    guest.gameState.setClockTime(data.white, data.black);
    guest.gameState.setClockIncrement(data.increment);
    guest.clock.start(guest.gameState.game);
  };

  sendFrom(owner, () =>
    owner.network.sendNewGame({
      variant: 'standard',
      timeControl: '1+0',
      base: 60,
      increment: 3,
      white: 60,
      black: 60,
    }),
  );

  assert.equal(guest.gameState.getHistory().length, 0);
  assert.deepEqual(guest.clock.getTime(), { white: 60, black: 60 });
  assert.equal(guest.clock.getIncrement(), 3);
  assert.equal(guest.clock.isArmed(), true);
});

test('CLOCK_STATE pauses and resumes the opponent clock', (t) => {
  setup();
  t.after(() => {
    owner.clock.stop();
    guest.clock.stop();
  });

  owner.clock.setTime(60, 60);
  owner.clock.start(owner.gameState.game);
  guest.clock.setTime(60, 60);
  guest.clock.start(guest.gameState.game);

  sendFrom(owner, () => owner.network.sendClockState(50, 55, true));
  assert.deepEqual(guest.clock.getTime(), { white: 50, black: 55 });
  assert.equal(guest.clock.getIsRunning(), false);

  guest.clock.tick(guest.gameState.game);
  assert.deepEqual(guest.clock.getTime(), { white: 50, black: 55 });

  sendFrom(owner, () => owner.network.sendClockState(52, 57, false));
  assert.deepEqual(guest.clock.getTime(), { white: 52, black: 57 });
  assert.equal(guest.clock.getIsRunning(), true);
});

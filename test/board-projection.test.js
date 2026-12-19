import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

async function loadBoardUI() {
  const source = await readFile(new URL('../lib/board-ui.js', import.meta.url), 'utf8');
  const withoutImports = source.replace(/^import[\s\S]*?from '[^']+';\n/gm, '');
  const executable = `
const COLOR = { white: 'white', black: 'black' };
const CMB_COLOR = { white: 'white', black: 'black' };
const FEN = { start: 'start' };
const MARKER_TYPE = { frame: 'frame', circleDanger: 'circleDanger' };
const INPUT_EVENT_TYPE = {};
class Chessboard {}
class Markers {}
class PromotionDialog {}
class Arrows {}
${withoutImports.replace('export { BoardUI };', 'globalThis.BoardUI = BoardUI;')}
`;
  const context = { globalThis: {} };
  vm.runInNewContext(executable, context);
  return context.globalThis.BoardUI;
}

test('projectPosition waits for position update before clearing and reapplies markers', async () => {
  const BoardUI = await loadBoardUI();
  const calls = [];
  const boardUI = new BoardUI();
  boardUI.markerType = { frame: 'frame', circleDanger: 'circleDanger' };
  let resolvePosition;
  const positionPending = new Promise((resolve) => {
    resolvePosition = resolve;
  });
  boardUI.board = {
    setPosition: (fen, animate) => {
      calls.push(['position', fen, animate]);
      return positionPending;
    },
    removeMarkers: () => calls.push(['clear']),
    addMarker: (type, square) => calls.push(['marker', type, square]),
  };

  const projection = boardUI.projectPosition('canonical-fen', { from: 'e2', to: 'e4' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [['position', 'canonical-fen', false]]);
  resolvePosition();
  await projection;

  assert.deepEqual(calls, [
    ['position', 'canonical-fen', false],
    ['clear'],
    ['marker', 'frame', 'e2'],
    ['marker', 'frame', 'e4'],
  ]);
});

test('concurrent projections are serialized and latest-wins', async () => {
  const BoardUI = await loadBoardUI();
  const boardUI = new BoardUI();
  boardUI.markerType = { frame: 'frame', circleDanger: 'circleDanger' };
  const calls = [];
  const resolvers = new Map();
  boardUI.board = {
    setPosition(fen) {
      calls.push(['position', fen]);
      return new Promise((resolve) => resolvers.set(fen, resolve));
    },
    removeMarkers: () => calls.push(['clear']),
    addMarker: (type, square) => calls.push(['marker', type, square]),
  };

  const oldest = boardUI.projectPosition('old-fen', { from: 'a2', to: 'a4' });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [['position', 'old-fen']]);
  const latest = boardUI.projectPosition('latest-fen', { from: 'e2', to: 'e4' });

  resolvers.get('old-fen')();
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(calls, [
    ['position', 'old-fen'],
    ['position', 'latest-fen'],
  ]);
  resolvers.get('latest-fen')();
  await Promise.all([oldest, latest]);

  assert.deepEqual(calls, [
    ['position', 'old-fen'],
    ['position', 'latest-fen'],
    ['clear'],
    ['marker', 'frame', 'e2'],
    ['marker', 'frame', 'e4'],
  ]);
});

test('opponent MOVE projects payload canonical FEN and e2-e4 position', async () => {
  globalThis.window = {
    location: { href: 'https://example.com/' },
    addEventListener: () => {},
    parent: { postMessage: () => {} },
  };
  const { NetworkManager } = await import('../lib/network.js');
  const { GameState } = await import('../lib/game-state.js');
  const { Free4TalkClient } = await import('../assets/free4talk-client.js');
  const { COLOR } = await import('../lib/constants.js');

  const gameState = new GameState();
  gameState.myColor = COLOR.black;
  const projections = [];
  const boardUI = {
    projectPosition: (fen, lastMove) => projections.push({ fen, lastMove }),
    clearHighlights: () => {},
    highlightLastMove: () => {},
    disableMoveInput: () => {},
  };
  const clock = {
    getTime: () => ({ white: 60, black: 60 }),
    setTime: () => {},
    setIncrement: () => {},
    isArmed: () => false,
    start: () => {},
    pause: () => {},
    resume: () => {},
    addIncrement: () => {},
  };
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound: () => {} }, {});
  Free4TalkClient.broadcast = () => {};

  gameState.makeMove({ from: 'e2', to: 'e4' });
  const canonicalFen = gameState.getFEN();
  gameState.reset();

  network.handleOpponentMove({ from: 'e2', to: 'e4', fen: canonicalFen, seq: 1 });

  assert.equal(gameState.getFEN(), canonicalFen);
  assert.equal(gameState.game.get('e4')?.type, 'p');
  assert.equal(gameState.game.get('e4')?.color, 'w');
  assert.equal(gameState.game.get('e2'), undefined);
  assert.deepEqual(projections[0], {
    fen: canonicalFen,
    lastMove: { from: 'e2', to: 'e4' },
  });
});

test('opponent MOVE rejects stale, duplicate, and mismatched canonical state', async () => {
  globalThis.window = {
    location: { href: 'https://example.com/' },
    addEventListener: () => {},
    parent: { postMessage: () => {} },
  };
  const { NetworkManager } = await import('../lib/network.js');
  const { GameState } = await import('../lib/game-state.js');
  const { Free4TalkClient } = await import('../assets/free4talk-client.js');
  const { COLOR } = await import('../lib/constants.js');

  const gameState = new GameState();
  gameState.myColor = COLOR.black;
  let projections = 0;
  const boardUI = {
    projectPosition: () => {
      projections += 1;
    },
  };
  const clock = {
    addIncrement: () => {},
    getTime: () => ({ white: 60, black: 60 }),
  };
  const network = new NetworkManager(gameState, boardUI, clock, { playMoveSound: () => {} }, {});
  Free4TalkClient.broadcast = () => {};

  network.handleOpponentMove({ from: 'e2', to: 'e4', fen: 'invalid', seq: 1 });
  assert.equal(projections, 0);

  const canonical = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  network.handleOpponentMove({ from: 'e2', to: 'e4', fen: canonical, seq: 1 });
  assert.equal(projections, 1);
  network.handleOpponentMove({ from: 'e2', to: 'e4', fen: canonical, seq: 1 });
  assert.equal(projections, 1);
});

test('GAME_STATE ignores stale sequences', async () => {
  globalThis.window = {
    location: { href: 'https://example.com/' },
    addEventListener: () => {},
    parent: { postMessage: () => {} },
  };
  const { NetworkManager } = await import('../lib/network.js');
  let loads = 0;
  const gameState = {
    chessVariant: 'standard',
    getAcknowledgedSequence: () => 7,
    loadFEN: () => {
      loads += 1;
    },
  };
  const network = new NetworkManager(gameState, {}, { isArmed: () => false }, {}, {});

  network.handleGameState({ fen: 'incoming', seq: 7 });
  assert.equal(loads, 0);
});

test('GAME_STATE rolls back canonical mismatch to the pre-sync snapshot', async () => {
  globalThis.window = {
    location: { href: 'https://example.com/' },
    addEventListener: () => {},
    parent: { postMessage: () => {} },
  };
  const { NetworkManager } = await import('../lib/network.js');
  const loads = [];
  let currentFen = 'rollback-fen';
  const gameState = {
    chessVariant: 'standard',
    getAcknowledgedSequence: () => 0,
    getFEN: () => currentFen,
    loadFEN(fen) {
      loads.push(fen);
      currentFen = fen === 'incoming-fen' ? 'canonicalized-differently' : fen;
    },
  };
  const network = new NetworkManager(gameState, {}, { isArmed: () => false }, {}, {});

  network.handleGameState({ fen: 'incoming-fen', seq: 1 });
  assert.deepEqual(loads, ['incoming-fen', 'rollback-fen']);
  assert.equal(currentFen, 'rollback-fen');
});

test('GAME_STATE mismatch restores the pre-sync variant before rollback', async () => {
  globalThis.window = {
    location: { href: 'https://example.com/' },
    addEventListener: () => {},
    parent: { postMessage: () => {} },
  };
  const { NetworkManager } = await import('../lib/network.js');
  const events = [];
  let currentFen = 'rollback-fen';
  const gameState = {
    chessVariant: 'standard',
    getAcknowledgedSequence: () => 0,
    getFEN: () => currentFen,
    initializeVariant(variant) {
      events.push(['variant', variant]);
      this.chessVariant = variant;
    },
    loadFEN(fen) {
      events.push(['fen', fen]);
      currentFen = fen === 'incoming-fen' ? 'canonicalized-differently' : fen;
    },
  };
  const network = new NetworkManager(gameState, {}, { isArmed: () => false }, {}, {});

  network.handleGameState({ fen: 'incoming-fen', variant: 'threecheck', seq: 1 });

  assert.deepEqual(events, [
    ['variant', 'threecheck'],
    ['fen', 'incoming-fen'],
    ['variant', 'standard'],
    ['fen', 'rollback-fen'],
  ]);
  assert.equal(gameState.chessVariant, 'standard');
  assert.equal(currentFen, 'rollback-fen');
});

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

test('projectPosition updates FEN before clearing and reapplies last-move markers', async () => {
  const BoardUI = await loadBoardUI();
  const calls = [];
  const boardUI = new BoardUI();
  boardUI.markerType = { frame: 'frame', circleDanger: 'circleDanger' };
  boardUI.board = {
    setPosition: (fen, animate) => calls.push(['position', fen, animate]),
    removeMarkers: () => calls.push(['clear']),
    addMarker: (type, square) => calls.push(['marker', type, square]),
  };

  boardUI.projectPosition('canonical-fen', { from: 'e2', to: 'e4' });

  assert.deepEqual(calls, [
    ['position', 'canonical-fen', false],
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
    projectPosition: () => { projections += 1; },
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

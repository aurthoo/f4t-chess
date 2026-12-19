import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../lib/game-state.js';
import { UndoRedo } from '../lib/undo-redo.js';
import { COLOR } from '../lib/constants.js';

const startFEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('undo-redo: nothing to undo or redo on a fresh game', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);
  assert.equal(ur.canUndo(), false);
  assert.equal(ur.canRedo(), false);
  assert.equal(ur.undo(), false);
  assert.equal(ur.redo(), false);
});

test('undo-redo: undo reverts the last move, redo restores it', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  assert.equal(gameState.getFEN(), startFEN);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  assert.equal(ur.canUndo(), true);
  assert.equal(ur.canRedo(), false);
  assert.notEqual(gameState.getFEN(), startFEN);

  assert.equal(ur.undo(), true);
  assert.equal(gameState.getFEN(), startFEN);
  assert.equal(ur.canUndo(), false);
  assert.equal(ur.canRedo(), true);

  assert.equal(ur.redo(), true);
  assert.notEqual(gameState.getFEN(), startFEN);
  assert.equal(ur.canUndo(), true);
  assert.equal(ur.canRedo(), false);
});

test('undo-redo: a new move clears the redo stack', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  ur.undo(); // back to start, redo now has e4
  assert.equal(ur.canRedo(), true);

  gameState.makeMove({ from: 'd2', to: 'd4' }); // new line from start
  assert.equal(ur.canRedo(), false);
  assert.equal(ur.canUndo(), true);
  assert.notEqual(gameState.getFEN(), startFEN);
});

test('undo-redo: multiple undos walk back through history', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  gameState.makeMove({ from: 'e7', to: 'e5' });
  gameState.makeMove({ from: 'g1', to: 'f3' });

  assert.equal(ur.undo(), true); // back to after e4,e5
  assert.equal(ur.undo(), true); // back to after e4
  assert.equal(ur.undo(), true); // back to start
  assert.equal(ur.canUndo(), false);
  assert.equal(gameState.getFEN(), startFEN);

  assert.equal(ur.redo(), true);
  assert.equal(ur.redo(), true);
  assert.equal(ur.redo(), true);
  assert.equal(ur.canRedo(), false);
});

test('undo-redo: clock times are restored on undo', () => {
  const gameState = new GameState();
  gameState.setClockTime(300, 290);
  const ur = new UndoRedo(gameState);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  gameState.setClockTime(299, 290);

  assert.deepEqual(gameState.getClockTime(), { white: 299, black: 290 });

  ur.undo();
  assert.deepEqual(gameState.getClockTime(), { white: 300, black: 290 });
});

test('undo-redo: opponent moves via applyOpponentMove are captured', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  // White opens, then the opponent (Black) replies.
  gameState.makeMove({ from: 'e2', to: 'e4' });
  gameState.applyOpponentMove({ from: 'e7', to: 'e5' });
  assert.equal(ur.canUndo(), true);
  assert.notEqual(gameState.getFEN(), startFEN);

  ur.undo(); // back to after e4
  assert.notEqual(gameState.getFEN(), startFEN);
  ur.undo(); // back to start
  assert.equal(gameState.getFEN(), startFEN);
});

test('undo-redo: reset clears stacks and seeds the current position', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  gameState.makeMove({ from: 'e2', to: 'e4' }); // now Black to move
  assert.equal(ur.canUndo(), true);

  ur.reset();
  assert.equal(ur.canUndo(), false);
  assert.equal(ur.canRedo(), false);

  // A legal move after reset is undoable again (Black to move).
  gameState.makeMove({ from: 'e7', to: 'e5' });
  assert.equal(ur.canUndo(), true);
  assert.equal(ur.canRedo(), false);
});

test('undo-redo: game-over state is recomputed after undo', () => {
  const gameState = new GameState();
  const ur = new UndoRedo(gameState);

  // Fool's mate: f3 e5 g4 Qh4# (black checkmates)
  gameState.makeMove({ from: 'f2', to: 'f3' });
  gameState.makeMove({ from: 'e7', to: 'e5' });
  gameState.makeMove({ from: 'g2', to: 'g4' });
  gameState.makeMove({ from: 'd8', to: 'h4' });

  assert.equal(gameState.isGameOver(), true);
  assert.equal(gameState.getGameOverDetails().reason, 'checkmate');

  ur.undo(); // back to before Qh4#, game not over
  assert.equal(gameState.isGameOver(), false);
  ur.undo(); // back to before g4
  assert.equal(gameState.isGameOver(), false);
});

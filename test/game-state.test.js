import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../lib/game-state.js';
import { COLOR } from '../lib/constants.js';

test('getTurnColor maps the chess turn to an app color', () => {
  const gameState = new GameState();
  assert.equal(gameState.getTurnColor(), COLOR.white);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  assert.equal(gameState.getTurnColor(), COLOR.black);
});

test('canMove follows the side to move and the local color', () => {
  const gameState = new GameState();
  gameState.myColor = COLOR.white;
  assert.equal(gameState.canMove(), true);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  assert.equal(gameState.canMove(), false);

  gameState.myColor = COLOR.black;
  assert.equal(gameState.canMove(), true);
});

test('spectator cannot move', () => {
  const gameState = new GameState();
  gameState.myColor = COLOR.white;
  gameState.isSpectator = true;
  assert.equal(gameState.canMove(), false);
});

test('decrementClock charges the side to move', () => {
  const gameState = new GameState();
  gameState.setClockTime(60, 60);

  gameState.decrementClock();
  assert.deepEqual(gameState.getClockTime(), { white: 59, black: 60 });

  gameState.makeMove({ from: 'e2', to: 'e4' });
  gameState.decrementClock();
  assert.deepEqual(gameState.getClockTime(), { white: 59, black: 59 });
});

test('checkmate awards the opponent', () => {
  const gameState = new GameState();
  gameState.makeMove({ from: 'f2', to: 'f3' });
  gameState.makeMove({ from: 'e7', to: 'e5' });
  gameState.makeMove({ from: 'g2', to: 'g4' });
  gameState.makeMove({ from: 'd8', to: 'h4' });

  assert.deepEqual(gameState.getGameOverDetails(), {
    result: '0-1',
    reason: 'checkmate',
  });
});

test('king of the hill ends when a king reaches the last rank', () => {
  const gameState = new GameState();
  gameState.initializeVariant('kingofthehill');
  gameState.loadFEN('8/4K3/8/8/8/8/8/7k w - - 0 1');

  gameState.makeMove({ from: 'e7', to: 'e8' });

  assert.deepEqual(gameState.getGameOverDetails(), {
    result: '1-0',
    reason: 'king of the hill',
  });
});

test('three-check ends when a player has been checked three times', () => {
  const gameState = new GameState();
  gameState.initializeVariant('threecheck');
  gameState.loadFEN('4k3/8/8/8/8/8/4Q3/K7 w - - 0 1');
  gameState.checkCounts = { white: 0, black: 2 };

  // White queen e2-b5+ checks the black king for the third time.
  gameState.makeMove({ from: 'e2', to: 'b5' });

  assert.deepEqual(gameState.getGameOverDetails(), {
    result: '1-0',
    reason: 'three-check',
  });
});

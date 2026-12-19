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
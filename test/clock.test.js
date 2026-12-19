import test from 'node:test';
import assert from 'node:assert/strict';
import { Clock } from '../lib/clock.js';
import { GameState } from '../lib/game-state.js';
import { COLOR, colorFromTurn, turnFromColor } from '../lib/constants.js';

const gameWaitingToMove = (turn) => ({ turn: () => turn });

test('colorFromTurn maps chess.js turn codes to app colors', () => {
  assert.equal(colorFromTurn('w'), COLOR.white);
  assert.equal(colorFromTurn('b'), COLOR.black);
  assert.equal(turnFromColor(COLOR.white), 'w');
  assert.equal(turnFromColor(COLOR.black), 'b');
});

test('clock decrements the side to move when White is to move', () => {
  const clock = new Clock();
  const game = gameWaitingToMove('w');
  clock.setTime(60, 60);
  clock.start(game);
  clock.tick(game);
  assert.deepEqual(clock.getTime(), { white: 59, black: 60 });
  clock.stop();
});

test('clock decrements the side to move when Black is to move', () => {
  const clock = new Clock();
  const game = gameWaitingToMove('b');
  clock.setTime(60, 60);
  clock.start(game);
  clock.tick(game);
  assert.deepEqual(clock.getTime(), { white: 60, black: 59 });
  clock.stop();
});

test('clock tick does nothing while stopped', () => {
  const clock = new Clock();
  clock.setTime(60, 60);
  assert.equal(clock.tick(gameWaitingToMove('w')), null);
  assert.deepEqual(clock.getTime(), { white: 60, black: 60 });
});

test('clock adds increment to the player who moved', () => {
  const clock = new Clock();
  clock.setTime(60, 60);
  clock.setIncrement(3);
  clock.addIncrement(COLOR.white);
  assert.deepEqual(clock.getTime(), { white: 63, black: 60 });
});

test('clock accepts chess turn codes when adding increment', () => {
  const clock = new Clock();
  clock.setTime(60, 60);
  clock.setIncrement(2);
  clock.addIncrement('b');
  assert.deepEqual(clock.getTime(), { white: 60, black: 62 });
});

test('clock stops and reports the winner when the mover times out', () => {
  const clock = new Clock();
  const game = gameWaitingToMove('w');
  clock.setTime(1, 60);
  const losses = [];
  clock.onTimeLoss((winner) => losses.push(winner));

  clock.start(game);
  const result = clock.tick(game);

  assert.equal(result.timedOut, true);
  assert.equal(result.winner, COLOR.black);
  assert.deepEqual(losses, [COLOR.black]);
  assert.equal(clock.getIsRunning(), false);
  assert.equal(clock.getTime().white, 0);
});

test('clock pauses without decrementing and resumes', () => {
  const clock = new Clock();
  clock.setTime(60, 60);
  const game = gameWaitingToMove('w');

  clock.start(game);
  clock.pause();
  clock.tick(game);
  assert.deepEqual(clock.getTime(), { white: 60, black: 60 });

  clock.resume();
  clock.tick(game);
  assert.deepEqual(clock.getTime(), { white: 59, black: 60 });

  clock.stop();
});

test('clock reset sets the new time control and stops', () => {
  const clock = new Clock();
  clock.setTime(60, 60);
  clock.setIncrement(3);
  clock.reset(60, 30, 5);

  assert.deepEqual(clock.getTime(), { white: 60, black: 30 });
  assert.equal(clock.getIncrement(), 5);
  assert.equal(clock.getIsRunning(), false);
});

test('clock follows the real game turn after both sides move', () => {
  const gameState = new GameState();
  const clock = new Clock();
  gameState.initializeVariant('standard');
  clock.reset(180, 180, 0);
  clock.start(gameState.game);

  gameState.makeMove({ from: 'e2', to: 'e4' });
  clock.addIncrement(COLOR.white);
  clock.tick(gameState.game);
  assert.deepEqual(clock.getTime(), { white: 180, black: 179 });

  gameState.makeMove({ from: 'e7', to: 'e5' });
  clock.addIncrement(COLOR.black);
  clock.tick(gameState.game);
  assert.deepEqual(clock.getTime(), { white: 179, black: 179 });

  clock.stop();
});

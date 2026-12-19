import test from 'node:test';
import assert from 'node:assert/strict';
import { GameState } from '../lib/game-state.js';
import { Clock } from '../lib/clock.js';
import { COLOR } from '../lib/constants.js';
import {
  STORAGE_KEY,
  clearSnapshot,
  createSnapshot,
  loadSnapshot,
  restoreSnapshot,
  saveSnapshot,
} from '../lib/persistence.js';

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
    removeItem: (key) => {
      delete data[key];
    },
    clear: () => {
      for (const key of Object.keys(data)) delete data[key];
    },
  };
}

function makeGame() {
  const gameState = new GameState();
  gameState.myColor = COLOR.white;

  for (const move of [
    { from: 'e2', to: 'e4' },
    { from: 'e7', to: 'e5' },
    { from: 'g1', to: 'f3' },
    { from: 'b8', to: 'c6' },
  ]) {
    gameState.makeMove(move);
  }

  gameState.moveSequence = 4;
  gameState.lastAcknowledgedSequence = 4;
  gameState.setClockTime(300, 290);
  gameState.setClockIncrement(2);

  const clock = new Clock();
  clock.setTime(300, 290);
  clock.setIncrement(2);

  return { gameState, clock };
}

test('persists and restores history, clocks, sequences, and settings', () => {
  const { gameState, clock } = makeGame();
  const settings = { variant: 'standard', timeControl: '3+2', base: 200, increment: 2 };

  const snapshot = createSnapshot(gameState, clock, settings);
  const storage = memoryStorage();
  assert.equal(saveSnapshot(storage, snapshot), true);

  const loaded = loadSnapshot(storage);
  assert.ok(loaded);
  assert.equal(loaded.fen, gameState.getFEN());
  assert.equal(loaded.moves.length, 4);
  assert.equal(loaded.white, 300);
  assert.equal(loaded.black, 290);
  assert.equal(loaded.moveSequence, 4);
  assert.equal(loaded.lastAcknowledgedSequence, 4);
  assert.equal(loaded.myColor, COLOR.white);
  assert.equal(loaded.isSpectator, false);
  assert.equal(loaded.gameOver, false);
  assert.equal(loaded.variant, 'standard');
  assert.equal(loaded.timeControl, '3+2');
  assert.equal(loaded.base, 200);
  assert.equal(loaded.increment, 2);

  const restoredState = new GameState();
  const restoredClock = new Clock();
  assert.equal(restoreSnapshot(restoredState, restoredClock, loaded), true);

  assert.equal(restoredState.getFEN(), gameState.getFEN());
  assert.equal(restoredState.getHistory({ verbose: true }).length, 4);
  assert.deepEqual(restoredState.getClockTime(), { white: 300, black: 290 });
  assert.equal(restoredState.getClockIncrement(), 2);
  assert.equal(restoredState.getSequence(), 4);
  assert.equal(restoredState.getAcknowledgedSequence(), 4);
  assert.equal(restoredState.myColor, COLOR.white);
  assert.equal(restoredClock.getTime().white, 300);
  assert.equal(restoredClock.getIncrement(), 2);
});

test('restores a finished game with its result', () => {
  const gameState = new GameState();
  for (const move of [
    { from: 'f2', to: 'f3' },
    { from: 'e7', to: 'e5' },
    { from: 'g2', to: 'g4' },
    { from: 'd8', to: 'h4' },
  ]) {
    gameState.makeMove(move);
  }
  gameState.gameOver = true;
  gameState.setClockTime(60, 60);

  const clock = new Clock();
  clock.setTime(60, 60);

  const snapshot = createSnapshot(
    gameState,
    clock,
    { variant: 'standard', timeControl: '1+0', base: 60, increment: 0 },
    '0-1',
    'checkmate',
  );
  const storage = memoryStorage();
  saveSnapshot(storage, snapshot);

  const restoredState = new GameState();
  const restoredClock = new Clock();
  assert.equal(restoreSnapshot(restoredState, restoredClock, loadSnapshot(storage)), true);
  assert.equal(restoredState.gameOver, true);
  assert.equal(restoredState.getFEN(), gameState.getFEN());
  assert.equal(restoredState.getHistory({ verbose: true }).length, 4);
});

test('rejects corrupt or mismatched snapshots without mutating the game', () => {
  const corrupt = memoryStorage({ [STORAGE_KEY]: '{not json' });
  assert.equal(loadSnapshot(corrupt), null);

  const wrongVersion = memoryStorage();
  saveSnapshot(wrongVersion, {
    version: 999,
    fen: INITIAL_FEN,
    moves: [],
    white: 60,
    black: 60,
  });
  assert.equal(loadSnapshot(wrongVersion), null);

  const state = new GameState();
  const clock = new Clock();
  assert.equal(restoreSnapshot(state, clock, { version: 999, fen: INITIAL_FEN, moves: [] }), false);
  assert.equal(state.getFEN(), INITIAL_FEN);

  clearSnapshot(corrupt);
  assert.equal(loadSnapshot(corrupt), null);
});

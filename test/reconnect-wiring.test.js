import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('app.js', 'utf8');
const callbacks = readFileSync('lib/network-callbacks.js', 'utf8');

test('undo change routes full setup-control arguments through app deps', () => {
  assert.match(
    app,
    /undoRedo\.onChange\s*=\s*\(\)\s*=>\s*\{[\s\S]*?deps\.updateSetupControls\([\s\S]*?elements,[\s\S]*?gameState\.isSpectator,[\s\S]*?clock\.isArmed\(\)\s*&&\s*!gameState\.gameOver,[\s\S]*?gameState\.gameOver,[\s\S]*?undoRedo\.canUndo\(\),[\s\S]*?undoRedo\.canRedo\(\)[\s\S]*?\);/,
  );
  assert.match(app, /updateSetupControls:\s*\(\.\.\.args\)\s*=>\s*updateSetupControls\(/);
});

test('remote new game deps reset through applyNewGameState without announcing', () => {
  assert.match(
    app,
    /resetGameState:\s*\(config,\s*announce\)\s*=>\s*deps\.applyNewGameState\(config,\s*announce\)/,
  );
  assert.match(callbacks, /resetGameState\(\{[\s\S]*?unlimited:[\s\S]*?\},\s*false\);/);
  assert.doesNotMatch(app, /resetGameState:\s*resetGameState/);
});

import test from 'node:test';
import assert from 'node:assert/strict';

// Capture the message listener installed by free4talk-client.js at load time.
let messageHandler = null;
globalThis.window = {
  location: { href: 'http://localhost:6969/' },
  addEventListener: (event, handler) => {
    if (event === 'message') messageHandler = handler;
  },
  parent: null,
};
globalThis.window.parent = globalThis.window;

const { Free4TalkClient } = await import('../dist/lib/free4talk-client.js');

test('client registers hyphenated participant-list and display-mode events', () => {
  const modes = [];
  const lists = [];
  Free4TalkClient.on('display-mode', (mode) => modes.push(mode));
  Free4TalkClient.on('participant-list', (list) => lists.push(list));

  messageHandler({
    source: globalThis.window,
    origin: 'http://localhost:6969',
    data: { cmd: 'DISPLAY_MODE', data: 'MINIMIZED' },
  });
  messageHandler({
    source: globalThis.window,
    origin: 'http://localhost:6969',
    data: { cmd: 'PARTICIPANT_LIST', data: [{ id: 'a', role: 'OWNER' }] },
  });

  assert.deepEqual(modes, ['MINIMIZED']);
  assert.deepEqual(lists, [[{ id: 'a', role: 'OWNER' }]]);
});

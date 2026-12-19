import test from 'node:test';
import assert from 'node:assert/strict';

let messageHandler = null;
const parent = { postMessage: () => {} };
globalThis.window = {
  location: { href: 'http://localhost:6969/' },
  addEventListener: (event, handler) => {
    if (event === 'message') messageHandler = handler;
  },
  parent,
};

const { Free4TalkClient } = await import('../assets/free4talk-client.js');

function participantEvent(participants) {
  messageHandler({
    source: parent,
    origin: 'http://localhost:6969',
    data: { cmd: 'PARTICIPANT_LIST', data: participants },
  });
}

function applicationEvent(from, data, source = parent, origin = 'http://localhost:6969') {
  messageHandler({ source, origin, data: { cmd: 'MESSAGE', from, data } });
}

test('rejects untrusted or stale Free4Talk messages', () => {
  const received = [];
  const onMessage = (message) => received.push(message);
  Free4TalkClient.on('message', onMessage);

  applicationEvent('a', { text: 'wrong source' }, {});
  applicationEvent('a', { text: 'wrong origin' }, parent, 'https://evil.example');
  assert.deepEqual(received, []);

  participantEvent([{ id: 'a' }, { id: 'b' }]);
  applicationEvent('unknown', { text: 'unknown' });
  applicationEvent('a', { text: 'accepted before leave' });
  assert.deepEqual(received, [{ from: 'a', data: { text: 'accepted before leave' } }]);

  participantEvent([{ id: 'b' }]);
  applicationEvent('a', { text: 'left' });
  assert.deepEqual(received, [{ from: 'a', data: { text: 'accepted before leave' } }]);

  applicationEvent('b', { senderId: 'a', text: 'spoofed' });
  applicationEvent('b', { senderId: 'b', text: 'matched' });
  assert.deepEqual(received, [
    { from: 'a', data: { text: 'accepted before leave' } },
    { from: 'b', data: { senderId: 'b', text: 'matched' } },
  ]);

  Free4TalkClient.off('message', onMessage);
});

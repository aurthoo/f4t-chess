import test from 'node:test';
import assert from 'node:assert/strict';

import { createProfileIframe } from '../lib/player-identity.js';

test('createProfileIframe builds escaped name and avatar profile URLs', () => {
  const elements = [];
  globalThis.document = {
    createElement(tagName) {
      const element = {
        tagName,
        style: {},
        setAttribute(name, value) {
          this[name] = value;
        },
      };
      elements.push(element);
      return element;
    },
  };

  const name = createProfileIframe('participant & one', 'name', { fontSize: '14px' });
  const avatar = createProfileIframe('participant/one', 'avatar');

  assert.equal(elements.length, 2);
  assert.equal(
    name.src,
    'https://www.free4talk.com/external-app-client.html?type=name&id=participant+%26+one&fontSize=14px',
  );
  assert.equal(
    avatar.src,
    'https://www.free4talk.com/external-app-client.html?type=avatar&id=participant%2Fone',
  );
  assert.equal(name.sandbox, 'allow-scripts allow-same-origin');
});

test('createProfileIframe rejects unsupported types and style properties', () => {
  globalThis.document = {
    createElement() {
      return { style: {}, setAttribute() {} };
    },
  };

  assert.throws(() => createProfileIframe('p1', 'status'), /type/);
  assert.throws(
    () => createProfileIframe('p1', 'name', { position: 'absolute' }),
    /style property/,
  );
});

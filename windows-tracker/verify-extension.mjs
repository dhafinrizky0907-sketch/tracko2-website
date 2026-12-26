import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const detector = readFileSync(new URL('./extension/detector.js', import.meta.url), 'utf8');
const worker = readFileSync(new URL('./extension/worker.js', import.meta.url), 'utf8');

async function fixture(hostname, expectedEditor, expectedSend, gesture) {
  const listeners = {};
  let messages = 0;
  const button = { disabled: false, getAttribute: () => null };
  class Element {
    closest(selector) {
      return selector === expectedSend ? button : selector === expectedEditor ? this : null;
    }
  }
  vm.runInNewContext(detector, {
    Element,
    location: { hostname },
    document: {
      addEventListener: (type, handler) => { listeners[type] = handler; },
      querySelector: selector => selector === expectedSend ? button : selector === expectedEditor ? {} : null
    },
    chrome: { runtime: { sendMessage: async message => {
      assert.equal(message.kind, 'request');
      assert.deepEqual(Object.keys(message), ['kind']);
      messages++;
    } } },
    setTimeout: callback => callback()
  });
  const event = { target: new Element(), isTrusted: true };
  listeners.click({ ...event, isTrusted: false });
  listeners.keydown({ ...event, key: 'Enter', shiftKey: true });
  listeners.keydown({ ...event, key: 'Enter', isComposing: true });
  button.disabled = true;
  listeners.click(event);
  button.disabled = false;
  assert.equal(messages, 0);
  listeners[gesture]({ ...event, key: 'Enter' });
  listeners.click(event);
  assert.equal(messages, 1);
}

await fixture('chatgpt.com', '#prompt-textarea', 'button[data-testid="send-button"]', 'click');
await fixture('gemini.google.com', 'rich-textarea [contenteditable="true"]', 'button.send-button', 'keydown');

let listener;
const forwarded = [];
vm.runInNewContext(worker, {
  URL,
  chrome: {
    action: { setBadgeText() {} },
    runtime: {
      onMessage: { addListener(handler) { listener = handler; } },
      sendNativeMessage(host, payload, callback) {
        assert.equal(host, 'id.tracko2.windows');
        assert.deepEqual(Object.keys(payload), ['app']);
        forwarded.push(payload.app);
        callback({ ok: true });
      }
    }
  }
});
const respond = result => assert.equal(result.ok, true);
assert.equal(listener({ kind: 'request' }, { url: 'https://example.com/', frameId: 0 }, respond), false);
assert.equal(listener({ kind: 'request' }, { url: 'https://chatgpt.com/', frameId: 2 }, respond), false);
assert.equal(listener({ kind: 'request' }, { url: 'https://gemini.google.com/apps', frameId: 0 }, respond), false);
assert.equal(listener({ kind: 'request' }, { url: 'https://chatgpt.com/', frameId: 0 }, respond), true);
assert.equal(listener({ kind: 'request' }, { url: 'https://gemini.google.com/app/demo', frameId: 0 }, respond), true);
assert.deepEqual(forwarded, ['chatgpt', 'gemini']);
console.log('Browser click, Enter, deduplication, ignored events and native relay fixtures passed.');

import test from 'node:test';
import assert from 'node:assert/strict';

const storage = new Map();
globalThis.window = Object.assign(new EventTarget(), {
  localStorage: {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  },
});
const session = await import('../src/services/auth-session.js');
test('browser login and logout retain localStorage and auth events', async () => {
  let events = 0;
  window.addEventListener(session.AUTH_EVENT, () => events++);
  await session.initializeSession();
  await session.saveSession('browser-token');
  assert.equal(storage.get('tc.session.token'), 'browser-token');
  assert.equal(session.authHeader(), 'Bearer browser-token');
  storage.delete('tc.session.token');
  assert.equal(session.authHeader(), '', 'logout in another tab must not resurrect the memory token');
  await session.clearSession();
  assert.equal(session.authHeader(), '');
  assert.equal(storage.size, 0);
  assert.equal(events, 2);
});

test('browser retains an in-memory session when storage is unavailable', async () => {
  window.localStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
    removeItem() { throw new Error('blocked'); },
  };
  await session.saveSession('memory-token');
  assert.equal(session.authHeader(), 'Bearer memory-token');
  await session.clearSession();
  assert.equal(session.authHeader(), '');
});

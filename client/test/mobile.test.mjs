import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the actual JS adapters through Capacitor's bridge contract.
const saved = new Map();
const calls = [];
let failWrite = false;
let cancelSave = false;
globalThis.androidBridge = {};
globalThis.Capacitor = {
  PluginHeaders: [{ name: 'TenderNative', methods: ['readSession', 'writeSession', 'beginExport', 'appendExport', 'saveExport', 'discardExport'].map(name => ({ name, rtype: 'promise' })) }],
  nativePromise: async (plugin, method, options) => {
    calls.push({ method, options });
    if (method === 'readSession') return { token: 'existing-session' };
    if (method === 'writeSession' && failWrite) throw new Error('storage failed');
    if (method === 'beginExport') return { id: 'export-id' };
    if (method === 'saveExport' && cancelSave) throw new Error('Save cancelled');
    return {};
  },
};
globalThis.window = Object.assign(new EventTarget(), {
  localStorage: { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value), removeItem: key => saved.delete(key) },
});
globalThis.FileReader = class {
  async readAsDataURL(blob) {
    this.result = 'data:application/octet-stream;base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
    this.onload();
  }
};
const session = await import('../src/services/auth-session.js');
const { saveBlob } = await import('../src/mobile/download.js');

test('native session restores before use, never persists plaintext, and clears', async () => {
  saved.set('tc.session.token', 'legacy');
  await session.initializeSession();
  assert.equal(session.authHeader(), 'Bearer existing-session');
  assert.equal(saved.size, 0);
  await session.saveSession('new-token');
  assert.equal(session.getSessionToken(), 'new-token');
  assert.equal(saved.size, 0);
  await session.clearSession();
  assert.equal(session.authHeader(), '');
  assert.equal(calls.at(-1).options.token, '');
});

test('failed secure writes do not sign in; subsequent writes recover', async () => {
  failWrite = true;
  await assert.rejects(session.saveSession('secret'), /storage failed/);
  assert.equal(session.getSessionToken(), '');
  failWrite = false;
  await session.saveSession('retry');
  assert.equal(session.getSessionToken(), 'retry');
  await session.clearSession();
});

test('binary exports are chunked losslessly and cleaned after saving', async () => {
  calls.length = 0;
  const bytes = Buffer.alloc(700000);
  for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
  await saveBlob(new Blob([bytes], { type: 'application/pdf' }), 'report.pdf');
  const chunks = calls.filter(call => call.method === 'appendExport');
  assert.equal(chunks.length, 3);
  assert.deepEqual(Buffer.concat(chunks.map(call => Buffer.from(call.options.data, 'base64'))), bytes);
  assert.equal(calls.at(-2).options.filename, 'report.pdf');
  assert.equal(calls.at(-1).method, 'discardExport');
});

test('cancelled save propagates failure and still cleans private cache', async () => {
  cancelSave = true;
  await assert.rejects(saveBlob(new Blob(['data']), 'file.txt'), /Save cancelled/);
  assert.equal(calls.at(-1).method, 'discardExport');
  cancelSave = false;
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { globalKey, preparedKey, makeGlobalSettings } from './pairing.mjs';
import { storageKey } from './thread.mjs';
const a = '12345678-1234-1234-1234-123456789abc';
const b = '12345678-1234-1234-1234-123456789abd';
const origin = 'http://127.0.0.1:8789';
test('worker automatically pairs top-frame messages, isolates threads and resumes after restart', async () => {
  const originalChrome = globalThis.chrome, originalFetch = globalThis.fetch;
  const config = makeGlobalSettings(null, { enabled: true, mode: 'balanced', origin, prepareDraft: true });
  const stored = { [globalKey]: config };
  const reads = [], views = new Map();
  let listener, fail = false;
  globalThis.chrome = {
    runtime: { id: 'extension-id', onMessage: { addListener: fn => { listener = fn; } } },
    storage: { local: {
      get: async keys => Object.fromEntries(keys.filter(k => k in stored).map(k => [k, stored[k]])),
      set: async next => Object.assign(stored, next),
    } },
  };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, origin + '/progress-state');
    const channel = options.headers.Authorization.slice('Bearer '.length);
    reads.push(channel);
    if (fail) throw new Error('Relay stopped');
    return { ok: true, json: async () => views.get(channel) ?? null };
  };
  const sender = thread => ({ id: 'extension-id', frameId: 0, tab: { id: 1 }, url: 'https://chatgpt.com/c/' + thread });
  const request = (thread, overrides = {}, from = sender(thread)) => new Promise(resolve => {
    if (!listener({ type: 'snapshot', thread, busy: false, focused: true, empty: true, ...overrides }, from, resolve)) resolve(null);
  });
  try {
    await import('./background.mjs');
    const first = await request(a);
    assert.equal(first.paired, true);
    assert.equal(first.preparation.auto, true);
    assert.equal(first.snapshot, null);
    const channel = reads.at(-1);
    assert.ok(first.preparation.instruction.includes(channel));
    assert.ok(!JSON.stringify(first).includes(config.seed));
    const second = await request(b);
    assert.notEqual(first.binding, second.binding);
    assert.notEqual(channel, reads.at(-1));
    assert.equal(await request(b, {}, sender(a)), null);
    assert.equal(await request(a, {}, { ...sender(a), frameId: 1 }), null);
    assert.equal((await request(a, { busy: true })).preparation.auto, false);
    assert.equal((await request(a, { empty: false })).preparation.auto, false);
    assert.equal((await request(a, { focused: false })).preparation.auto, false);
    assert.deepEqual(await request(a, { type: 'draft-prepared', revision: second.binding }), { ok: false });
    assert.deepEqual(await request(a, { type: 'draft-prepared', revision: first.binding }), { ok: true });
    assert.equal(stored[preparedKey(a)], first.binding);
    assert.equal((await request(a)).preparation.auto, false);
    fail = true;
    const disconnected = await request(a);
    assert.equal(disconnected.error, true);
    assert.equal(disconnected.preparation.auto, false);
    fail = false;
    assert.equal((await request(a)).binding, first.binding);
    views.set(channel, { turnId: 'turn12345', status: 'running', elapsed: 1, tasks: [] });
    assert.equal((await request(a)).snapshot.turnId, 'turn12345');
    assert.equal((await request(b)).snapshot, null);
    stored[storageKey(b)] = { disabled: true };
    const before = reads.length;
    assert.deepEqual(await request(b), { paired: false, disabled: true });
    stored[globalKey] = { ...config, mode: 'eco' };
    assert.equal((await request(a)).mode, 'eco');
    assert.equal(reads.length, before);
  } finally {
    if (originalChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = originalChrome;
    globalThis.fetch = originalFetch;
  }
});

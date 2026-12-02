import test from 'node:test';
import assert from 'node:assert/strict';
import { globalKey, preparedKey, makeGlobalSettings } from './pairing.mjs';
import { storageKey } from './thread.mjs';
import { aliasKey, pendingKey } from './session-flow.mjs';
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
    assert.equal((await request(b)).disabled, true);
    stored[globalKey] = { ...config, mode: 'eco' };
    assert.equal((await request(a)).mode, 'eco');
    assert.equal(reads.length, before);
  } finally {
    if (originalChrome === undefined) delete globalThis.chrome;
    else globalThis.chrome = originalChrome;
    globalThis.fetch = originalFetch;
  }
});

test('new chat can prepare a channel, then claim it only in its own tab', async () => {
  const originalChrome = globalThis.chrome, originalFetch = globalThis.fetch;
  const config = makeGlobalSettings(null, { enabled: true, mode: 'balanced', origin, prepareDraft: true, attachDraft: true });
  const local = { [globalKey]: config }, session = {};
  function storage(data) {
    return {
      get: async keys => Object.fromEntries((Array.isArray(keys) ? keys : [keys]).filter(k => k in data).map(k => [k, data[k]])),
      set: async next => Object.assign(data, next),
      remove: async key => { delete data[key]; },
    };
  }
  const views = new Map();
  let listener;
  globalThis.chrome = { runtime: { id: 'extension-id', onMessage: { addListener: fn => { listener = fn; } } },
    storage: { local: storage(local), session: storage(session) } };
  globalThis.fetch = async (url, options) => ({ ok: true, json: async () => views.get(options.headers.Authorization.slice('Bearer '.length)) ?? null });
  const draft = 'draft:32345678-1234-1234-1234-123456789abc';
  const other = 'draft:32345678-1234-1234-1234-123456789abd';
  const home = 'https://chatgpt.com/';
  const send = (thread, url, tab, extra = {}) => new Promise(resolve => {
    const sender = { id: 'extension-id', frameId: 0, tab: { id: tab, url }, url };
    if (!listener({ type: 'snapshot', thread, busy: false, focused: true, empty: false, ...extra }, sender, resolve)) resolve(null);
  });
  try {
    await import('./background.mjs?new-chat-regression');
    const first = await send(draft, home, 1);
    const second = await send(other, home, 2);
    assert.ok(first.paired && first.preparation.auto && first.preparation.attach);
    assert.notEqual(first.binding, second.binding);
    assert.equal(await send(draft, home + '?temporary-chat=true', 1), null);
    assert.equal(session[pendingKey(1)].draft, draft);
    const claim = { type: 'claim-draft', draft, revision: first.binding };
    assert.equal((await send(a, home + 'c/' + a, 2, claim)).ok, false);
    local[storageKey(b)] = { disabled: true };
    assert.equal((await send(b, home + 'c/' + b, 1, claim)).ok, false);
    assert.equal((await send(a, home + 'c/' + a, 1, { ...claim, revision: second.binding })).ok, false);
    assert.equal((await send(a, home + 'c/' + a, 1, claim)).ok, true);
    assert.equal(local[aliasKey(a)], draft);
    assert.equal(local[preparedKey(a)], first.binding);
    assert.equal(session[pendingKey(1)], undefined);
    const channel = first.binding.split(':').at(-1);
    views.set(channel, { turnId: 'new-turn-123', status: 'running', elapsed: 2, tasks: [] });
    const bound = await send(a, home + 'c/' + a, 1);
    assert.equal(bound.binding, first.binding);
    assert.equal(bound.snapshot.turnId, 'new-turn-123');
    assert.equal(bound.preparation.auto, false);
    assert.equal((await send(other, home, 2)).snapshot, null);
  } finally {
    if (originalChrome === undefined) delete globalThis.chrome; else globalThis.chrome = originalChrome;
    globalThis.fetch = originalFetch;
  }
});

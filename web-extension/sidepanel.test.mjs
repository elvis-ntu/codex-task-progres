import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPanelModel, readPairSnapshot } from './sidepanel-model.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const done = { turnId: 'first-turn', status: 'ended', elapsed: 10, tasks: [
  { title: 'Verified', status: 'completed', count: { done: 1, total: 1 }, seconds: 9 },
], completed: 1, hasUnknown: false, percent: 100 };

test('native sidebar, not a popup or a page-mounted progress card', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.equal(manifest.side_panel.default_path, 'popup.html');
  assert.equal(manifest.action.default_popup, undefined);
  assert.doesNotMatch(read('content.js'), /createDock|mountComposerProgress|\.before\(/);
  assert.match(read('background.mjs'), /openPanelOnActionClick: true/);
  assert.match(read('popup.mjs'), /mountComposerProgress\(byId\('anchor'\)/);
  assert.match(read('build.mjs'), /sidepanel-model\.mjs/);
});

test('Eco never fetches progress; relay reads only paired origin and never follows redirects', async () => {
  let calls = 0;
  const pair = { mode: 'balanced', origin: 'http://127.0.0.1:8789', channel: 'a'.repeat(64) };
  const fetcher = async (url, options) => {
    calls++;
    assert.equal(url, pair.origin + '/progress-state');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.Authorization, 'Bearer ' + pair.channel);
    return { ok: true, json: async () => done };
  };
  assert.equal((await readPairSnapshot({ mode: 'eco' }, fetcher)).snapshot, null);
  assert.equal((await readPairSnapshot({ ...pair, origin: 'https://example.com/path' }, fetcher)).error, true);
  assert.equal(calls, 0);
  assert.deepEqual((await readPairSnapshot(pair, fetcher)).snapshot, done);
  assert.equal(calls, 1);
  assert.equal((await readPairSnapshot(pair, async () => ({ ok: true, json: async () => ({ tasks: [] }) }))).error, true);
});

test('retain final report, mark disconnect, suppress stale turn and reset on thread switch', () => {
  const model = createPanelModel();
  assert.deepEqual(model.update({ snapshot: done, busy: false, mode: 'balanced', now: 1000 }), done);
  assert.equal(model.update({ error: true, busy: false, mode: 'balanced', now: 2000 }).status, 'unavailable');
  const waiting = model.update({ snapshot: done, busy: true, mode: 'balanced', now: 3000 });
  assert.equal(waiting.status, 'running');
  assert.equal(waiting.percent, null);
  assert.deepEqual(waiting.tasks, []);
  const next = { ...done, turnId: 'next-turn', status: 'running', completed: 0, percent: 0, tasks: [{ title: 'New', status: 'pending' }] };
  assert.deepEqual(model.update({ snapshot: next, busy: true, mode: 'balanced', now: 4000 }), next);
  model.reset();
  assert.equal(model.update({ snapshot: null, busy: false, mode: 'balanced', now: 5000 }), null);
  assert.deepEqual(model.update({ error: true, busy: false, mode: 'balanced', now: 6000 }).tasks, []);
});

test('Eco timer stops only on a real observation and never guesses counts', () => {
  const model = createPanelModel();
  model.update({ busy: true, mode: 'eco', now: 1000 });
  assert.equal(model.update({ busy: null, mode: 'eco', now: 2000 }).elapsed, 1);
  const stopped = model.update({ busy: false, mode: 'eco', now: 4000 });
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.elapsed, 3);
  assert.equal(stopped.percent, null);
  assert.equal(model.update({ busy: false, mode: 'eco', now: 9000 }).elapsed, 3);
});

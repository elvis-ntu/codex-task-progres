import assert from 'node:assert/strict';
import test from 'node:test';
import { createProgressStore } from './live-state.mjs';
import { createViewToken } from './mobile-access.mjs';
const token = 'a'.repeat(64);
const other = 'b'.repeat(64);
const begin = turnId => ({ turnId, sequence: 0, status: 'running', tasks: [] });
const update = (turnId, sequence, status, tasks) => ({ turnId, sequence, status, tasks });
const task = (title, status, count) => ({ title, status, ...(count ? { count } : {}) });

test('paired turns have independent clocks, verified counts, and a retained final snapshot', () => {
  let now = 1000;
  const store = createProgressStore({ clock: () => now });
  assert.equal(store.read(token), null);
  store.report(token, begin('turn-0001'));
  now = 4000;
  assert.deepEqual(store.read(token), { turnId: 'turn-0001', status: 'running', elapsed: 3, tasks: [], completed: 0, hasUnknown: false, percent: null });
  store.report(token, update('turn-0001', 1, 'running', [task('Verify', 'in_progress', { done: 1, total: 3 }), task('Publish', 'pending')]));
  now = 6000;
  assert.equal(store.read(token).percent, 17);
  assert.equal(store.read(token).tasks[0].seconds, 2);
  assert.equal(store.read(other), null);
  store.report(token, update('turn-0001', 2, 'ended', [task('Verify', 'completed', { done: 3, total: 3 }), task('Publish', 'pending')]));
  now = 9000;
  assert.equal(store.read(token).elapsed, 5);
  assert.equal(store.read(token).percent, 50);
  assert.equal(store.read(token).tasks[0].seconds, 2);
  store.report(token, begin('turn-0002'));
  assert.equal(store.read(token).tasks.length, 0);
  assert.equal(store.read(token).elapsed, 0);
  assert.throws(() => store.report(token, begin('turn-0001')), /retired/);
});

test('unknown totals and interruptions do not manufacture completion', () => {
  const store = createProgressStore();
  store.report(token, begin('turn-0001'));
  store.report(token, update('turn-0001', 1, 'running', [task('Unknown', 'in_progress')]));
  assert.equal(store.read(token).hasUnknown, true);
  assert.equal(store.read(token).percent, null);
  store.report(token, update('turn-0001', 2, 'running', [task('Known', 'in_progress', { done: 100, total: 100 })]));
  assert.equal(store.read(token).percent, 99);
  store.report(token, update('turn-0001', 3, 'interrupted', [task('Known', 'in_progress', { done: 100, total: 100 })]));
  assert.equal(store.read(token).percent, 99);
  assert.equal(store.read(token).status, 'interrupted');
  assert.throws(() => store.report(token, update('turn-0001', 4, 'running', [])), /ended/);
});

test('invalid, stale, duplicate and expired data cannot overwrite live progress', () => {
  let now = 0;
  const store = createProgressStore({ clock: () => now, ttlMs: 1000, maxChannels: 1 });
  assert.throws(() => store.report('short', begin('turn-0001')), /channel/);
  assert.throws(() => store.report(token, update('turn-0001', 1, 'running', [])), /begin/);
  store.report(token, begin('turn-0001'));
  assert.throws(() => store.report(other, begin('turn-0002')), /capacity/);
  assert.throws(() => store.report(token, update('turn-0001', 1, 'running', [task('Bad', 'completed', { done: 0, total: 1 })])), /count/);
  assert.throws(() => store.report(token, update('turn-0001', 1, 'running', [task('Duplicate', 'pending'), task('Duplicate', 'pending')])), /duplicate/);
  store.report(token, update('turn-0001', 1, 'running', [task('Good', 'completed')]));
  assert.equal(store.read(token).percent, 100);
  assert.throws(() => store.report(token, update('turn-0001', 1, 'running', [])), /sequence/);
  assert.equal(store.read(token).percent, 100);
  now = 1001;
  assert.equal(store.read(token), null);
  store.report(other, begin('turn-0002'));
  assert.equal(store.read(other).status, 'running');
});

test('one initial report, delta updates and final empty delta retain ordered tasks and measured time', () => {
  let now = 0;
  const store = createProgressStore({ clock: () => now });
  const first = 'turn-delta-1';
  store.report(token, update(first, 0, 'running', [task('Scan', 'in_progress', { done: 0, total: 2 }), task('Verify', 'pending')]));
  now = 2000;
  store.report(token, { ...update(first, 1, 'running', [task('Scan', 'completed', { done: 2, total: 2 }), task('Verify', 'in_progress', { done: 1, total: 4 })]), patch: true });
  now = 5000;
  const partial = store.report(token, { ...update(first, 2, 'running', [task('Verify', 'in_progress', { done: 3, total: 4 })]), patch: true });
  assert.deepEqual(partial.tasks.map(t => t.title), ['Scan', 'Verify']);
  assert.equal(partial.tasks[0].seconds, 2);
  assert.equal(partial.tasks[1].seconds, 3);
  assert.equal(partial.percent, 88);
  now = 6000;
  store.report(token, { ...update(first, 3, 'running', [task('Verify', 'completed', { done: 4, total: 4 })]), patch: true });
  const end = store.report(token, { ...update(first, 4, 'ended', []), patch: true });
  assert.equal(end.percent, 100);
  assert.equal(end.tasks.length, 2);
  now = 9000;
  assert.deepEqual(store.read(token), end);
  assert.deepEqual(store.report(token, begin('turn-delta-2')).tasks, []);
});

test('legacy full snapshots still replace; oversized and invalid deltas are atomic', () => {
  const store = createProgressStore();
  const first = 'turn-delta-1';
  store.report(token, update(first, 0, 'running', [task('A', 'pending'), task('B', 'pending')]));
  assert.throws(() => store.report(token, { ...update(first, 1, 'running', Array.from({ length: 49 }, (_, i) => task('New ' + i, 'pending'))), patch: true }), /Too many tasks/);
  assert.throws(() => store.report(token, { ...update(first, 1, 'running', []), patch: 'yes' }), /Invalid report/);
  assert.deepEqual(store.read(token).tasks.map(t => t.title), ['A', 'B']);
  store.report(token, update(first, 1, 'running', [task('B', 'in_progress')]));
  assert.deepEqual(store.read(token).tasks.map(t => t.title), ['B']);
  assert.equal(store.read(token).percent, null);
  store.report(token, { ...update(first, 2, 'interrupted', []), patch: true });
  assert.equal(store.read(token).status, 'interrupted');
  assert.equal(store.read(token).percent, null);
});

test('mobile view capabilities read only their paired channel and expire with its state', () => {
  let now = 0;
  const store = createProgressStore({ clock: () => now, ttlMs: 1000 });
  const view = createViewToken(token);
  const otherView = createViewToken(other);
  assert.match(view, /^[0-9a-f]{64}$/);
  assert.notEqual(view, token);
  assert.notEqual(view, otherView);
  assert.equal(createViewToken(token), view);
  assert.throws(() => createViewToken('invalid'), /channel/);
  assert.throws(() => store.readView('invalid'), /view/i);
  assert.equal(store.readView(view), null);

  store.report(token, update('turn-view-1', 0, 'running', [task('Private task', 'in_progress')]));
  assert.deepEqual(store.readView(view), store.read(token));
  assert.equal(store.readView(otherView), null);
  assert.equal(store.readView(token), null, 'reporting keys are not accepted by the read-only endpoint');
  assert.equal(store.read(view), null, 'view tokens are not aliases for reporting keys');
  assert.throws(() => store.report(view, begin('turn-forged')), /read-only/i);
  assert.equal(store.read(token).turnId, 'turn-view-1');

  now = 500;
  store.report(token, update('turn-view-1', 1, 'ended', [task('Private task', 'completed')]));
  const final = store.readView(view);
  now = 1200;
  assert.deepEqual(store.readView(view), final);
  now = 1500;
  assert.equal(store.readView(view), null, 'viewer polling must not extend the report TTL');
  assert.equal(store.read(token), null);
  store.report(token, begin('turn-view-2'));
  assert.equal(store.readView(view).turnId, 'turn-view-2');
});

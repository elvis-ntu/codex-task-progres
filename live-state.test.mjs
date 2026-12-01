import assert from 'node:assert/strict';
import test from 'node:test';
import { createProgressStore } from './live-state.mjs';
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

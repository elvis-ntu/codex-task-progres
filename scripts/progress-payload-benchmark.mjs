import assert from 'node:assert/strict';
import { createProgressStore } from '../live-state.mjs';
import { Buffer } from 'node:buffer';

// Deterministic workload: 10 tasks, 5 verified units each. No real account data or model calls.
const channel = 'a'.repeat(64);
const turnId = 'bench-turn-01';
const initial = Array.from({ length: 10 }, (_, i) => ({ title: 'Validate module ' + (i + 1), status: i === 0 ? 'in_progress' : 'pending', count: { done: 0, total: 5 } }));
function trace(detailed) {
  let tasks = structuredClone(initial);
  const events = [{ status: 'running', tasks: structuredClone(tasks), changes: structuredClone(tasks) }];
  for (let i = 0; i < tasks.length; i++) {
    for (let done = 1; done <= 5; done++) {
      tasks[i] = { ...tasks[i], status: done === 5 ? 'completed' : 'in_progress', count: { done, total: 5 } };
      const changed = [tasks[i]];
      if (done === 5 && tasks[i + 1]) {
        tasks[i + 1] = { ...tasks[i + 1], status: 'in_progress' };
        changed.push(tasks[i + 1]);
      }
      if (detailed || done === 5) events.push({ status: 'running', tasks: structuredClone(tasks), changes: structuredClone(changed) });
    }
  }
  events.push({ status: 'ended', tasks: structuredClone(tasks), changes: [] });
  return events;
}
function payloads(events, delta) {
  return events.map((event, sequence) => ({ channel, turnId, sequence, status: event.status,
    ...(delta ? { patch: true } : {}), tasks: delta ? event.changes : event.tasks }));
}
function summary(requests) {
  const bytes = requests.reduce((n, request) => n + Buffer.byteLength(JSON.stringify(request)), 0);
  return { reports: requests.length, payloadBytes: bytes };
}
const detailed = trace(true), balanced = trace(false);
const legacy = payloads(detailed, false);
// The old protocol requires an extra empty initialization call.
legacy.unshift({ channel, turnId, sequence: 0, status: 'running', tasks: [] });
legacy.forEach((request, i) => { request.sequence = i; });
const detailedDelta = payloads(detailed, true), balancedDelta = payloads(balanced, true);
// Verify equal final state and counts, independent of the number of interim reports.
for (const list of [legacy, detailedDelta, balancedDelta]) {
  const store = createProgressStore({ clock: () => 0 });
  for (const { channel: key, ...request } of list) store.report(key, request);
  const final = store.read(channel);
  assert.equal(final.percent, 100);
  assert.equal(final.completed, 10);
  assert.equal(final.status, 'ended');
}
const data = { legacyFull: summary(legacy), detailedDelta: summary(detailedDelta), balancedDelta: summary(balancedDelta), eco: summary([]) };
assert.ok(data.detailedDelta.payloadBytes < data.legacyFull.payloadBytes);
assert.ok(data.balancedDelta.payloadBytes < data.detailedDelta.payloadBytes);
if (process.argv.includes('--json')) console.log(JSON.stringify({ summary: data, requests: { legacyFull: legacy, detailedDelta, balancedDelta, eco: [] } }));
else { console.table(data); console.log('Bytes of compact tool arguments, NOT model tokens or subscription usage. Tool schemas, results, caching, and repeated context are excluded.'); }

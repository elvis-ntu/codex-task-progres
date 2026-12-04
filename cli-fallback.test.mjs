import { PRODUCT_VERSION } from './product-version.mjs';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// Replay the documented Codex 0.172.0 durable MCP completion events through the actual stdio provider.
// No model calls, real conversation logs, network access, or user configuration are needed.
const provider = fileURLToPath(new URL('./statusline.mjs', import.meta.url));
const thread = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const turn = '11111111-1111-1111-1111-111111111111';
const next = '22222222-2222-2222-2222-222222222222';
const initial = [{ title: 'Check files', status: 'in_progress', count: { done: 0, total: 2 } }, { title: 'Verify', status: 'pending' }];
const ok = { content: [{ type: 'text', text: 'OK' }] };
function card(tasks) {
  const completed = tasks.filter(task => task.status === 'completed').length;
  return { content: [{ type: 'text', text: 'Tasks ' + completed + '/' + tasks.length }],
    structuredContent: { rows: tasks.map(task => ({ ...task })), completed } };
}
function event(payload) { return { type: 'event_msg', timestamp: new Date().toISOString(), payload }; }
function item(tool, args, result = ok, server = 'task-progress', turnId = turn, status = 'completed') {
  return event({ type: 'item_completed', thread_id: thread, turn_id: turnId,
    item: { type: 'McpToolCall', id: 'call', server, tool, arguments: args, status, result } });
}
function legacy(tool, args, result = { Ok: ok }) {
  return event({ type: 'mcp_tool_call_end', turn_id: turn, call_id: 'legacy',
    invocation: { server: 'task-progress', tool, arguments: args }, result });
}
function leaves(node) {
  if (typeof node === 'string') return node;
  return node?.children?.map(leaves).join('') ?? '';
}
async function setup(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ctp-fallback-'));
  const folder = path.join(home, 'sessions');
  fs.mkdirSync(folder);
  const file = path.join(folder, 'rollout-test-' + thread + '.jsonl');
  const append = (...events) => fs.appendFileSync(file, events.map(e => JSON.stringify(e)).join('\n') + '\n');
  append(event({ type: 'turn_started', turn_id: turn }));
  const child = spawn(process.execPath, [provider], { env: { ...process.env, CODEX_HOME: home }, stdio: ['pipe', 'pipe', 'pipe'] });
  const rl = createInterface({ input: child.stdout });
  const iterator = rl[Symbol.asyncIterator]();
  let id = 0;
  t.after(async () => { rl.close(); child.stdin.end(); if (child.exitCode === null) { const exit = once(child, 'exit'); child.kill(); await exit; } fs.rmSync(home, { recursive: true, force: true }); });
  async function request(method, params = {}) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const line = await iterator.next();
    assert.equal(line.done, false, 'Provider closed before responding');
    const data = JSON.parse(line.value);
    assert.equal(data.id, id);
    assert.ok(!data.error, JSON.stringify(data.error));
    return data.result;
  }
  async function read(agent = 'working', tid = thread) {
    const r = await request('resources/read', { uri: 'ui://codex-task-progress/footer', _meta: { 'com.openai/codex-statusline-state': { thread: { id: tid, agent: { state: agent } } } } });
    return leaves(JSON.parse(r.contents[0].text)).replaceAll('\u00a0', ' ');
  }
  async function waitFor(pattern, agent = 'working') {
    let value;
    for (let i = 0; i < 12; i++) {
      value = await read(agent);
      if (pattern.test(value)) return value;
      await delay(40);
    }
    assert.match(value, pattern);
  }
  assert.equal((await request('initialize')).serverInfo.version, PRODUCT_VERSION);
  return { append, request, read, waitFor };
}

test('successful app snapshot appears in the footer even with no update_plan tool', { timeout: 6000 }, async t => {
  const c = await setup(t);
  assert.doesNotMatch(await c.read(), /Tasks/);
  c.append(item('task_progress_show_task_progress', { tasks: initial }, card(initial), 'codex_apps'));
  const first = await c.waitFor(/Tasks 0\/2.*0%/s);
  assert.match(first, /Check files/);
  assert.match(first, /╱{14}/);
  const completed = initial.map(task => ({ ...task, status: 'completed', ...(task.count ? { count: { done: 2, total: 2 } } : {}) }));
  c.append(item('task_progress_show_task_progress', { tasks: completed }, card(completed), 'codex_apps'), event({ type: 'turn_complete', turn_id: turn }));
  const final = await c.waitFor(/Turn ended.*Tasks 2\/2.*100%/s, 'ready');
  assert.match(final, /█{14}/);
});

test('local MCP fallback is discoverable and retained; only successful reports affect the current thread', { timeout: 6000 }, async t => {
  const c = await setup(t);
  const { tools } = await c.request('tools/list');
  assert.ok(tools.some(tool => tool.name === 'set_tasks'), 'Missing local fallback tool');
  const args = { reset: true, tasks: initial };
  assert.equal((await c.request('tools/call', { name: 'set_tasks', arguments: args })).isError ?? false, false);
  assert.equal((await c.request('tools/call', { name: 'set_tasks', arguments: { tasks: [{ title: 'Bad', status: 'completed', count: { done: 0, total: 2 } }] } })).isError, true);
  assert.doesNotMatch(await c.read(), /Tasks/);
  c.append(item('set_tasks', args, { isError: true, content: [] }), item('set_tasks', args, ok, 'wrong-server'));
  assert.doesNotMatch(await c.read(), /Tasks/);
  c.append(item('set_tasks', args));
  await c.waitFor(/Tasks 0\/2.*0%/s);
  c.append(legacy('set_tasks', { tasks: [{ title: 'Check files', status: 'completed', count: { done: 2, total: 2 } }, { title: 'Verify', status: 'in_progress', count: { done: 1, total: 2 } }] }));
  await c.waitFor(/Tasks 1\/2.*75%/s);
  c.append(item('set_tasks', { tasks: [{ title: 'Verify', status: 'completed', count: { done: 1, total: 2 } }] }), item('set_tasks', { tasks: [{ title: 'Verify', status: 'completed' }] }, ok, 'task-progress', next));
  assert.match(await c.read(), /Tasks 1\/2.*75%/s);
  c.append(item('set_tasks', { tasks: [{ title: 'Verify', status: 'completed', count: { done: 2, total: 2 } }] }), event({ type: 'turn_complete', turn_id: turn }));
  await c.waitFor(/Turn ended.*Tasks 2\/2.*100%/s, 'ready');
  assert.doesNotMatch(await c.read('ready', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), /Tasks/);
  c.append(event({ type: 'turn_started', turn_id: next }));
  await c.waitFor(/^Working [^·]*$/);
});


test('unknown counts remain unknown, malformed reports are ignored, and cards do not replace a native plan', { timeout: 6000 }, async t => {
  const c = await setup(t);
  c.append(item('set_tasks', { reset: true, tasks: [{ title: 'Explore', status: 'in_progress' }] }));
  const unknown = await c.waitFor(/Tasks 0\/1.*Explore/s);
  assert.doesNotMatch(unknown, /[%█╱]/);
  c.append(event({ type: 'plan_update', plan: [{ step: 'Native [1/2]', status: 'in_progress' }] }));
  await c.waitFor(/Tasks 0\/1.*50%.*Native/s);
  c.append(item('task_progress_show_task_progress', { tasks: initial }, card(initial), 'codex_apps'));
  c.append(item('show_task_progress', { tasks: initial }, { content: {}, structuredContent: {} }, 'codex_apps'));
  assert.match(await c.read(), /Tasks 0\/1.*50%.*Native/s);
  c.append(event({ type: 'turn_aborted', turn_id: turn }));
  await c.waitFor(/Interrupted.*Tasks 0\/1.*50%/s, 'ready');
});

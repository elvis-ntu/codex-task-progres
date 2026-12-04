import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseReport, readEvent, summarize } from './progress.mjs';
import { PRODUCT_VERSION } from './product-version.mjs';

const start = Date.parse('2026-11-30T00:00:00Z');
const turn = '11111111-1111-1111-1111-111111111111';
const secondTurn = '22222222-2222-2222-2222-222222222222';
function event(type, payload, after = 0) {
  return { type, timestamp: new Date(start + after * 1000).toISOString(), payload };
}

test('reports require real counts and preserve Traditional Chinese task names', () => {
  assert.throws(() => parseReport(['in_progress', '測試']), /valid done\/total/);
  assert.throws(() => parseReport(['in_progress', '測試', '3/2']), /valid done\/total/);
  assert.throws(() => parseReport(['completed', '測試', '2/3']), /all counted units verified/);
  assert.throws(() => parseReport(['completed', '測試', '0/0']), /valid done\/total/);
  assert.deepEqual(parseReport(['in_progress', '測試', '2/3', 'pending', '發布']).steps[0], {
    title: '測試', status: 'in_progress', count: { done: 2, total: 3 },
  });
});

test('only a successful native plan call updates rollout progress', () => {
  const state = {};
  readEvent(state, event('event_msg', { type: 'task_started', turn_id: turn }));
  const update = (id, steps) => event('response_item', {
    type: 'function_call', name: 'update_plan', call_id: id, arguments: JSON.stringify({ plan: steps }),
  }, 1);
  readEvent(state, update('good', [{ step: 'Verify [1/2]', status: 'in_progress' }]));
  assert.deepEqual(summarize(state.turn).tasks, []);
  readEvent(state, event('response_item', { type: 'function_call_output', call_id: 'good', output: 'Plan updated' }, 2));
  assert.equal(summarize(state.turn).percent, 50);
  readEvent(state, update('bad', [{ step: 'Verify [2/2]', status: 'completed' }]));
  readEvent(state, event('response_item', { type: 'function_call_output', call_id: 'bad', output: 'Plan rejected' }, 4));
  assert.equal(summarize(state.turn).percent, 50);
});

test('a partial task and rounded averages cannot produce overall 100 percent', () => {
  const state = {};
  readEvent(state, event('event_msg', { type: 'task_started', turn_id: turn }));
  const plan = Array.from({ length: 200 }, (_, index) => ({ step: 'Check ' + index, status: 'completed' }));
  plan.push({ step: 'Last check [1/2]', status: 'completed' });
  readEvent(state, event('event_msg', { type: 'plan_update', plan }, 1));
  let view = summarize(state.turn);
  assert.equal(view.completed, 200);
  assert.equal(view.tasks.at(-1).status, 'in_progress');
  assert.equal(view.percent, 99);
  plan[200] = { step: 'Last check', status: 'in_progress' };
  readEvent(state, event('event_msg', { type: 'plan_update', plan }, 2));
  view = summarize(state.turn);
  assert.equal(view.hasUnknown, true);
  assert.equal(view.percent, 99);
  plan[200] = { step: 'Last check [2/2]', status: 'completed' };
  readEvent(state, event('event_msg', { type: 'plan_update', plan }, 3));
  assert.equal(summarize(state.turn).percent, 100);
});

test('native snapshots time work, omit unknown fractions and clear on a new turn', () => {
  const state = {};
  readEvent(state, event('event_msg', { type: 'task_started', turn_id: turn }));
  readEvent(state, event('event_msg', { type: 'plan_update', plan: [
    { step: 'First [1/3]', status: 'inProgress' }, { step: 'Second', status: 'pending' },
  ] }, 2));
  assert.equal(summarize(state.turn, start + 4000).percent, 17);

  readEvent(state, event('event_msg', { type: 'plan_update', plan: [
    { step: 'First', status: 'completed' }, { step: 'Second', status: 'in_progress' },
  ] }, 12));
  const report = summarize(state.turn, start + 15000);
  assert.equal(report.tasks[0].seconds, 10);
  assert.equal(report.tasks[1].percent, null);
  assert.equal(report.hasUnknown, true);
  assert.equal(report.eta, 10);

  readEvent(state, event('event_msg', { type: 'turn_aborted', turn_id: turn }, 16));
  assert.equal(summarize(state.turn).elapsed, 16);
  assert.equal(summarize(state.turn).status, 'interrupted');
  readEvent(state, event('event_msg', { type: 'turn_started', turn_id: secondTurn }, 20));
  assert.deepEqual(summarize(state.turn).tasks, []);
});

test('the snapshot command reads complete UTF-8 transcript lines and ignores unfinished lines', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-progress-test-'));
  try {
    const sessionsPath = path.join(temp, 'sessions', '2026', '11', '30');
    fs.mkdirSync(sessionsPath, { recursive: true });
    const thread = '33333333-3333-3333-3333-333333333333';
    const events = [
      event('session_meta', { cwd: path.join(temp, '研究') }),
      event('event_msg', { type: 'task_started', turn_id: turn }),
      event('event_msg', { type: 'item_completed', turn_id: turn, item: {
        type: 'mcp_tool_call', tool: 'update_plan', status: 'completed',
        arguments: { plan: [{ step: '檢查 [1/4]', status: 'in_progress' }] },
      } }, 2),
    ];
    const unfinished = event('event_msg', { type: 'task_complete', turn_id: turn }, 4);
    fs.writeFileSync(path.join(sessionsPath, `rollout-2026-11-30T00-00-00-${thread}.jsonl`),
      `${events.map(value => JSON.stringify(value)).join('\n')}\n${JSON.stringify(unfinished)}`);
    const runner = fileURLToPath(new URL('./progress.mjs', import.meta.url));
    const run = spawnSync(process.execPath, [runner, 'snapshot', thread], {
      env: { ...process.env, CODEX_HOME: temp }, encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr);
    const [view] = JSON.parse(run.stdout);
    assert.equal(view.project, '研究');
    assert.equal(view.status, 'running');
    assert.equal(view.percent, 25);
    assert.equal(view.tasks[0].title, '檢查');
  } finally {
    const resolved = fs.realpathSync(temp);
    assert.equal(path.dirname(resolved), fs.realpathSync(os.tmpdir()));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});

const provider = fileURLToPath(new URL('./statusline.mjs', import.meta.url));
const uri = 'ui://codex-task-progress/footer';
const thread = '33333333-3333-3333-3333-333333333333';
const other = '44444444-4444-4444-4444-444444444444';

function footerText(node) {
  return typeof node === 'string' ? node : node?.children.map(footerText).join('').replaceAll('\u00a0', ' ') ?? '';
}

async function fixture(t, layout = '') {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-progress-test-'));
  const sessions = path.join(temp, 'sessions');
  fs.mkdirSync(sessions);
  // The explicit reporter and footer must read the same .reports directory.
  for (const name of ['statusline.mjs', 'statusline-metadata.mjs', 'progress.mjs', 'progress-theme.mjs', 'progress-math.mjs', 'product-version.mjs', 'package.json']) {
    fs.copyFileSync(path.join(path.dirname(provider), name), path.join(temp, name));
  }
  const env = { ...process.env, CODEX_HOME: temp, CODEX_THREAD_ID: thread, CODEX_TASK_PROGRESS_LAYOUT: layout };
  const server = spawn(process.execPath, [path.join(temp, 'statusline.mjs')], { env, windowsHide: true });
  const closed = once(server, 'close');
  const output = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  let stderr = '';
  server.stderr.setEncoding('utf8').on('data', data => { stderr += data; });
  t.after(async () => {
    server.stdin.end();
    const [code] = await closed;
    const resolved = fs.realpathSync(temp);
    assert.equal(path.dirname(resolved), fs.realpathSync(os.tmpdir()));
    fs.rmSync(resolved, { recursive: true, force: true });
    assert.equal(code, 0, stderr);
    assert.equal(stderr, '');
  });

  let id = 0;
  async function request(method, params) {
    const requestId = ++id;
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n');
    const { value } = await output.next();
    const reply = JSON.parse(value);
    assert.equal(reply.id, requestId);
    assert.ok(reply.result, JSON.stringify(reply.error));
    return reply.result;
  }
  return {
    request,
    async read(state, threadId = thread) {
      const result = await request('resources/read', {
        uri, _meta: { 'com.openai/codex-statusline-state': { thread: { id: threadId, agent: { state } } } },
      });
      assert.deepEqual(result.contents.map(({ uri, mimeType }) => ({ uri, mimeType })), [
        { uri, mimeType: 'application/json' },
      ]);
      return JSON.parse(result.contents[0].text);
    },
    append(payload, time, id = thread) {
      const line = { type: 'event_msg', timestamp: new Date(time).toISOString(), payload };
      fs.appendFileSync(path.join(sessions, 'rollout-test-' + id + '.jsonl'), JSON.stringify(line) + '\n');
    },
    report(...args) {
      const result = spawnSync(process.execPath, [path.join(temp, 'progress.mjs'), 'report', ...args], { env });
      assert.equal(result.status, 0, result.stderr.toString());
    },
  };
}

test('MCP discovery and timer work before any local event and remain scoped to the displayed thread', { timeout: 8000 }, async t => {
  const cli = await fixture(t);
  const info = await cli.request('initialize');
  assert.equal(info.protocolVersion, '2025-06-18');
  assert.equal(info.serverInfo.version, PRODUCT_VERSION);
  const { tools } = await cli.request('tools/list');
  assert.deepEqual(tools[0]._meta['openai/ui'].entrypoints, [{ type: 'statusline', resourceUri: uri }]);
  assert.equal(await cli.read('ready'), null);
  assert.equal(await cli.read('working', 'bad-id'), null);
  assert.equal(footerText(await cli.read('thinking')), 'Working 0s');
  await delay(1050);
  assert.match(footerText(await cli.read('waiting')), /^Waiting [1-9]\d*s$/);
  assert.equal(await cli.read('ready', other), null);
  const last = footerText(await cli.read('ready'));
  assert.match(last, /^Turn stopped [1-9]\d*s$/);
  assert.equal(footerText(await cli.read('ready')), last);
  assert.equal(footerText(await cli.read('working')), 'Working 0s');
});

test('the footer retains reported work with a frozen timer and clears it on the next turn', { timeout: 10000 }, async t => {
  const cli = await fixture(t);
  const started = Date.now() - 10000;
  cli.append({ type: 'task_started', turn_id: turn }, started);
  const noTasks = footerText(await cli.read('working'));
  assert.match(noTasks, /^Working \d+s$/);

  cli.report('completed', 'Setup', '1/1', 'in_progress', '驗證結果', '2/5', 'pending', 'Review');
  const tree = await cli.read('working');
  const [summary, ...details] = footerText(tree).split('\n');
  assert.match(summary, /^Working \d+s · Tasks 1\/3 · 47% · ● 驗證結果 2\/5 \d+s · █+╱+$/);
  assert.match(details[0], /^✓ Setup 1\/1 · 100% · █{14}$/);
  assert.match(details[1], /^● 驗證結果 2\/5 \d+s · 40% · █+╱+$/);
  assert.match(details[2], /^○ Review · 0% · ╱{14}$/);
  assert.equal(await cli.read('ready', other), null);
  assert.match(footerText(await cli.read('ready')), /^Turn stopped \d+s · Tasks 1\/3 · 47%/);
  cli.append({ type: 'task_complete', turn_id: turn }, started + 13000);
  const ended = footerText(await cli.read('ready'));
  assert.match(ended, /^Turn ended 13s · Tasks 1\/3 · 47%/);
  assert.equal(footerText(await cli.read('ready')), ended);

  assert.equal(footerText(await cli.read('working')), 'Working 0s');
  const nextStarted = Date.now();
  cli.append({ type: 'task_started', turn_id: secondTurn }, nextStarted);
  assert.match(footerText(await cli.read('working')), /^Working \d+s$/);
  cli.report('in_progress', 'New check', '1/1');
  assert.match(footerText(await cli.read('working')), /Tasks 0\/1 · 99%.*█{13}╱/);
  cli.append({ type: 'turn_aborted', turn_id: secondTurn }, nextStarted + 3000);
  const interrupted = footerText(await cli.read('ready'));
  assert.match(interrupted, /^Interrupted 3s · Tasks 0\/1 · 99% · ● New check 1\/1/);
  assert.equal(footerText(await cli.read('ready')), interrupted);
});

test('unknown totals omit the bar and compact output keeps the actionable summary', { timeout: 8000 }, async t => {
  const cli = await fixture(t, 'compact');
  const now = Date.now();
  cli.append({ type: 'task_started', turn_id: turn }, now - 3000);
  cli.append({ type: 'plan_update', plan: [
    { step: 'Setup', status: 'completed' }, { step: '探索未知範圍\n\u001b', status: 'in_progress' },
  ] }, now - 1000);
  const unknown = footerText(await cli.read('working'));
  assert.match(unknown, /^Working \d+s · Tasks 1\/2 · ● 探索未知範圍 \d+s$/);
  assert.doesNotMatch(unknown, /[%█╱\n]/);
  cli.append({ type: 'plan_update', plan: [
    { step: 'Setup', status: 'completed' }, { step: 'Finish [2/2]', status: 'completed' },
  ] }, now);
  cli.append({ type: 'task_complete', turn_id: turn }, now);
  const ended = footerText(await cli.read('ready'));
  assert.match(ended, /^Turn ended 3s · Tasks 2\/2 · 100% · ✓ Finish 2\/2 · █{14}$/);
});

test('a new rollout turn resets the footer even if the host skips an idle sample', { timeout: 8000 }, async t => {
  const cli = await fixture(t);
  const now = Date.now();
  cli.append({ type: 'task_started', turn_id: turn }, now - 5000);
  cli.append({ type: 'plan_update', plan: [{ step: 'Original', status: 'completed' }] }, now - 2000);
  assert.match(footerText(await cli.read('working')), /Tasks 1\/1 · 100% · ✓ Original/);
  cli.append({ type: 'task_complete', turn_id: turn }, now - 1000);
  cli.append({ type: 'task_started', turn_id: secondTurn }, now);
  assert.match(footerText(await cli.read('working')), /^Working \d+s$/);
  cli.append({ type: 'task_complete', turn_id: secondTurn, error: { message: 'fixture' } }, now + 1000);
  assert.equal(footerText(await cli.read('ready')), 'Turn failed 1s');
});

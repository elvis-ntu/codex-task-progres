import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseReport, readEvent, summarize } from './progress.mjs';

const start = Date.parse('2026-11-30T00:00:00Z');
const turn = '11111111-1111-1111-1111-111111111111';
const secondTurn = '22222222-2222-2222-2222-222222222222';
function event(type, payload, after = 0) {
  return { type, timestamp: new Date(start + after * 1000).toISOString(), payload };
}

test('reports require real counts and preserve Traditional Chinese task names', () => {
  assert.throws(() => parseReport(['in_progress', '測試']), /valid done\/total/);
  assert.throws(() => parseReport(['in_progress', '測試', '3/2']), /valid done\/total/);
  assert.deepEqual(parseReport(['in_progress', '測試', '2/3', 'pending', '發布']).steps[0], {
    title: '測試', status: 'in_progress', count: { done: 2, total: 3 },
  });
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

test('the MCP footer renders only the selected thread and suppresses unknown percentages', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-progress-test-'));
  try {
    const sessions = path.join(temp, 'sessions');
    fs.mkdirSync(sessions);
    const measured = '33333333-3333-3333-3333-333333333333';
    const unmeasured = '44444444-4444-4444-4444-444444444444';
    const missing = '55555555-5555-5555-5555-555555555555';
    const now = Date.now();
    for (const [thread, step] of [[measured, '驗證測試 [2/5]'], [unmeasured, '探索未知範圍']]) {
      const rows = [
        { type: 'event_msg', payload: { type: 'turn_started', turn_id: turn } },
        { type: 'event_msg', payload: { type: 'plan_update', plan: [
          { step: 'Setup', status: 'completed' }, { step, status: 'in_progress' },
          { step: 'Review', status: 'pending' }, { step: 'Deliver', status: 'pending' },
        ] } },
      ];
      const timestamp = new Date(now - 82000).toISOString();
      fs.writeFileSync(path.join(sessions, `rollout-test-${thread}.jsonl`),
        rows.map(row => `${JSON.stringify({ timestamp, ...row })}\n`).join(''));
    }

    const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
    const uri = 'ui://codex-task-progress/footer';
    const read = (id, threadId, state = 'working') => request(id, 'resources/read', {
      uri, _meta: { 'com.openai/codex-statusline-state': { thread: { id: threadId, agent: { state } } } },
    });
    const server = fileURLToPath(new URL('./statusline.mjs', import.meta.url));
    const run = spawnSync(process.execPath, [server], {
      input: [request(0, 'initialize'), request(1, 'tools/list'), read(2, measured), read(3, unmeasured),
        read(4, missing), read(5, 'bad-id'), read(6, missing, 'ready')].map(value => `${JSON.stringify(value)}\n`).join(''),
      env: { ...process.env, CODEX_HOME: temp }, encoding: 'utf8',
    });
    assert.equal(run.status, 0, run.stderr);
    const messages = run.stdout.trim().split('\n').map(line => JSON.parse(line));
    assert.equal(messages[0].result.protocolVersion, '2025-06-18');
    assert.deepEqual(messages[1].result.tools[0]._meta['openai/ui'].entrypoints, [{ type: 'statusline', resourceUri: uri }]);
    const tree = i => JSON.parse(messages[i].result.contents[0].text);
    const [heading, bar, percent, active, timer] = tree(2).children;
    assert.equal(heading.children[0], 'Tasks 1/4');
    assert.equal(bar.children[0].props.background, '#ecc94b');
    assert.equal(bar.children[0].children[0], ' '.repeat(5));
    assert.equal(bar.children[1].props.background, '#2d3748');
    assert.deepEqual(bar.children[1].children[0], {
      type: 'text', props: { color: '#718096' }, children: ['╱'.repeat(9)],
    });
    assert.equal(percent.children[0], '35%');
    assert.deepEqual(active, { type: 'text', props: { color: '#ecc94b' }, children: ['● 驗證測試 2/5'] });
    assert.match(timer, /^Working 1m\d+s$/);
    assert.equal(tree(3).children[1].children.length, 1);
    assert.equal(tree(3).children[2].children[0], '—');
    assert.equal(tree(3).children[3].children[0], '● 探索未知範圍');
    assert.equal(tree(4), 'Working…');
    assert.equal(tree(5), null);
    assert.equal(tree(6), null);
  } finally {
    const resolved = fs.realpathSync(temp);
    assert.equal(path.dirname(resolved), fs.realpathSync(os.tmpdir()));
    fs.rmSync(resolved, { recursive: true, force: true });
  }
});

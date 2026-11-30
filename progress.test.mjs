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

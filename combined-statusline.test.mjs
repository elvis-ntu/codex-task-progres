import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const provider = fileURLToPath(new URL('./statusline.mjs', import.meta.url));
const threadId = '33333333-3333-3333-3333-333333333333';
const turnId = '11111111-1111-1111-1111-111111111111';
const uri = 'ui://codex-task-progress/footer';
const items = ['model-with-reasoning', 'thread-name', 'git-branch', 'run-state', 'approval-mode',
  'context-remaining', 'context-used', 'five-hour-limit', 'weekly-limit', 'context-window-size',
  'used-tokens', 'total-input-tokens', 'total-output-tokens', 'estimated-thread-cost'];
function leaves(node) {
  return typeof node === 'string' ? node : node?.children?.map(leaves).join('') ?? '';
}
async function setup(t, layout = '') {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ctp-combined-'));
  const cwd = path.join(home, 'project');
  fs.mkdirSync(cwd);
  fs.mkdirSync(path.join(home, 'sessions'));
  execFileSync('git', ['init', '-q', '-b', 'main', cwd]);
  const child = spawn(process.execPath, [provider], { env: { ...process.env, CODEX_HOME: home,
    CODEX_TASK_PROGRESS_LAYOUT: layout }, windowsHide: true });
  const exit = once(child, 'close');
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let stderr = '', id = 0;
  child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
  t.after(async () => { child.stdin.end(); const [code] = await exit; fs.rmSync(home, { recursive: true, force: true }); assert.equal(code, 0, stderr); });
  async function rpc(method, params) {
    const requestId = ++id;
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n');
    const response = JSON.parse((await output.next()).value);
    assert.equal(response.id, requestId);
    assert.ok(response.result, JSON.stringify(response.error));
    return response.result;
  }
  const state = { app: { cli_version: '0.172.0', display_mode: 'standard' }, config: { statusline_items: items },
    account: { rate_limits: [{ limit_id: 'codex', primary_limit: { used_percent: 0, window_minutes: 300 },
      secondary_limit: { used_percent: 85, window_minutes: 10080 } }] },
    thread: { id: threadId, name: 'Research', agent: { state: 'ready' }, workspace: { cwd },
      model: { display_name: 'GPT-6.2-Sol', reasoning_level: 'high', provider: 'openai' },
      approval: { policy: 'never', reviewer: 'user' },
      usage: { context: { used_percentage: 2, used_tokens: 10000, context_window_size: 475000 },
        total: { total_input_tokens: 40600, cache_read_input_tokens: 30449, cache_write_input_tokens: 0, other_input_tokens: 10151, output_tokens: 149 },
        cost: { total_cost_usd: 0.125 } } } };
  async function read() {
    const r = await rpc('resources/read', { uri, _meta: { 'com.openai/codex-statusline-state': state } });
    return leaves(JSON.parse(r.contents[0].text)).replaceAll('\u00a0', ' ');
  }
  function append(payload) {
    fs.appendFileSync(path.join(home, 'sessions', 'rollout-test-' + threadId + '.jsonl'),
      JSON.stringify({ type: 'event_msg', timestamp: new Date().toISOString(), payload }) + '\n');
  }
  await rpc('initialize');
  return { state, read, append };
}

test('idle footer preserves all available selected host items in their configured order', { timeout: 6000 }, async t => {
  const c = await setup(t);
  const result = await c.read();
  assert.equal(result, 'GPT-6.2-Sol high · Research · main · Ready · never · Context 98% left · Context 2% used · 5h 100% left · weekly 15% left · 475K window · 10.3K used · 40.6K in · 149 out · ~$0.125');
  c.state.config.statusline_items = ['weekly-limit', 'model', 'context-used'];
  assert.equal(await c.read(), 'weekly 15% left · GPT-6.2-Sol · Context 2% used');
});

test('host metadata remains while task progress and individual bars update and finish', { timeout: 8000 }, async t => {
  const c = await setup(t);
  c.state.config.statusline_items = ['model', 'weekly-limit', 'task-progress'];
  c.state.thread.agent.state = 'working';
  c.append({ type: 'turn_started', turn_id: turnId });
  c.append({ type: 'plan_update', plan: [{ step: 'Setup [1/1]', status: 'completed' }, { step: 'Verify [2/5]', status: 'in_progress' }, { step: 'Review', status: 'pending' }] });
  let result = await c.read();
  for (let i = 0; i < 10 && !result.includes('Tasks 1/3'); i++) { await delay(30); result = await c.read(); }
  assert.match(result, /Tasks 1\/3 · 47%/);
  assert.match(result, /✓ Setup 1\/1.*100%.*█{14}/);
  assert.match(result, /● Verify 2\/5.*40%.*█+╱+/);
  assert.match(result, /○ Review.*0%.*╱{14}/);
  assert.match(result, /^[^\n]*Tasks 1\/3[^\n]*GPT-6.2-Sol · weekly 15% left\n/);
  c.append({ type: 'plan_update', plan: [{ step: 'Setup', status: 'completed' }, { step: 'Verify', status: 'completed' }, { step: 'Review', status: 'completed' }] });
  c.append({ type: 'turn_complete', turn_id: turnId });
  c.state.thread.agent.state = 'ready';
  result = await c.read();
  assert.match(result, /Turn ended.*Tasks 3\/3 · 100%/);
  assert.match(result, /^[^\n]*Tasks 3\/3[^\n]*GPT-6.2-Sol · weekly 15% left\n/);
  assert.equal(await c.read(), result);
  c.state.thread.agent.state = 'working';
  c.append({ type: 'turn_started', turn_id: '22222222-2222-2222-2222-222222222222' });
  assert.match(await c.read(), /^Working \d+s · GPT-6.2-Sol · weekly 15% left$/);
});

test('missing usage is omitted, zero is real, and unknown windows are not relabeled', { timeout: 6000 }, async t => {
  const c = await setup(t, 'compact');
  c.state.config.statusline_items = ['model', 'weekly-limit', 'five-hour-limit', 'total-input-tokens', 'total-output-tokens', 'estimated-thread-cost', 'pull-request-number'];
  c.state.thread.usage = { context: {}, total: { total_input_tokens: 0, output_tokens: 0 }, cost: {} };
  c.state.account.rate_limits = [{ limit_id: 'codex', primary_limit: { used_percent: 20, window_minutes: 60 }, secondary_limit: null }];
  assert.equal(await c.read(), 'GPT-6.2-Sol · 0 in · 0 out');
  c.state.config.statusline_items = [];
  assert.equal(await c.read(), '');
});

// The host clips trailing rows; never put a long detail list before account/context information.
test('metadata precedes long task details, compact mode retains selected host fields', { timeout: 6000 }, async t => {
  const c = await setup(t, 'compact');
  c.state.thread.agent.state = 'working';
  c.append({ type: 'turn_started', turn_id: turnId });
  c.append({ type: 'plan_update', plan: Array.from({ length: 15 }, (_, i) => ({ step: 'Milestone ' + i, status: 'pending' })) });
  const result = await c.read();
  assert.match(result, /^Working \d+s · Tasks 0\/15 · 0% · ╱{14} · GPT-6.2-Sol high · Research · main/);
  assert.match(result, /weekly 15% left/);
  assert.match(result, /40.6K in · 149 out/);
  assert.doesNotMatch(result, /\n/);
});

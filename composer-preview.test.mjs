import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./composer-preview.mjs', import.meta.url));
const modeScript = fileURLToPath(new URL('./progress-mode.mjs', import.meta.url));
const thread = '33333333-3333-3333-3333-333333333333';
const other = '44444444-4444-4444-4444-444444444444';
const firstTurn = '11111111-1111-1111-1111-111111111111';
const secondTurn = '22222222-2222-2222-2222-222222222222';

test('the local composer preview tracks one thread through the turn lifecycle', { timeout: 10000 }, async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-composer-test-'));
  const sessions = path.join(temp, 'sessions');
  fs.mkdirSync(sessions);
  const env = { ...process.env, CODEX_HOME: temp, PORT: '0' };
  const server = spawn(process.execPath, [script, thread], {
    env,
    windowsHide: true,
  });
  const closed = once(server, 'close');
  const stdout = createInterface({ input: server.stdout });
  let stderr = '';
  server.stderr.setEncoding('utf8').on('data', data => { stderr += data; });
  t.after(async () => {
    server.kill();
    await closed;
    const resolved = fs.realpathSync(temp);
    assert.equal(path.dirname(resolved), fs.realpathSync(os.tmpdir()));
    fs.rmSync(resolved, { recursive: true, force: true });
    assert.equal(stderr, '');
  });
  const address = await Promise.race([
    once(stdout, 'line').then(([line]) => line.trim()),
    closed.then(() => { throw Error('Composer preview exited: ' + stderr); }),
  ]);
  assert.match(address, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal((await fetch(address)).status, 200);
  const mathModule = await fetch(address + '/progress-math.mjs');
  assert.equal(mathModule.status, 200);
  assert.match(mathModule.headers.get('content-type'), /text\/javascript/);
  assert.match(await mathModule.text(), /export function taskPercent/);
  assert.equal((await fetch(address + '/mcp')).status, 404);
  assert.equal((await fetch(address + '/progress', { method: 'POST' })).status, 405);
  const otherHost = await new Promise((resolve, reject) => {
    http.get(address + '/progress', { headers: { Host: 'external.example' } }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject);
  });
  assert.equal(otherHost, 403);
  const mode = async () => (await fetch(address + '/mode')).json();
  const setting = value => JSON.stringify({ mode: value });
  const saveMode = (body, headers = {}) => fetch(address + '/mode', {
    method: 'POST', body,
    headers: { Origin: address, 'Content-Type': 'application/json', 'X-Task-Progress-Mode': '1', ...headers },
  });
  assert.deepEqual(await mode(), { mode: 'balanced' });
  assert.equal((await saveMode(setting('eco'), { Origin: 'https://external.example' })).status, 403);
  assert.equal((await saveMode(setting('eco'), { 'X-Task-Progress-Mode': '' })).status, 403);
  assert.equal((await saveMode(setting('eco'), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await saveMode(setting('x'.repeat(300)))).status, 413);
  assert.equal((await saveMode(setting('unknown'))).status, 400);
  assert.deepEqual(await mode(), { mode: 'balanced' });
  for (const selection of ['eco', 'detailed', 'balanced']) {
    const response = await saveMode(setting(selection));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { mode: selection });
    assert.deepEqual(await mode(), { mode: selection });
    const output = execFileSync(process.execPath, [modeScript, '--codex-home', temp], {
      env: { ...env, CODEX_HOME: path.join(temp, 'other-home') }, encoding: 'utf8', windowsHide: true,
    });
    assert.equal(output.trim(), selection);
  }
  const progress = async () => (await fetch(address + '/progress')).json();
  assert.equal(await progress(), null);
  const now = Date.now();
  function append(payload, timestamp, id = thread) {
    const record = { type: 'event_msg', timestamp: new Date(timestamp).toISOString(), payload };
    fs.appendFileSync(path.join(sessions, 'rollout-test-' + id + '.jsonl'), JSON.stringify(record) + '\n');
  }
  append({ type: 'task_started', turn_id: firstTurn }, now - 7000, other);
  assert.equal(await progress(), null);
  append({ type: 'task_started', turn_id: firstTurn }, now - 6000);
  const work = await progress();
  assert.equal(work.status, 'running');
  assert.ok(work.elapsed >= 6);
  assert.deepEqual(work.tasks, []);
  assert.equal(work.usage, null);
  const fiveHourReset = Math.floor(now / 1000) + 3600;
  const weeklyReset = fiveHourReset + 86400;
  const tokenCount = {
    type: 'token_count',
    info: { model_context_window: 112000, last_token_usage: { total_tokens: 37000 } },
    rate_limits: { limit_id: 'codex',
      primary: { window_minutes: 10080, used_percent: 87, resets_at: weeklyReset },
      secondary: { window_minutes: 300, used_percent: 29, resets_at: fiveHourReset },
    },
  };
  append(tokenCount, now - 5800, other);
  assert.equal((await progress()).usage, null);
  append(tokenCount, now - 5500);
  const usage = {
    context: { used: 37000, capacity: 112000, percent: 25 },
    fiveHour: { remaining: 71, resetsAt: fiveHourReset * 1000 },
    weekly: { remaining: 13, resetsAt: weeklyReset * 1000 },
  };
  assert.deepEqual((await progress()).usage, usage);
  append({ type: 'token_count', rate_limits: {
    limit_id: 'unrelated-model', primary: { window_minutes: 300, used_percent: 100 },
  } }, now - 5200);
  append({ type: 'plan_update', plan: [
    { step: '檢查 [2/2]', status: 'completed' }, { step: '驗證 [1/3]', status: 'in_progress' },
  ] }, now - 5000);
  const planned = await progress();
  assert.equal(planned.completed, 1);
  assert.equal(planned.percent, 67);
  assert.deepEqual(planned.tasks[1].count, { done: 1, total: 3 });
  assert.deepEqual(planned.usage, usage);
  assert.equal('id' in planned || 'project' in planned, false);
  append({ type: 'task_complete', turn_id: firstTurn }, now - 3000);
  const ended = await progress();
  assert.equal(ended.status, 'ended');
  assert.equal(ended.elapsed, 3);
  assert.deepEqual(await progress(), ended);
  append({ type: 'task_started', turn_id: secondTurn }, now);
  const reset = await progress();
  assert.equal(reset.status, 'running');
  assert.equal(reset.turnId, secondTurn);
  assert.deepEqual(reset.tasks, []);
  assert.equal(reset.percent, null);
  assert.deepEqual(reset.usage, usage);
  append({ type: 'token_count', rate_limits: {
    limit_id: 'codex', primary: { window_minutes: 300, used_percent: 0, resets_at: fiveHourReset },
  } }, now + 100);
  assert.deepEqual((await progress()).usage, { ...usage, fiveHour: { ...usage.fiveHour, remaining: 100 } });
});

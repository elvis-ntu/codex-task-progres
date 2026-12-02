import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

test('the live relay exposes process health and still serves MCP and paired state', { timeout: 10000 }, async (t) => {
  const relay = spawn(process.execPath, ['live-server.mjs'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const exited = once(relay, 'exit');
  t.after(async () => {
    relay.kill();
    await exited;
  });
  const [startup] = await once(relay.stderr, 'data', { signal: AbortSignal.timeout(5000) });
  const origin = /http:\/\/127\.0\.0\.1:\d+/.exec(startup.toString())?.[0];
  assert.ok(origin, startup.toString());

  const health = await fetch(origin + '/healthz');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await health.json(), { service: 'task-progress-live', pid: relay.pid });
  assert.equal((await fetch(origin + '/progress-state')).status, 401);

  const client = new Client({ name: 'relay-test', version: '1.0.0' });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(origin + '/mcp')));
    assert.ok((await client.listTools()).tools.some(({ name }) => name === 'report_task_progress'));
    const channel = 'a'.repeat(64);
    const turnId = 'relay_test_turn';
    const report = await client.callTool({
      name: 'report_task_progress',
      arguments: { channel, turnId, sequence: 0, status: 'running', tasks: [] },
    });
    assert.equal(report.content[0].text, 'OK');
    const snapshot = await fetch(origin + '/progress-state', {
      headers: { Authorization: 'Bearer ' + channel },
    });
    assert.equal(snapshot.status, 200);
    assert.equal((await snapshot.json()).turnId, turnId);
  } finally {
    await client.close();
  }
});

import { PRODUCT_VERSION } from './product-version.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createLiveServer } from './live-server.mjs';

// Fake capabilities only; no user secrets or model calls.
const channel = 'a'.repeat(64);
const other = 'b'.repeat(64);
test('only the progress reporter is exposed; paired snapshots survive stateless MCP reconnects', async t => {
  const server = createLiveServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function connect() {
    const client = new Client({ name: 'desktop-progress-regression', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(origin + '/mcp')));
    t.after(() => client.close());
    return client;
  }
  const first = await connect();
  assert.deepEqual((await first.listTools()).tools.map(x => x.name), ['report_task_progress']);
  assert.equal((await fetch(origin + '/progress-state')).status, 401);
  const read = token => fetch(origin + '/progress-state', { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(await (await read(channel)).json(), null);
  const report = await first.callTool({ name: 'report_task_progress', arguments: {
    channel, turnId: 'test-turn-0001', sequence: 0, status: 'running',
    tasks: [{ title: 'Verify', status: 'in_progress', count: { done: 1, total: 2 } }]
  }});
  assert.equal(report.isError, undefined);
  assert.equal((await (await read(channel)).json()).percent, 50);
  assert.equal(await (await read(other)).json(), null);
  await first.close();
  const second = await connect();
  const end = await second.callTool({ name: 'report_task_progress', arguments: {
    channel, turnId: 'test-turn-0001', sequence: 1, status: 'ended', patch: true,
    tasks: [{ title: 'Verify', status: 'completed', count: { done: 2, total: 2 } }]
  }});
  assert.equal(end.isError, undefined);
  assert.equal((await (await read(channel)).json()).percent, 100);
  const health = await fetch(origin + '/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).version, PRODUCT_VERSION);
  assert.equal(second.getServerVersion()?.version, PRODUCT_VERSION);
  for (const path of ['/mobile', '/progress-view']) assert.equal((await fetch(origin + path)).status, 404);
});

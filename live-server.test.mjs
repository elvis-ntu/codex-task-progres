import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createLiveServer, liveResource } from './live-server.mjs';
import { createProgressStore } from './live-state.mjs';
import { createViewToken, publicOrigin } from './mobile-access.mjs';

// Test capabilities are deliberately fixed, fake values; never use a real paired channel here.
const channel = 'a'.repeat(64);
const secondChannel = 'b'.repeat(64);
const viewToken = createViewToken(channel);
const begin = (turnId = 'mobile-turn-1') => ({
  channel, turnId, sequence: 0, status: 'running', tasks: [
    { title: 'Read paper', status: 'in_progress', count: { done: 1, total: 4 } },
  ],
});

async function start(t, options = {}) {
  const server = createLiveServer({ publicOrigin: null, ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  }));
  return { server, origin: 'http://127.0.0.1:' + server.address().port };
}

async function connect(t, origin, responseSessionIds = []) {
  const transport = new StreamableHTTPClientTransport(new URL(origin + '/mcp'), {
    // Observe the real transport instead of mocking its HTTP exchanges.
    fetch: async (url, options) => {
      const result = await fetch(url, options);
      responseSessionIds.push(result.headers.get('mcp-session-id'));
      return result;
    },
  });
  const client = new Client({ name: 'mobile-regression', version: '1.0.0' });
  await client.connect(transport);
  t.after(() => client.close());
  return { client, transport };
}

test('real MCP clients discover and update one live viewer across reconnects and independent channels', async t => {
  let now = 0;
  const store = createProgressStore({ clock: () => now });
  const { origin } = await start(t, { store, publicOrigin: 'https://progress.example' });
  const sessionIds = [];
  const first = await connect(t, origin, sessionIds);
  const listed = await first.client.listTools();
  assert.deepEqual(listed.tools.map(tool => tool.name), ['report_task_progress', 'open_task_progress', 'read_task_progress']);
  const reporter = listed.tools.find(tool => tool.name === 'report_task_progress');
  const opener = listed.tools.find(tool => tool.name === 'open_task_progress');
  const reader = listed.tools.find(tool => tool.name === 'read_task_progress');
  assert.equal(reporter._meta?.ui?.resourceUri, undefined, 'milestone reports must not create more cards');
  assert.equal(opener._meta.ui.resourceUri, liveResource.uri);
  assert.equal(opener.annotations.readOnlyHint, true);
  assert.equal(reader.annotations.readOnlyHint, true);
  assert.deepEqual(reader._meta.ui.visibility, ['app']);
  const resources = await first.client.listResources();
  assert.ok(resources.resources.some(resource => resource.uri === liveResource.uri));
  const resource = await first.client.readResource({ uri: liveResource.uri });
  assert.equal(resource.contents[0].mimeType, 'text/html;profile=mcp-app');
  assert.match(resource.contents[0].text, /viewport/);
  assert.deepEqual(resource.contents[0]._meta.ui.csp.connectDomains, []);
  assert.deepEqual(resource.contents[0]._meta['openai/ui'].availableDisplayModes, ['inline', 'fullscreen']);
  assert.deepEqual(resource.contents[0]._meta['openai/widgetCSP'].redirect_domains, ['https://progress.example']);

  const waiting = await first.client.callTool({ name: 'open_task_progress', arguments: { channel } });
  assert.equal(waiting.structuredContent.snapshot, null);
  assert.equal(waiting._meta.viewToken, viewToken);
  assert.equal(waiting._meta.viewerUrl, 'https://progress.example/mobile#view=' + viewToken);
  assert.equal(JSON.stringify(waiting.structuredContent).includes(channel), false);

  const reported = await first.client.callTool({ name: 'report_task_progress', arguments: begin() });
  assert.equal(reported.isError, undefined);
  const opened = await first.client.callTool({ name: 'open_task_progress', arguments: { channel } });
  assert.equal(opened.structuredContent.snapshot.percent, 25);
  await first.client.close();

  // A separate initialized connection can continue the same paired state. No transport session is required.
  now = 3000;
  const second = await connect(t, origin, sessionIds);
  assert.equal(second.transport.sessionId, undefined);
  const read = await second.client.callTool({ name: 'read_task_progress', arguments: { viewToken } });
  assert.equal(read.structuredContent.snapshot.elapsed, 3);
  assert.equal(read.structuredContent.snapshot.tasks[0].count.done, 1);
  await second.client.callTool({ name: 'report_task_progress', arguments: { ...begin('mobile-turn-2'), channel: secondChannel } });
  const isolated = await second.client.callTool({ name: 'read_task_progress', arguments: { viewToken: createViewToken(secondChannel) } });
  assert.equal(isolated.structuredContent.snapshot.turnId, 'mobile-turn-2');
  assert.equal(store.readView(viewToken).turnId, 'mobile-turn-1');

  const stale = await second.client.callTool({ name: 'report_task_progress', arguments: begin() });
  assert.equal(stale.isError, true);
  assert.match(stale.content[0].text, /Stale sequence/);
  const forged = await second.client.callTool({ name: 'report_task_progress', arguments: { ...begin('forged-turn-1'), channel: viewToken } });
  assert.equal(forged.isError, true);
  assert.match(forged.content[0].text, /Read-only/);

  now = 5000;
  const finished = await second.client.callTool({ name: 'report_task_progress', arguments: {
    channel, turnId: 'mobile-turn-1', sequence: 1, patch: true, status: 'ended',
    tasks: [{ title: 'Read paper', status: 'completed', count: { done: 4, total: 4 } }],
  } });
  assert.equal(finished.isError, undefined);
  now = 12000;
  const retained = await second.client.callTool({ name: 'read_task_progress', arguments: { viewToken } });
  assert.equal(retained.structuredContent.snapshot.elapsed, 5);
  assert.equal(retained.structuredContent.snapshot.percent, 100);
  await second.client.callTool({ name: 'report_task_progress', arguments: begin('mobile-turn-3') });
  const next = await second.client.callTool({ name: 'read_task_progress', arguments: { viewToken } });
  assert.equal(next.structuredContent.snapshot.turnId, 'mobile-turn-3');
  assert.equal(next.structuredContent.snapshot.elapsed, 0);
  assert.ok(sessionIds.length > 10);
  assert.ok(sessionIds.every(id => id === null), 'HTTP responses must not depend on a retained session');
});

test('mobile HTTP viewer requires header capabilities and leaves existing extension reads intact', async t => {
  const store = createProgressStore();
  store.report(channel, begin());
  const { origin } = await start(t, { store });
  const bearer = value => ({ headers: { Authorization: 'Bearer ' + value } });
  for (const path of ['/progress-view', '/progress-state']) {
    assert.equal((await fetch(origin + path)).status, 401);
    assert.equal((await fetch(origin + path, bearer('bad'))).status, 401);
    assert.equal((await fetch(origin + path + '?token=' + viewToken, bearer(viewToken))).status, 400);
    const deniedWrite = await fetch(origin + path, { ...bearer(viewToken), method: 'POST' });
    assert.equal(deniedWrite.status, 405);
  }
  const read = await fetch(origin + '/progress-view', bearer(viewToken));
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('cache-control'), 'no-store');
  assert.equal(read.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(read.headers.get('access-control-allow-origin'), null);
  assert.equal((await read.json()).turnId, 'mobile-turn-1');
  const legacy = await fetch(origin + '/progress-state', bearer(channel));
  assert.equal((await legacy.json()).turnId, 'mobile-turn-1');
  assert.equal(await (await fetch(origin + '/progress-view', bearer(channel))).json(), null);
  assert.equal(await (await fetch(origin + '/progress-state', bearer(viewToken))).json(), null);
  assert.equal(await (await fetch(origin + '/progress-view', bearer(createViewToken(secondChannel)))).json(), null);
});

test('standalone mobile page is served with a pinned script CSP and a non-sensitive health check', async t => {
  const { origin } = await start(t);
  const response = await fetch(origin + '/mobile');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const html = await response.text();
  assert.match(html, /viewport/);
  const csp = response.headers.get('content-security-policy');
  assert.match(csp, /script-src 'sha256-/);
  assert.match(csp, /connect-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp.split(';').find(rule => rule.trim().startsWith('script-src')), /unsafe-inline/);
  assert.equal((await fetch(origin + '/mobile?channel=' + channel)).status, 400);
  assert.equal((await fetch(origin + '/mobile', { method: 'POST' })).status, 405);
  assert.equal((await fetch(origin + '/mobile', { method: 'HEAD' })).status, 200);
  const health = await (await fetch(origin + '/health')).json();
  assert.deepEqual(health, { ok: true, service: 'task-progress-live', version: '0.2.0', transport: 'stateless' });
});

test('viewer URLs use only an explicit validated service origin', async t => {
  assert.equal(publicOrigin(undefined), null);
  assert.equal(publicOrigin('https://progress.example/'), 'https://progress.example');
  assert.equal(publicOrigin('http://127.0.0.1:8789'), 'http://127.0.0.1:8789');
  assert.equal(publicOrigin('http://[::1]:8789'), 'http://[::1]:8789');
  for (const value of ['http://progress.example', 'https://user:pass@progress.example',
    'https://progress.example/path', 'https://progress.example?key=value', 'https://progress.example#value', 'not a url']) {
    assert.throws(() => publicOrigin(value), /PUBLIC_ORIGIN/);
  }
  const { origin } = await start(t);
  const { client } = await connect(t, origin);
  const result = await client.callTool({ name: 'open_task_progress', arguments: { channel } });
  assert.equal(result._meta.viewerUrl, undefined, 'do not invent a reachable URL from a proxy Host header');
});

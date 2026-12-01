import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { createProgressStore } from './live-state.mjs';
import { capabilityPattern, createViewToken, publicOrigin } from './mobile-access.mjs';
import { mobileHtml } from './mobile-page.mjs';

const version = '0.2.0';
const token = z.string().regex(capabilityPattern);
const count = z.object({ done: z.number().int().nonnegative(), total: z.number().int().positive() });
const task = z.object({
  title: z.string().min(1).max(240),
  status: z.enum(['pending', 'in_progress', 'completed']),
  count: count.optional(),
});
const turnStatus = z.enum(['running', 'ended', 'interrupted']);
const snapshotOutput = z.object({ snapshot: z.object({
  turnId: z.string(), status: turnStatus, elapsed: z.number().int().nonnegative(),
  tasks: z.array(task.extend({ count: count.nullable(), seconds: z.number().int().nonnegative().nullable() })),
  completed: z.number().int().nonnegative(), hasUnknown: z.boolean(),
  percent: z.number().min(0).max(100).nullable(),
}).nullable() });
export const liveResource = {
  name: 'live-task-progress', uri: 'ui://task-progress/mobile.html', mimeType: 'text/html;profile=mcp-app',
};
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function snapshotResult(snapshot) {
  return {
    structuredContent: { snapshot },
    content: [{ type: 'text', text: snapshot
      ? `Tasks ${snapshot.completed}/${snapshot.tasks.length} · ${snapshot.status}`
      : 'No progress report yet.' }],
  };
}

function createMcp(store, origin, renderMobile) {
  const mcp = new McpServer({ name: 'task-progress-live', version });
  const resourceMeta = {
    ui: { prefersBorder: true, permissions: { clipboardWrite: {} }, csp: { connectDomains: [], resourceDomains: [] } },
    'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'] },
    'openai/widgetPrefersBorder': true,
    'openai/widgetCSP': { connect_domains: [], resource_domains: [],
      ...(origin ? { redirect_domains: [origin] } : {}) },
  };
  mcp.registerResource(liveResource.name, liveResource.uri, {
    mimeType: liveResource.mimeType, _meta: resourceMeta,
  }, async () => ({ contents: [{
    uri: liveResource.uri, mimeType: liveResource.mimeType,
    text: renderMobile({ embedded: true }), _meta: resourceMeta,
  }] }));

  mcp.registerTool('report_task_progress', {
    title: 'Report live task progress',
    description: 'Paired multi-step progress only. Start new turnId with sequence 0, running and initial tasks. Increment sequence; patch=true updates named rows, false/omitted replaces. Finish ended/interrupted; empty patch retains tasks. Omit unknown counts. Short non-sensitive titles.',
    inputSchema: z.object({
      channel: token, turnId: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),
      sequence: z.number().int().nonnegative(), status: turnStatus,
      patch: z.boolean().optional(), tasks: z.array(task).max(50),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async ({ channel, ...report }) => {
    try {
      store.report(channel, report);
      return { content: [{ type: 'text', text: 'OK' }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });

  // Opening one viewer does not write progress. Later reports update its paired channel.
  mcp.registerTool('open_task_progress', {
    title: 'Open live task progress',
    description: 'Open a live viewer for the paired channel once when requested. Reuse the card for later milestones; report_task_progress updates it without inserting another card. Requires the channel from pairing.',
    inputSchema: z.object({ channel: token }), outputSchema: snapshotOutput,
    annotations: readOnly,
    _meta: { ui: { resourceUri: liveResource.uri, visibility: ['model'] }, 'openai/outputTemplate': liveResource.uri },
  }, async ({ channel }) => {
    const viewToken = createViewToken(channel);
    return {
      ...snapshotResult(store.read(channel)),
      // The host receives only a derived read capability, never the reporting key.
      _meta: { viewToken, ...(origin ? { viewerUrl: origin + '/mobile#view=' + viewToken } : {}) },
    };
  });

  // The viewer polls this read-only tool through the host bridge without invoking the model.
  mcp.registerTool('read_task_progress', {
    title: 'Read live task progress',
    description: 'Read the latest snapshot using the viewer capability. Used by the open progress card.',
    inputSchema: z.object({ viewToken: token }), outputSchema: snapshotOutput,
    annotations: readOnly, _meta: { ui: { visibility: ['app'] } },
  }, async ({ viewToken }) => snapshotResult(store.readView(viewToken)));
  return mcp;
}

function mobileCsp(html) {
  // Self-contained UI scripts are pinned by their contents; task text cannot execute as HTML.
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(([, script]) => "'sha256-" + createHash('sha256').update(script).digest('base64') + "'");
  return "default-src 'none'; script-src " + (scripts.join(' ') || "'none'") +
    "; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; manifest-src 'self'; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
}

export function createLiveServer({ store = createProgressStore(), publicOrigin: configuredOrigin = process.env.PUBLIC_ORIGIN,
  renderMobile = mobileHtml } = {}) {
  const origin = publicOrigin(configuredOrigin);
  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    let url;
    try { url = new URL(request.url, 'http://localhost'); }
    catch { return response.writeHead(400).end(); }
    const path = url.pathname;
    if (['/progress-state', '/progress-view'].includes(path)) {
      // Capabilities belong only in headers, never access-log-visible URL parameters.
      if (url.search) return response.writeHead(400).end();
      if (request.method !== 'GET') return response.writeHead(405, { Allow: 'GET' }).end();
      const capability = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.authorization ?? '');
      if (!capability) return response.writeHead(401).end();
      const snapshot = path === '/progress-view' ? store.readView(capability[1]) : store.read(capability[1]);
      return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(snapshot));
    }
    if (path === '/mobile' || path === '/mobile/') {
      if (url.search) return response.writeHead(400).end();
      if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      let html;
      try { html = renderMobile({ embedded: false }); }
      catch { return response.writeHead(500).end('Mobile viewer unavailable.'); }
      response.setHeader('Content-Security-Policy', mobileCsp(html));
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return response.end(request.method === 'HEAD' ? undefined : html);
    }
    if (path === '/health' && request.method === 'GET' && !url.search) {
      return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(JSON.stringify({ ok: true, service: 'task-progress-live', version, transport: 'stateless' }));
    }
    if (path !== '/mcp' || url.search) return response.writeHead(404).end();
    // Each HTTP request owns a fresh stateless transport; closing it cannot retire other clients.
    const mcp = createMcp(store, origin, renderMobile);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    response.once('close', () => { void mcp.close().catch(() => {}); });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(request, response);
    } catch {
      // Never log report payloads, bearer capabilities, or request URLs.
      if (!response.headersSent) response.writeHead(500).end('MCP request failed.');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 8789);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid PORT');
  const server = createLiveServer();
  server.listen(port, host, () => console.error('Live progress listening on http://' + host + ':' + server.address().port));
}

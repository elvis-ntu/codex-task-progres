import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { createProgressStore } from './live-state.mjs';

const token = z.string().regex(/^[0-9a-f]{64}$/);
const task = z.object({
  title: z.string().min(1).max(240),
  status: z.enum(['pending', 'in_progress', 'completed']),
  count: z.object({ done: z.number().int().nonnegative(), total: z.number().int().positive() }).optional(),
});

function createMcp(store) {
  const mcp = new McpServer({ name: 'task-progress-live', version: '0.3.0' });
  mcp.registerTool('report_task_progress', {
    title: 'Report live task progress',
    description: 'Paired multi-step progress only. Start new turnId with sequence 0, running and initial tasks. Increment sequence; patch=true updates named rows, false/omitted replaces. Finish ended/interrupted; empty patch retains tasks. Omit unknown counts. Short non-sensitive titles.',
    inputSchema: z.object({
      channel: token, turnId: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),
      sequence: z.number().int().nonnegative(),
      status: z.enum(['running', 'ended', 'interrupted']),
      patch: z.boolean().optional(),
      tasks: z.array(task).max(50),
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
  return mcp;
}

export function createLiveServer({ store = createProgressStore() } = {}) {
  return createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  if (request.url === '/health' && request.method === 'GET') {
    return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify({ ok: true, service: 'task-progress-live', version: '0.3.0', transport: 'stateless' }));
  }
  if (request.url === '/progress-state') {
    if (request.method !== 'GET') return response.writeHead(405, { Allow: 'GET' }).end();
    const capability = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.authorization ?? '');
    if (!capability) return response.writeHead(401).end();
    return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify(store.read(capability[1])));
  }
  if (request.url !== '/mcp') return response.writeHead(404).end();
  const mcp = createMcp(store);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  response.once('close', () => { void mcp.close().catch(() => {}); });
  try {
    await mcp.connect(transport);
    await transport.handleRequest(request, response);
  } catch {
    // Do not log payloads or bearer capabilities.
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

import { createServer } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { createProgressStore } from './live-state.mjs';

const store = createProgressStore();
const token = z.string().regex(/^[0-9a-f]{64}$/);
const task = z.object({
  title: z.string().min(1).max(240),
  status: z.enum(['pending', 'in_progress', 'completed']),
  count: z.object({ done: z.number().int().nonnegative(), total: z.number().int().positive() }).optional(),
});

function createMcp() {
  const mcp = new McpServer({ name: 'task-progress-live', version: '0.1.0' });
  mcp.registerTool('report_task_progress', {
    title: 'Report live task progress',
    description: 'Update the explicitly paired progress panel, not an inline card. On each new user request, call with a new unique turnId, sequence 0, status running, tasks []. After each verified milestone, send the full ordered list with an increasing sequence. Use status ended or interrupted for the final update, retaining unfinished tasks. Unknown totals omit count. Only send short task labels, never conversation content or credentials other than the supplied progress channel.',
    inputSchema: z.object({
      channel: token, turnId: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),
      sequence: z.number().int().nonnegative(),
      status: z.enum(['running', 'ended', 'interrupted']),
      tasks: z.array(task).max(50),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async ({ channel, ...report }) => {
    try {
      const view = store.report(channel, report);
      return { content: [{ type: 'text', text: 'Progress updated: ' + view.completed + '/' + view.tasks.length + (view.percent === null ? '' : ' (' + view.percent + '%)') }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] };
    }
  });
  return mcp;
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.url === '/progress-state' && request.method === 'GET') {
    const capability = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.authorization ?? '');
    if (!capability) return response.writeHead(401).end();
    return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify(store.read(capability[1])));
  }
  if (request.url !== '/mcp') return response.writeHead(404).end();
  const mcp = createMcp();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  response.on('close', () => { void mcp.close(); });
  try {
    await mcp.connect(transport);
    await transport.handleRequest(request, response);
  } catch {
    // Do not log payloads or bearer capabilities.
    if (!response.headersSent) response.writeHead(500).end('MCP request failed.');
  }
});
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8789);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid PORT');
server.listen(port, host, () => console.error('Live progress listening on http://' + host + ':' + server.address().port));

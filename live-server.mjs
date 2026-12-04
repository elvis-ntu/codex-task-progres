import { PRODUCT_VERSION } from './product-version.mjs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { createProgressStore } from './live-state.mjs';
import { createNativeSessionRouter } from './native-session.mjs';
import { createNativeRecovery, nativeRecoveryPath } from './native-recovery.mjs';
import { handleNativeRequest } from './native-http.mjs';
import { nativeInstructions, handleReport, registerNativeLink } from './native-mcp.mjs';

const token = z.string().regex(/^[0-9a-f]{64}$/);
const task = z.object({
  title: z.string().min(1).max(240),
  status: z.enum(['pending', 'in_progress', 'completed']),
  count: z.object({ done: z.number().int().nonnegative(), total: z.number().int().positive() }).optional(),
});

function createMcp(store, native) {
  const mcp = new McpServer({ name: 'task-progress-live', version: PRODUCT_VERSION },
    native ? { instructions: nativeInstructions } : {});
  mcp.registerTool('report_task_progress', {
    title: 'Report live task progress',
    description: (native ? 'Native session progress: omit channel unless the user supplied a legacy channel. When a report requests linking, call connect_task_progress once for that request. Plain OK means Balanced; Detailed responses require count:{done,total} for known measurable subtasks and updates at verified checkpoints, not just milestone completion. Follow latest response. ' : 'Paired multi-step progress only. ') + 'For each enabled multi-step user turn (including follow-ups), report BEFORE substantive work or other work tools whenever possible. Start a fresh turnId with sequence 0, running and the full initial task list; never wait for a completed milestone. Simple questions may skip reporting. Increment sequence; patch=true updates named rows, false/omitted replaces. Finish ended/interrupted; empty patch retains tasks. On RECOVERY_REQUIRED resend the full truthful task list with same turnId, sequence 0, running, patch false, then sequence 1 onward. Include count:{done,total} when the work has known measurable units; omit unknown counts. Short non-sensitive titles.',
    inputSchema: z.object({
      channel: native ? token.optional() : token, turnId: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),
      sequence: z.number().int().nonnegative(),
      status: z.enum(['running', 'ended', 'interrupted']),
      patch: z.boolean().optional(),
      tasks: z.array(task).max(50),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async (args, extra) => handleReport(store, native, args, extra?._meta));
  registerNativeLink(mcp, native);
  return mcp;
}

export function createLiveServer({ store = createProgressStore(), nativeInstallKey, nativeStatePath } = {}) {
  if (nativeInstallKey !== undefined && !/^[0-9a-f]{64}$/.test(nativeInstallKey)) throw new Error('Invalid native installation key');
  // Experimental native routing is disabled unless this private relay is explicitly configured.
  const native = nativeInstallKey ? createNativeSessionRouter({ store: createProgressStore(), persistence: nativeStatePath ? createNativeRecovery(nativeStatePath,nativeInstallKey) : undefined }) : null;
  return createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'no-referrer');
  if (await handleNativeRequest(request, response, native, nativeInstallKey)) return;
  if (request.url === '/health' && request.method === 'GET') {
    return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify({ ok: true, service: 'task-progress-live', version: PRODUCT_VERSION, transport: 'stateless', nativeSession: Boolean(native), nativeRecovery: native?.recoveryStatus() ?? 'disabled' }));
  }
  if (request.url === '/progress-state') {
    if (request.method !== 'GET') return response.writeHead(405, { Allow: 'GET' }).end();
    const capability = /^Bearer ([0-9a-f]{64})$/.exec(request.headers.authorization ?? '');
    if (!capability) return response.writeHead(401).end();
    return response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify(store.read(capability[1])));
  }
  if (request.url !== '/mcp') return response.writeHead(404).end();
  const mcp = createMcp(store, native);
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
const nativeInstallKey = process.env.CTP_NATIVE_INSTALL_KEY || undefined;
if (nativeInstallKey && host !== '127.0.0.1') throw new Error('Experimental native mode requires loopback binding');
const server = createLiveServer({ nativeInstallKey, nativeStatePath: nativeInstallKey ? nativeRecoveryPath() : undefined });
server.listen(port, host, () => console.error('Live progress listening on http://' + host + ':' + server.address().port));

}

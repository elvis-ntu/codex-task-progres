import { createInterface } from 'node:readline';
import { observe } from './progress.mjs';
import { colors, duration } from './progress-theme.mjs';

const resource = { name: 'task-progress-footer', uri: 'ui://codex-task-progress/footer', mimeType: 'application/json' };
const tool = {
  name: 'task_progress_statusline',
  title: 'Task Progress',
  description: 'Show counted progress and elapsed time for the current local Codex turn in the terminal footer.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { 'openai/ui': { entrypoints: [{ type: 'statusline', resourceUri: resource.uri }] } },
};
const sessionId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const activeStates = new Set(['working', 'thinking', 'waiting']);
const icons = { completed: '✓', in_progress: '●', pending: '⏸' };
const cache = new Map();

function text(value, props = {}) {
  return { type: 'text', props, children: [value] };
}

function bar(percent) {
  const width = 14;
  const filled = Math.round((percent / 100) * width);
  const spans = [];
  if (filled > 0) {
    const background = colors[percent === 100 ? 'completed' : 'in_progress'];
    spans.push({ type: 'row', props: { gap: 0, background }, children: [' '.repeat(filled)] });
  }
  if (filled < width) {
    spans.push({ type: 'row', props: { gap: 0, background: colors.track },
      children: [text('╱'.repeat(width - filled), { color: colors.pending })] });
  }
  return { type: 'row', props: { gap: 0, wrap: 'nowrap' }, children: spans };
}

function render(thread) {
  if (typeof thread?.id !== 'string' || !sessionId.test(thread.id)) return null;
  const [view] = observe(thread.id.toLowerCase(), cache);
  const active = activeStates.has(thread.agent?.state);
  if (!view || (view.stale && !active) || (active && view.status !== 'running')) {
    return active ? 'Working…' : null;
  }

  const pieces = [];
  if (view.tasks.length) {
    pieces.push(text(`Tasks ${view.completed}/${view.tasks.length}`, { weight: 'bold' }));
    if (!view.hasUnknown && view.percent !== null) {
      pieces.push(bar(view.percent), text(`${view.percent}%`, { weight: 'bold' }));
    } else {
      pieces.push(bar(0), text('—', { weight: 'bold' }));
    }
    const step = view.tasks.find(task => task.status === 'in_progress') ??
      view.tasks.find(task => task.status === 'pending');
    if (step && active && view.status === 'running') {
      const characters = [...step.title.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()];
      const title = characters.length > 24 ? `${characters.slice(0, 23).join('')}…` : characters.join('');
      if (title) {
        const count = step.count ? ` ${step.count.done}/${step.count.total}` : '';
        pieces.push(text(`${icons[step.status]} ${title}${count}`, { color: colors[step.status] }));
      }
    } else if (view.completed === view.tasks.length) {
      pieces.push(text('✓ All done', { color: colors.completed }));
    }
  }
  if (view.status === 'running' && active) {
    pieces.push(`${thread.agent.state === 'waiting' ? 'Waiting' : 'Working'} ${duration(view.elapsed)}`);
  }
  if (view.status === 'interrupted' || (view.tasks.length && view.status === 'ended')) {
    pieces.push(`${view.status === 'interrupted' ? 'Interrupted' : 'Turn ended'} · ${duration(view.elapsed)}`);
  }
  if (view.eta !== null && active) pieces.push(`~${duration(view.eta)} left`);
  return pieces.length ? { type: 'row', props: { gap: 1, wrap: 'wrap' }, children: pieces } : null;
}

function respond(method, params) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'codex-task-progress', version: '0.1.0' },
      };
    case 'ping': return {};
    case 'tools/list': return { tools: [tool] };
    case 'tools/call':
      if (params?.name !== tool.name) throw new RpcError(-32602, 'Unknown tool');
      return { content: [{ type: 'text', text: 'Select Task Progress in Codex /statusline to display the terminal footer.' }] };
    case 'resources/list': return { resources: [resource] };
    case 'resources/templates/list': return { resourceTemplates: [] };
    case 'resources/read': {
      if (params?.uri !== resource.uri) throw new RpcError(-32602, 'Unknown resource URI');
      const thread = params._meta?.['com.openai/codex-statusline-state']?.thread;
      return { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: JSON.stringify(render(thread)) }] };
    }
    default: throw new RpcError(-32601, 'Method not found');
  }
}

class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of input) {
  let id = null;
  let payload;
  try {
    let request;
    try { request = JSON.parse(line); }
    catch { throw new RpcError(-32700, 'Parse error'); }
    if (request?.jsonrpc !== '2.0' || typeof request.method !== 'string') {
      throw new RpcError(-32600, 'Invalid request');
    }
    if (!Object.hasOwn(request, 'id')) continue;
    id = request.id;
    payload = { result: respond(request.method, request.params) };
  } catch (error) {
    if (!(error instanceof RpcError)) console.error(error.message);
    payload = error instanceof RpcError
      ? { error: { code: error.code, message: error.message } }
      : { error: { code: -32603, message: 'Internal error' } };
  }
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...payload })}\n`);
}

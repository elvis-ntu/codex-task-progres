import { PRODUCT_VERSION } from './product-version.mjs';
import { createInterface } from 'node:readline';
import { parentPort, Worker } from 'node:worker_threads';
import { observe, parseTaskUpdate } from './progress.mjs';
import { colors, duration } from './progress-theme.mjs';
import { hostStatusTree } from './statusline-metadata.mjs';

const resource = { name: 'task-progress-footer', uri: 'ui://codex-task-progress/footer', mimeType: 'application/json' };
const tool = {
  name: 'task_progress_statusline',
  title: 'myGPT Task Progress Bar',
  description: 'Show counted task progress together with the selected Codex statusline information.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { 'openai/ui': { entrypoints: [{ type: 'statusline', resourceUri: resource.uri }] } },
};
// The host records the successful call in its own rollout; the footer reads that thread's log.
// No channel key, guessed thread ID, or separate progress window is needed.
const reportTool = {
  name: 'set_tasks', title: 'Update local task progress',
  description: 'CLI fallback if update_plan is unavailable. Start with reset=true and initial tasks. Then send only changed rows with stable titles. Omit unknown counts; report verified milestones, not elapsed-time guesses. Do not also call a card tool.',
  inputSchema: { type: 'object', required: ['tasks'], additionalProperties: false, properties: {
    reset: { type: 'boolean' }, tasks: { type: 'array', maxItems: 50, items: {
      type: 'object', required: ['title', 'status'], additionalProperties: false, properties: {
        title: { type: 'string', minLength: 1, maxLength: 240 },
        status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] },
        count: { type: 'object', required: ['done', 'total'], additionalProperties: false, properties: {
          done: { type: 'integer', minimum: 0 }, total: { type: 'integer', minimum: 1 },
        } },
      },
    } },
  } },
  annotations: { readOnlyHint: true, openWorldHint: false },
};
const sessionId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const activeStates = new Set(['working', 'thinking', 'waiting']);
const taskStates = { completed: '✓', in_progress: '●', pending: '○' };
const compact = process.env.CODEX_TASK_PROGRESS_LAYOUT === 'compact';
const threads = new Map();
let worker;

function startWorker() {
  const child = new Worker(new URL(import.meta.url));
  child.on('message', ({ id, view, error }) => {
    const entry = threads.get(id);
    if (error) console.error(error);
    else entry.view = view;
    entry.finish();
    entry.finish = null;
  });
  child.on('error', error => console.error(error.message));
  child.on('exit', () => {
    worker = undefined;
    for (const entry of threads.values()) {
      entry.finish?.();
      entry.finish = null;
    }
  });
  return child;
}

async function observeThread(id) {
  let entry = threads.get(id);
  if (!entry) {
    entry = {};
    threads.set(id, entry);
  }
  if (!entry.finish) {
    worker ??= startWorker();
    entry.pending = new Promise(resolve => { entry.finish = resolve; });
    worker.postMessage(id);
  }
  // Reserve most of the host's one-second read deadline even if a cold rollout scan stalls.
  let timeout;
  try {
    await Promise.race([entry.pending, new Promise(resolve => { timeout = setTimeout(resolve, 150); })]);
    return entry;
  } finally {
    clearTimeout(timeout);
  }
}

function secondsBetween(start, end) {
  return Math.max(0, Math.floor((end - start) / 1000));
}

function currentProgress(entry, agent, now) {
  const { view } = entry;
  // MCP initialization can temporarily mask an already active turn.
  const active = activeStates.has(agent) || (agent === 'starting' && entry.active);
  if (active && !entry.active) {
    entry.run = {
      startedAt: now,
      since: entry.lastReadyAt ?? now,
      previousTurnId: entry.run?.local?.turnId ??
        (entry.displayed?.status === 'running' ? undefined : entry.displayed?.turnId),
    };
  }
  const { run } = entry;
  if (!active) {
    entry.lastReadyAt = now;
    if (entry.active) run.stoppedAt = now;
  }
  entry.active = active;

  if (run && view && view.turnId !== run.previousTurnId &&
      (view.turnId === run.local?.turnId ||
       (view.status === 'running' ? !view.stale : view.endedAt >= run.since))) {
    run.local = view;
  }
  const latest = run ? run.local : view;
  entry.displayed = latest ?? null;

  if (latest && latest.status !== 'running') {
    const label = latest.status === 'interrupted' ? 'Interrupted' : latest.failed ? 'Turn failed' : 'Turn ended';
    return { ...latest, label };
  }
  if (!latest && !run) return null;

  const startedAt = latest?.startedAt ?? run.startedAt;
  const clock = active ? now : run?.stoppedAt ?? latest?.touched ?? now;
  const elapsed = secondsBetween(startedAt, clock);
  const tasks = (latest?.tasks ?? []).map(task => {
    if (task.status !== 'in_progress' || task.seconds === null) return task;
    return { ...task, seconds: Math.max(0, task.seconds + elapsed - latest.elapsed) };
  });
  return {
    ...latest,
    tasks,
    elapsed,
    label: active ? (agent === 'waiting' ? 'Waiting' : 'Working') : 'Turn stopped',
    eta: active ? latest?.eta ?? null : null,
  };
}

function text(value, props) {
  return { type: 'text', props, children: [value] };
}

function bar(percent) {
  const width = 14;
  const filled = percent === 100 ? width : Math.min(width - 1, Math.round(percent / 100 * width));
  return [
    text('█'.repeat(filled), { color: colors[percent === 100 ? 'completed' : 'in_progress'] }),
    text('╱'.repeat(width - filled), { color: colors.pending }),
  ].filter(part => part.children[0]);
}

function taskText(task, limit, nonbreaking = false) {
  const title = [...task.title.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/gu, ' ').trim()];
  const short = title.length > limit ? title.slice(0, limit - 1).join('') + '…' : title.join('');
  const count = task.count ? ` ${task.count.done}/${task.count.total}` : '';
  const time = task.seconds === null ? '' : ` ${duration(task.seconds)}`;
  const value = `${taskStates[task.status]} ${short || 'Task'}${count}${time}`;
  return text(nonbreaking ? value.replaceAll(' ', '\u00a0') : value, { color: colors[task.status] });
}

function progressTree(view, host) {
  if (!view) return host;
  const summary = [text(`${view.label} ${duration(view.elapsed)}`.replaceAll(' ', '\u00a0'), { weight: 'bold' })];
  if (!view.tasks.length) {
    if (host) summary.push(' · ', host);
    return { type: 'text', children: summary };
  }
  const separator = '\u00a0·\u00a0';
  const percent = view.hasUnknown ? null : view.percent;
  const focus = view.tasks.find(task => task.status === 'in_progress') ??
    view.tasks.find(task => task.status === 'pending') ?? view.tasks.at(-1);

  // Keep the timer and counts first when the composer only has room for one row.
  summary.push(separator, text(`Tasks\u00a0${view.completed}/${view.tasks.length}`, { weight: 'bold' }));
  if (percent !== null) {
    summary.push(separator, text(`${percent}%`, { weight: 'bold' }));
  }
  if (!host) summary.push(separator, taskText(focus, 24, true));
  if (percent !== null) summary.push(separator, ...bar(percent));
  // Codex normally has only one or two visible status rows. Keep host data in
  // the same flowing prefix as the overall progress; task rows are lower priority.
  if (host) summary.push(' · ', host);
  if (view.eta !== null) summary.push(separator, `~${duration(view.eta)}\u00a0left`);

  if (!compact) {
    // Keep the footer bounded so selected host information is not displaced by long plans.
    const limit = 8;
    const visible = view.tasks.slice(0, limit);
    if (!visible.includes(focus)) visible[visible.length - 1] = focus;
    for (const task of visible) {
      summary.push('\n', taskText(task, 32, true));
      if (task.percent !== null) summary.push(separator, text(`${task.percent}%`, { weight: 'bold' }), separator, ...bar(task.percent));
    }
    if (view.tasks.length > limit) summary.push(`\n+${view.tasks.length - limit} more tasks`);
  }
  return { type: 'text', children: summary };
}

async function render(state) {
  const thread = state?.thread;
  if (typeof thread?.id !== 'string' || !sessionId.test(thread.id)) return null;
  const [entry, host] = await Promise.all([observeThread(thread.id.toLowerCase()), hostStatusTree(state)]);
  return progressTree(currentProgress(entry, thread.agent?.state, Date.now()), host);
}

async function respond(method, params) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: '2025-06-18',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'codex-task-progress', version: PRODUCT_VERSION },
      };
    case 'ping': return {};
    case 'tools/list': return { tools: [tool, reportTool] };
    case 'tools/call':
      if (params?.name === reportTool.name) {
        try { parseTaskUpdate(params.arguments); }
        catch (error) { return { isError: true, content: [{ type: 'text', text: error.message }] }; }
        return { content: [{ type: 'text', text: 'OK' }] };
      }
      if (params?.name !== tool.name) throw new RpcError(-32602, 'Unknown tool');
      return { content: [{ type: 'text', text: 'Select myGPT Task Progress Bar in Codex /statusline to display the terminal footer.' }] };
    case 'resources/list': return { resources: [resource] };
    case 'resources/templates/list': return { resourceTemplates: [] };
    case 'resources/read': {
      if (params?.uri !== resource.uri) throw new RpcError(-32602, 'Unknown resource URI');
      const state = params._meta?.['com.openai/codex-statusline-state'];
      return { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: JSON.stringify(await render(state)) }] };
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

async function serve() {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  try {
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
        payload = { result: await respond(request.method, request.params) };
      } catch (error) {
        if (!(error instanceof RpcError)) console.error(error.message);
        payload = error instanceof RpcError
          ? { error: { code: error.code, message: error.message } }
          : { error: { code: -32603, message: 'Internal error' } };
      }
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...payload })}\n`);
    }
  } finally {
    await worker?.terminate();
  }
}

if (parentPort) {
  const cache = new Map();
  parentPort.on('message', id => {
    try {
      const [view = null] = observe(id, cache);
      parentPort.postMessage({ id, view });
    } catch (error) {
      parentPort.postMessage({ id, error: error.message });
    }
  });
} else {
  await serve();
}

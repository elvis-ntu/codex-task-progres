import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { taskPercent } from './progress-math.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const sessions = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
const reports = path.join(root, '.reports');
const idPattern = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const validId = new RegExp(`^${idPattern}$`, 'i');
const rolloutName = new RegExp(`^rollout-.*-(${idPattern})\\.jsonl$`, 'i');
const statuses = new Map([['pending', 'pending'], ['in_progress', 'in_progress'],
  ['inProgress', 'in_progress'], ['completed', 'completed']]);
const tally = /^(\d+)\/(\d+)$/;

function units(text) {
  const match = tally.exec(text ?? '');
  if (!match) return null;
  const done = Number(match[1]);
  const total = Number(match[2]);
  return Number.isSafeInteger(total) && total > 0 && done <= total ? { done, total } : null;
}

export function parseReport(args) {
  const reset = args[0] === '--reset';
  const steps = [];
  for (let i = reset ? 1 : 0; i < args.length;) {
    const status = statuses.get(args[i++]);
    const title = args[i++]?.trim();
    if (!status || !title || title.length > 240 || /[\r\n]/.test(title)) {
      throw new Error('Expected a status and a quoted task title (up to 240 characters).');
    }
    const countArg = tally.test(args[i] ?? '') ? args[i++] : null;
    const count = units(countArg);
    if (countArg && !count) {
      throw new Error('Use a valid done/total count with a positive total.');
    }
    if (status === 'in_progress' && !count) {
      throw new Error('In-progress steps require a valid done/total count, for example 1/4.');
    }
    if (status === 'completed' && count && count.done < count.total) {
      throw new Error('A completed task must have all counted units verified.');
    }
    if (steps.some(step => step.title === title)) throw new Error('Each task title must be unique.');
    steps.push({ title, status, count });
  }
  if (!steps.length && !reset) throw new Error('Provide at least one step or --reset.');
  return { reset, steps };
}

// A short, explicit task update for CLI sessions without the native plan tool.
// Unknown counts stay unknown; a tool report is not independent evidence of completion.
export function parseTaskUpdate(input) {
  if (!input || !Array.isArray(input.tasks) || input.tasks.length > 50 ||
      (input.reset !== undefined && typeof input.reset !== 'boolean')) throw new Error('Invalid task update');
  const titles = new Set();
  const steps = input.tasks.map(task => {
    const title = typeof task?.title === 'string' ? task.title.trim() : '';
    const status = statuses.get(task?.status);
    if (!title || title.length > 240 || /[\p{Cc}\p{Cf}]/u.test(title) || !status || titles.has(title)) {
      throw new Error('Invalid or duplicate task title/status');
    }
    titles.add(title);
    const count = task.count ?? null;
    if (count !== null && (!Number.isSafeInteger(count.done) || !Number.isSafeInteger(count.total) ||
        count.done < 0 || count.total <= 0 || count.done > count.total ||
        (status === 'pending' && count.done !== 0) || (status === 'completed' && count.done !== count.total))) {
      throw new Error('Invalid verified count');
    }
    return { title, status, count: count === null ? null : { done: count.done, total: count.total } };
  });
  return { reset: input.reset === true, steps };
}

// Codex 0.172.0 persists ItemCompleted for paginated history and McpToolCallEnd for legacy history.
// Read the successful, thread-scoped completion rather than speculative calls or assistant prose.
function completedTaskUpdate(event) {
  if (event.type !== 'event_msg') return null;
  const payload = event.payload;
  let invocation, result;
  if (payload.type === 'item_completed' && ['McpToolCall', 'mcp_tool_call'].includes(payload.item?.type) &&
      payload.item.status === 'completed' && !payload.item.error) {
    invocation = payload.item;
    result = invocation.result;
  } else if (payload.type === 'mcp_tool_call_end') {
    invocation = payload.invocation;
    result = payload.result?.Ok;
  }
  if (!invocation || !result || result.isError || result.is_error ||
      (!Array.isArray(result.content) && !result.structuredContent && !result.structured_content)) return null;
  const local = invocation.server === 'task-progress' && invocation.tool === 'set_tasks';
  const name = typeof invocation.tool === 'string' ? invocation.tool : '';
  const output = result.structuredContent ?? result.structured_content;
  const cardResult = Array.isArray(output?.rows) && Number.isSafeInteger(output.completed) ||
    (Array.isArray(result.content) && result.content.some(part => part?.type === 'text' && /^(?:Tasks|任務進度) \d+\/\d+(?: · \d+%)?$/.test(part.text)));
  const card = (invocation.server === 'task-progress-card' && name === 'show_task_progress') ||
    (invocation.server === 'codex_apps' && /(?:^|[._-])show_task_progress$/.test(name) && cardResult);
  if (!local && !card) return null;
  try {
    const args = typeof invocation.arguments === 'string' ? json(invocation.arguments) : invocation.arguments;
    const update = parseTaskUpdate(args);
    return { ...update, reset: card || update.reset, source: local ? 'local' : 'card' };
  } catch { return null; }
}

function nativePlan(entries) {
  if (!Array.isArray(entries)) return null;
  return entries.flatMap(entry => {
    const status = statuses.get(entry?.status);
    const step = typeof entry?.step === 'string' ? entry.step.trim() : '';
    if (!status || !step) return [];
    const suffix = /\s+\[(\d+\/\d+)\]$/.exec(step);
    return [{ title: suffix ? step.slice(0, suffix.index) : step, status, count: units(suffix?.[1]) }];
  });
}

function updateSteps(previous, updates, time, replace) {
  const retained = replace ? new Map() : new Map(previous);
  for (const step of updates) {
    const old = previous.get(step.title);
    const status = step.status === 'completed' && step.count && step.count.done < step.count.total
      ? 'in_progress' : step.status;
    const started = status === 'pending' ? null : old?.started ??
      (status === 'in_progress' ? time : null);
    const ended = status === 'completed' ? old?.ended ?? time : null;
    retained.set(step.title, { ...step, status, started, ended });
  }
  return retained;
}

function json(line) {
  try { return JSON.parse(line); } catch { return null; }
}

function readUsage(state, payload) {
  const usage = state.usage ??= { context: null, fiveHour: null, weekly: null };
  const used = payload.info?.last_token_usage?.total_tokens;
  const capacity = payload.info?.model_context_window;
  if (Number.isSafeInteger(used) && used >= 0 && Number.isSafeInteger(capacity) && capacity > 0) {
    // Match Codex's effective context percentage, which reserves space for the prompt and tools.
    const baseline = 12000;
    const available = capacity - baseline;
    const remaining = Math.max(0, available - Math.max(0, used - baseline));
    const percent = available > 0 ? 100 - Math.round(100 * remaining / available) : 100;
    usage.context = { used, capacity, percent };
  }
  const limits = payload.rate_limits;
  if (limits?.limit_id !== 'codex') return;
  for (const window of [limits.primary, limits.secondary]) {
    const key = window?.window_minutes === 300 ? 'fiveHour' : window?.window_minutes === 10080 ? 'weekly' : null;
    if (!key || !Number.isFinite(window.used_percent) || window.used_percent < 0) continue;
    const resetsAt = Number.isSafeInteger(window.resets_at) && window.resets_at > 0 &&
      window.resets_at <= 8640000000000 ? window.resets_at * 1000 : null;
    usage[key] = { remaining: Math.max(0, Math.round(100 - window.used_percent)), resetsAt };
  }
}

export function readEvent(state, event) {
  const payload = event?.payload;
  if (!payload) return;
  const time = Date.parse(event.timestamp);
  if (event.type === 'session_meta') {
    state.project = typeof payload.cwd === 'string' ? path.basename(payload.cwd) : '';
    state.child = typeof payload.source === 'object' && Boolean(payload.source?.subagent);
    return;
  }
  if (!Number.isFinite(time) || state.child) return;

  const eventType = event.type === 'event_msg' ? payload.type : '';
  if (eventType === 'token_count') readUsage(state, payload);
  if (eventType === 'task_started' || eventType === 'turn_started') {
    if (!payload.turn_id || (payload.root_turn_id && payload.root_turn_id !== payload.turn_id)) return;
    if (state.turn?.id === payload.turn_id) return;
    state.turn = { id: payload.turn_id, started: time, touched: time, ended: null, status: 'running',
      native: new Map(), planCalls: new Map(), reported: new Map(), reportOffset: 0, hasReports: false };
    return;
  }
  const turn = state.turn;
  if (!turn || turn.ended !== null || (payload.turn_id && payload.turn_id !== turn.id)) return;
  turn.touched = Math.max(turn.touched, time);
  if (['task_complete', 'turn_complete', 'turn_aborted'].includes(eventType)) {
    turn.ended = time;
    turn.status = eventType === 'turn_aborted' ? 'interrupted' : 'ended';
    turn.failed = turn.status === 'ended' && Boolean(payload.error);
    turn.planCalls.clear();
    return;
  }

  let plan = null;
  if (eventType === 'plan_update') plan = nativePlan(payload.plan);
  if (event.type === 'response_item' && payload.type === 'function_call' &&
      payload.name === 'update_plan' && payload.call_id) {
    const proposed = nativePlan(json(payload.arguments)?.plan);
    if (proposed) turn.planCalls.set(payload.call_id, proposed);
  }
  if (event.type === 'response_item' && payload.type === 'function_call_output' &&
      payload.output === 'Plan updated') {
    plan = turn.planCalls.get(payload.call_id);
    turn.planCalls.delete(payload.call_id);
  }
  if (eventType === 'item_completed' &&
      ['McpToolCall', 'DynamicToolCall', 'mcp_tool_call', 'dynamic_tool_call'].includes(payload.item?.type) &&
      (payload.item.tool === 'update_plan' || payload.item.tool?.endsWith('__update_plan')) &&
      payload.item.status === 'completed' && !payload.item.result?.isError) {
    const args = payload.item.arguments;
    plan = nativePlan((typeof args === 'string' ? json(args) : args)?.plan);
  }
  if (plan) {
    turn.native = updateSteps(turn.native, plan, time, true);
    turn.planSource = 'native';
    return;
  }
  const fallback = completedTaskUpdate(event);
  // Existing snapshots remain compatible but never override a native plan or explicit local report.
  if (fallback && (fallback.source === 'local' || !turn.planSource || turn.planSource === 'card')) {
    const merged = updateSteps(turn.native, fallback.steps, time, fallback.reset);
    if (merged.size <= 50) {
      turn.native = merged;
      turn.planSource = fallback.source;
    }
  }
}

function applyReport(turn, report) {
  if (!Array.isArray(report?.steps) || !Number.isFinite(report.time)) return;
  turn.hasReports = true;
  turn.touched = Math.max(turn.touched, report.time);
  turn.reported = updateSteps(report.reset ? new Map() : turn.reported, report.steps, report.time, false);
}

export function summarize(turn, now = Date.now()) {
  const tasks = [...(turn.hasReports ? turn.reported : turn.native).values()];
  const running = turn.ended === null;
  const clock = turn.ended ?? now;
  const elapsed = start => Math.max(0, Math.floor((clock - start) / 1000));
  let sum = 0;
  let known = 0;
  let completed = 0;
  const finishedTimes = [];
  const rows = tasks.map(task => {
    const percent = taskPercent(task);
    let seconds = null;
    if (task.status === 'completed') {
      completed++;
      if (task.started !== null) {
        seconds = Math.max(0, Math.floor((task.ended - task.started) / 1000));
        finishedTimes.push(seconds);
      }
    }
    if (task.status === 'in_progress' && task.started !== null) seconds = elapsed(task.started);
    if (percent !== null) { sum += percent; known++; }
    return { title: task.title, status: task.status, percent, count: task.count, seconds };
  });
  const remaining = tasks.length - completed;
  const eta = running && remaining && finishedTimes.length
    ? Math.round(finishedTimes.reduce((a, b) => a + b, 0) / finishedTimes.length * remaining)
    : null;
  const percent = known ? Math.min(completed === tasks.length ? 100 : 99, Math.round(sum / known)) : null;
  return { tasks: rows, completed, percent,
    hasUnknown: known < tasks.length, eta, status: turn.status, elapsed: elapsed(turn.started) };
}

// Read only newly appended complete lines. Leave partial UTF-8 lines for the next poll.
function consume(file, offset, onLine) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const limit = fs.fstatSync(fd).size;
    const buffer = Buffer.allocUnsafe(128 * 1024);
    let parts = [];
    let position = offset;
    while (position < limit) {
      const length = fs.readSync(fd, buffer, 0, Math.min(buffer.length, limit - position), position);
      if (!length) break;
      let start = 0;
      for (let end = buffer.indexOf(10, start); end >= 0 && end < length; end = buffer.indexOf(10, start)) {
        const piece = buffer.subarray(start, end);
        const line = parts.length ? Buffer.concat([...parts, piece]) : piece;
        onLine(line.toString('utf8'));
        parts = [];
        start = end + 1;
        offset = position + start;
      }
      if (start < length && position + length < limit) parts.push(Buffer.from(buffer.subarray(start, length)));
      position += length;
    }
    return offset;
  } catch (error) {
    if (['ENOENT', 'EBUSY', 'EPERM', 'EACCES'].includes(error.code)) return offset;
    throw error;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function discover(onlyId) {
  const files = [];
  let entries;
  try { entries = fs.readdirSync(sessions, { recursive: true, withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return files; throw error; }
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const id = rolloutName.exec(entry.name)?.[1].toLowerCase();
    if (!id || (onlyId && onlyId !== id)) continue;
    const file = path.join(entry.parentPath, entry.name);
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat) files.push({ id, file, modified: stat.mtimeMs, size: stat.size });
  }
  return files.sort((a, b) => b.modified - a.modified);
}

function poll(file, old = {}, includeUsage = false) {
  const state = file.file !== old.file || file.size < (old.offset ?? 0) || Boolean(old.includeUsage) !== includeUsage
    ? { file: file.file, includeUsage } : old;
  const offset = state.offset ?? 0;
  if (file.size > offset && file.size !== state.size) {
    state.offset = consume(file.file, offset, line => {
      if (/"(?:session_meta|task_started|turn_started|task_complete|turn_complete|turn_aborted|plan_update|update_plan|Plan updated)"|__update_plan"/.test(line) || line.includes('show_task_progress') || line.includes('"set_tasks"') || (includeUsage && line.includes('"token_count"'))) {
        readEvent(state, json(line));
      } else if (state.turn && state.turn.ended === null) {
        const timestamp = /^\{"timestamp"\s*:\s*"([^"]+)"/.exec(line)?.[1];
        const time = Date.parse(timestamp);
        if (Number.isFinite(time)) state.turn.touched = Math.max(state.turn.touched, time);
      }
    });
  }
  state.size = state.offset === file.size ? file.size : null;
  return state;
}

function reportFile(thread, turn) {
  return path.join(reports, `${thread}_${turn}.jsonl`);
}

export function observe(onlyId, cache, { includeUsage = false } = {}) {
  onlyId = onlyId?.toLowerCase();
  const now = Date.now();
  const cachedFile = onlyId && cache.get(onlyId)?.file;
  const stat = cachedFile && fs.statSync(cachedFile, { throwIfNoEntry: false });
  const files = stat ? [{ id: onlyId, file: cachedFile, modified: stat.mtimeMs, size: stat.size }] : discover(onlyId);
  const days = 3 * 86400_000;
  const candidates = files.filter((file, index) => onlyId || index < 12 ||
    now - file.modified < days || cache.get(file.id)?.size !== file.size && cache.has(file.id));
  const views = [];
  for (const file of candidates) {
    const state = poll(file, cache.get(file.id), includeUsage);
    cache.set(file.id, state);
    const turn = state.turn;
    if (!turn || state.child) continue;
    if (validId.test(turn.id)) {
      turn.reportOffset = consume(reportFile(file.id, turn.id), turn.reportOffset, line => applyReport(turn, json(line)));
    }
    const progress = summarize(turn, now);
    const stale = turn.ended === null && now - turn.touched >= 30 * 60_000;
    const view = { id: file.id, project: state.project, touched: turn.touched, stale, ...progress,
      turnId: turn.id, startedAt: turn.started, endedAt: turn.ended, failed: Boolean(turn.failed) };
    if (includeUsage) view.usage = state.usage ?? null;
    views.push(view);
  }
  return views.sort((a, b) => Number(b.status === 'running' && !b.stale) -
    Number(a.status === 'running' && !a.stale) || b.touched - a.touched);
}

function writeReport(args) {
  const report = parseReport(args);
  const thread = process.env.CODEX_THREAD_ID?.toLowerCase();
  if (!validId.test(thread ?? '')) throw new Error('Run this command inside a local Codex task.');
  const file = discover(thread)[0];
  const turn = file ? poll(file).turn : null;
  if (!turn || turn.ended !== null || !validId.test(turn.id)) {
    throw new Error('No active turn found for this Codex thread.');
  }
  fs.mkdirSync(reports, { recursive: true });
  fs.appendFileSync(reportFile(thread, turn.id), `${JSON.stringify({ ...report, time: Date.now() })}\n`);
  console.log('Task progress updated.');
}

function demo() {
  const now = Date.now();
  const turn = { started: now - 210_000, touched: now, ended: null, status: 'running', hasReports: true, reported: new Map() };
  applyReport(turn, { ...parseReport(['in_progress', '確認 Codex 的進度事件', '0/3',
    'pending', '實作桌面進度面板', 'pending', '測試即時更新', 'pending', '整理安裝方式']), time: now - 195_000 });
  applyReport(turn, { ...parseReport(['completed', '確認 Codex 的進度事件', '3/3',
    'in_progress', '實作桌面進度面板', '3/5']), time: now - 85_000 });
  return () => [{ id: 'demo', project: '示範', stale: false, ...summarize(turn) }];
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'report') return writeReport(args);
  if (!['watch', 'snapshot', 'demo'].includes(command) || args.length > 1 ||
      (args.length && (!validId.test(args[0]) || command === 'demo'))) {
    throw new Error('Usage: progress.mjs watch|snapshot [thread-id], demo, or report <status> <title> [done/total].');
  }
  const cache = new Map();
  const snapshot = command === 'demo' ? demo() : () => observe(args[0], cache);
  const emit = () => process.stdout.write(`${JSON.stringify(snapshot())}\n`);
  emit();
  if (command !== 'snapshot') setInterval(() => {
    try { emit(); } catch (error) { console.error(error.message); process.exit(1); }
  }, 1000);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

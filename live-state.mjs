import { createHash } from 'node:crypto';
import { capabilityPattern, createViewToken } from './mobile-access.mjs';

const turnPattern = /^[a-zA-Z0-9_-]{8,80}$/;
const taskStatuses = new Set(['pending', 'in_progress', 'completed']);
const turnStatuses = new Set(['running', 'ended', 'interrupted']);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const seconds = ms => Math.max(0, Math.floor(ms / 1000));

function channelId(channel) {
  if (typeof channel !== 'string' || !capabilityPattern.test(channel)) throw new Error('Invalid channel');
  // Never retain or log the bearer capability itself on the server.
  return createHash('sha256').update(channel).digest('hex');
}

function validate(report) {
  if (!report || !turnPattern.test(report.turnId ?? '') || !integer(report.sequence) ||
      !turnStatuses.has(report.status) || (report.patch !== undefined && typeof report.patch !== 'boolean') || !Array.isArray(report.tasks) || report.tasks.length > 50) {
    throw new Error('Invalid report');
  }
  const titles = new Set();
  return report.tasks.map(task => {
    if (!task || typeof task.title !== 'string' || !task.title.trim() || task.title.length > 240 ||
        /[\p{Cc}\p{Cf}]/u.test(task.title) || !taskStatuses.has(task.status)) throw new Error('Invalid task');
    const title = task.title.trim();
    if (titles.has(title)) throw new Error('Invalid duplicate task title');
    titles.add(title);
    const count = task.count ?? null;
    if (count !== null && (!integer(count.done) || !integer(count.total) || count.total === 0 ||
        count.done > count.total || (task.status === 'pending' && count.done !== 0) ||
        (task.status === 'completed' && count.done !== count.total))) throw new Error('Invalid count');
    return { title, status: task.status, count: count && { done: count.done, total: count.total } };
  });
}

export function createProgressStore({ clock = Date.now, ttlMs = 24 * 60 * 60 * 1000, maxChannels = 128 } = {}) {
  const channels = new Map();
  // Both maps contain hashes only. A read capability never resolves through the write path.
  const views = new Map();
  function purge(now) {
    for (const [id, record] of channels) {
      if (now - record.touched < ttlMs) continue;
      channels.delete(id);
      views.delete(record.viewId);
    }
  }
  function read(channel) {
    const id = channelId(channel), now = clock();
    purge(now);
    return snapshot(channels.get(id), now);
  }
  function readView(viewToken) {
    if (typeof viewToken !== 'string' || !capabilityPattern.test(viewToken)) throw new Error('Invalid view token');
    const id = channelId(viewToken), now = clock();
    purge(now);
    return snapshot(channels.get(views.get(id)), now);
  }
  function snapshot(state, now) {
    if (!state) return null;
    const end = state.endedAt ?? now;
    const tasks = state.tasks.map(({ activeSince, spent, measured, ...task }) => ({
      ...task, seconds: measured ? seconds(spent + (activeSince === null ? 0 : Math.max(0, end - activeSince))) : null,
    }));
    const completed = tasks.filter(task => task.status === 'completed').length;
    const values = tasks.map(task => task.status === 'completed' ? 100 : task.status === 'pending' ? 0 :
      task.count ? Math.min(99, Math.floor(100 * task.count.done / task.count.total)) : null);
    const hasUnknown = values.includes(null);
    const percent = !tasks.length || hasUnknown ? null : Math.min(completed === tasks.length ? 100 : 99,
      Math.round(values.reduce((a, b) => a + b, 0) / tasks.length));
    return { turnId: state.turnId, status: state.status, elapsed: seconds(end - state.startedAt),
      tasks, completed, hasUnknown, percent };
  }
  function report(channel, input) {
    const id = channelId(channel), now = clock();
    const tasks = validate(input);
    purge(now);
    if (views.has(id)) throw new Error('Read-only capability cannot report progress');
    let state = channels.get(id);
    if (!state || state.turnId !== input.turnId) {
      if (state?.retired.has(input.turnId)) throw new Error('Turn retired');
      if (input.sequence !== 0 || input.status !== 'running') throw new Error('New turn must begin with sequence 0 and running status');
      if (!state && channels.size >= maxChannels) throw new Error('Channel capacity reached');
      const retired = new Set(state?.retired);
      if (state) retired.add(state.turnId);
      if (retired.size > 128) retired.delete(retired.values().next().value);
      state = { viewId: channelId(createViewToken(channel)), turnId: input.turnId, sequence: -1, status: 'running', startedAt: now,
        endedAt: null, touched: now, retired, tasks: [] };
    }
    if (state.status !== 'running') throw new Error('Turn already ended');
    if (input.sequence <= state.sequence) throw new Error('Stale sequence');
    const previous = new Map(state.tasks.map(task => [task.title, task]));
    // A delta replaces only the named rows, preserves their order, and adds new rows at the end.
    // Legacy clients omit patch and still replace the full plan. An empty final delta retains all rows.
    const incoming = new Map(tasks.map(task => [task.title, task]));
    const combined = input.patch ? [...state.tasks.map(task => incoming.get(task.title) ?? task),
      ...tasks.filter(task => !previous.has(task.title))] : tasks;
    if (combined.length > 50) throw new Error('Too many tasks');
    state.tasks = combined.map(task => {
      const old = previous.get(task.title);
      let spent = old?.spent ?? 0;
      let activeSince = old?.activeSince ?? null;
      let measured = old?.measured ?? false;
      if (task.status === 'in_progress' && input.status === 'running') {
        if (activeSince === null) activeSince = now;
        measured = true;
      } else if (activeSince !== null) {
        spent += Math.max(0, now - activeSince);
        activeSince = null;
      }
      return { ...task, spent, activeSince, measured };
    });
    state.sequence = input.sequence;
    state.status = input.status;
    state.endedAt = input.status === 'running' ? null : now;
    state.touched = now;
    channels.set(id, state);
    views.set(state.viewId, id);
    return read(channel);
  }
  return { report, read, readView };
}

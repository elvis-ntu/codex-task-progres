import { z } from 'zod';
import { taskPercent } from './progress-math.mjs';
import { colors, duration } from './progress-theme.mjs';

export const cardResource = {
  name: 'progress-card', uri: 'ui://codex-task-progress/candy.html', mimeType: 'text/html;profile=mcp-app',
};
export const cardTool = {
  name: 'show_task_progress',
  title: 'Show Task Progress',
  description: 'Render a read-only progress card for the current checkpoint from the full milestone list. Pass only observed counts and measured durations. Use again when progress changes materially.',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  _meta: { ui: { resourceUri: cardResource.uri, visibility: ['model'] } },
};
const count = z.object({ done: z.number().int().nonnegative(), total: z.number().int().positive() })
  .refine(({ done, total }) => done <= total, 'Done must be at most total.');
const seconds = z.number().int().nonnegative();
const taskStatus = z.enum(['pending', 'in_progress', 'completed']);
const turnStatus = z.enum(['running', 'ended', 'interrupted']);
const languages = z.enum(['en', 'zh-TW']);
export const cardInput = z.object({
  tasks: z.array(z.object({
    title: z.string().trim().min(1).max(240),
    status: taskStatus,
    count: count.optional(),
    seconds: seconds.optional(),
  })).min(1).max(50),
  status: turnStatus.optional(),
  elapsed: seconds.optional(),
  language: languages.optional(),
});
export const cardOutput = z.object({
  rows: z.array(z.object({
    title: z.string(),
    status: taskStatus,
    percent: z.number().nullable(),
    count: z.string().nullable(),
    duration: z.string().nullable(),
  })),
  completed: z.number().int(),
  percent: z.number().nullable(),
  running: z.boolean(),
  eta: z.string().nullable(),
  language: languages,
  status: turnStatus.optional(),
  elapsed: z.string().nullable(),
});

export function snapshot({ tasks, status, elapsed, language = 'en' }) {
  const rows = tasks.map(task => ({
    title: task.title,
    status: task.status,
    percent: taskPercent(task),
    count: task.count ? `${task.count.done}/${task.count.total}` : null,
    duration: task.seconds === undefined ? null : duration(task.seconds),
  }));
  const completed = rows.filter(task => task.status === 'completed').length;
  const finishedTimes = tasks.filter(task => task.status === 'completed' && task.seconds !== undefined);
  const running = status ? status === 'running' : completed < rows.length;
  const remaining = rows.length - completed;
  const eta = running && remaining && finishedTimes.length
    ? duration(Math.round(finishedTimes.reduce((sum, task) => sum + task.seconds, 0) / finishedTimes.length * remaining))
    : null;
  const percent = rows.some(task => task.percent === null) ? null
    : Math.round(rows.reduce((sum, task) => sum + task.percent, 0) / rows.length);
  return { rows, completed, percent, running, eta, language, status,
    elapsed: elapsed === undefined ? null : duration(elapsed) };
}

export function cardHtml(template, notice, preview = null) {
  const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
  return template.replace('<!-- NOTICE -->', () => `<!--\n${notice}-->`)
    .replace('/* THEME */ null', () => json(colors))
    .replace('/* PREVIEW */ null', () => json(preview));
}

export function cardResult(parameters) {
  const view = snapshot(parameters);
  const completion = `${view.completed}/${view.rows.length}${view.percent === null ? '' : ` · ${view.percent}%`}`;
  const summary = view.language === 'zh-TW' ? `任務進度 ${completion}` : `Tasks ${completion}`;
  return { structuredContent: view, content: [{ type: 'text', text: summary }] };
}

export const demo = snapshot({ tasks: [
  { title: 'Update README', status: 'in_progress', count: { done: 1, total: 2 }, seconds: 300 },
  { title: 'Verify results', status: 'pending' },
  { title: 'Scan folders', status: 'completed', seconds: 120 },
  { title: 'Organize file layout', status: 'completed', seconds: 180 },
] });

import { duration } from './progress-theme.mjs';
import { taskPercent } from './progress-math.mjs';

const labels = {
  en: {
    region: 'Task progress', working: 'Working', ended: 'Turn ended',
    interrupted: 'Interrupted', failed: 'Turn failed',
    unavailable: 'Connection lost · last report', unreported: 'No progress report', stopped: 'Stopped · timer only',
    unpaired: 'Open extension to enable global setup', waiting: 'Paired · waiting for MCP report',
    completed: 'Complete', in_progress: 'In progress', pending: 'Pending',
    total: (done, count) => done + '/' + count + ' tasks complete',
    taskCompletion: 'Completed tasks (not total workload)', taskRate: value => value + '% tasks',
    reportedProgress: 'Average reported task progress', activity: 'Working; percentage unknown',
  },
  'zh-TW': {
    region: '任務進度', working: '處理中', ended: '本輪已結束',
    interrupted: '已中斷', failed: '本輪失敗',
    unavailable: '連線中斷 · 最後回報', unreported: '未收到進度回報', stopped: '工作已停止 · 僅計時',
    unpaired: '開啟擴充套件啟用全域設定', waiting: '已配對 · 等待 MCP 回報',
    completed: '已完成', in_progress: '進行中', pending: '待處理',
    total: (done, count) => done + ' / ' + count + ' 項完成',
    taskCompletion: '已完成任務比例（非總工作量）', taskRate: value => '任務 ' + value + '%',
    reportedProgress: '各任務已回報進度平均值', activity: '處理中，百分比未知',
  },
};
const icons = { completed: '✓', in_progress: '●', pending: '○' };
const mounted = new WeakMap();

// The owning conversation UI supplies its composer and sends snapshots from observe().
export function mountComposerProgress(composer, { language = 'en' } = {}) {
  if (!composer.parentElement) throw new Error('Mount progress after adding the composer to the conversation.');
  if (mounted.has(composer)) return mounted.get(composer);
  const strings = labels[language] ?? labels.en;
  const element = (tag, className, value) => {
    const node = composer.ownerDocument.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };

  const panel = element('section', 'ctp-progress');
  panel.hidden = true;
  panel.setAttribute('aria-label', strings.region);
  const summary = element('div', 'ctp-summary');
  const status = element('span', 'ctp-status');
  status.setAttribute('role', 'status');
  const time = element('span', 'ctp-time');
  const percentLabel = element('span', 'ctp-percent');
  summary.append(status, time, percentLabel);
  const bar = element('progress', 'ctp-bar');
  bar.max = 100;
  bar.setAttribute('aria-label', strings.region);
  const list = element('ul', 'ctp-list');
  panel.append(summary, bar, list);
  composer.before(panel);

  const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const rows = new Map();

  // Keep each row and its animation alive across timer-only polling updates.
  function createTaskRow() {
    const row = element('li', 'ctp-task');
    const icon = element('span', 'ctp-icon');
    icon.setAttribute('role', 'img');
    const title = element('span', 'ctp-task-title');
    const track = element('span', 'ctp-task-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = element('span', 'ctp-task-fill');
    track.append(fill);
    const fraction = element('span', 'ctp-task-percent');
    const metric = element('span', 'ctp-task-count');
    const elapsed = element('span', 'ctp-time');
    row.append(icon, title, track, fraction, metric, elapsed);
    return {
      row,
      update(task, running) {
        row.dataset.status = task.status;
        setText(icon, icons[task.status]);
        icon.setAttribute('aria-label', strings[task.status]);
        setText(title, task.title);
        title.title = task.title;
        const count = task.count ? task.count.done + '/' + task.count.total : '';
        const seconds = task.seconds == null ? '' : duration(task.seconds);
        setText(metric, count);
        metric.title = count;
        setText(elapsed, seconds);
        elapsed.title = seconds;
        const percent = taskPercent(task);
        // Unknown work has a moving activity indicator, never an invented fill.
        const indeterminate = running && task.status === 'in_progress' && percent === null;
        track.dataset.indeterminate = String(indeterminate);
        const width = (percent ?? 0) + '%';
        if (fill.style.width !== width) fill.style.width = width;
        setText(fraction, percent === null ? '—' : percent + '%');
        fraction.title = indeterminate ? strings.activity : fraction.textContent;
      },
    };
  }

  let previousTurn;
  const progress = {
    update(snapshot) {
      panel.hidden = snapshot == null;
      if (snapshot == null) return;
      const { tasks, completed, hasUnknown, turnId } = snapshot;
      const current = snapshot.status === 'running' ? strings.working
        : snapshot.failed ? strings.failed : strings[snapshot.status];
      const label = tasks.length ? current + ' · ' + strings.total(completed, tasks.length) : current;
      setText(status, label);
      status.title = label;
      setText(time, duration(snapshot.elapsed));
      const running = snapshot.status === 'running';
      // If exact subtask counts are missing, show the *completed task ratio*.
      // It is a verified milestone count, not a guess at total workload.
      const hasReportedPercent = tasks.length > 0 && !hasUnknown && Number.isFinite(snapshot.percent);
      const percent = tasks.length ? (hasReportedPercent
        ? Math.min(completed === tasks.length ? 100 : 99, snapshot.percent)
        : Math.floor(100 * completed / tasks.length)) : null;
      bar.hidden = !tasks.length && !running;
      percentLabel.hidden = percent === null;
      if (percent !== null) {
        bar.value = percent;
        bar.setAttribute('aria-label', hasReportedPercent ? strings.reportedProgress : strings.taskCompletion);
        setText(percentLabel, hasReportedPercent ? percent + '%' : strings.taskRate(percent));
        percentLabel.title = hasReportedPercent ? strings.reportedProgress : strings.taskCompletion;
      } else {
        bar.removeAttribute('value');
        bar.setAttribute('aria-label', strings.activity);
        setText(percentLabel, '');
        percentLabel.title = '';
      }
      const sameTurn = previousTurn === turnId;
      const scrollTop = sameTurn ? list.scrollTop : 0;
      if (!sameTurn) rows.clear();
      const nextRows = new Map();
      const ordered = tasks.map(task => {
        const entry = rows.get(task.title) ?? createTaskRow();
        entry.update(task, running);
        nextRows.set(task.title, entry);
        return entry.row;
      });
      rows.clear();
      for (const [key, entry] of nextRows) rows.set(key, entry);
      list.hidden = tasks.length === 0;
      // Do not detach rows when the order is unchanged; CSS activity continues.
      if (list.children.length !== ordered.length || ordered.some((row, i) => list.children[i] !== row)) {
        list.replaceChildren(...ordered);
      }
      list.scrollTop = scrollTop;
      previousTurn = turnId;
    },
    dispose() {
      panel.remove();
      if (mounted.get(composer) === progress) mounted.delete(composer);
    },
  };
  mounted.set(composer, progress);
  return progress;
}

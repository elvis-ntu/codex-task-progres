import { duration } from './progress-theme.mjs';
import { taskPercent } from './progress-math.mjs';

const labels = {
  en: {
    region: 'Task progress', idle: 'Task progress · Ready', unpaired: 'Task progress · Open extension to pair', working: 'Working', ended: 'Turn ended',
    interrupted: 'Interrupted', failed: 'Turn failed',
    unavailable: 'Connection lost · last report', unreported: 'No progress report', stopped: 'Stopped · timer only',
    completed: 'Complete', in_progress: 'In progress', pending: 'Pending',
    total: (done, count) => done + '/' + count + ' tasks complete',
  },
  'zh-TW': {
    region: '任務進度', idle: '任務進度 · 等待工作', unpaired: '任務進度 · 請先開啟擴充套件配對', working: '處理中', ended: '本輪已結束',
    interrupted: '已中斷', failed: '本輪失敗',
    unavailable: '連線中斷 · 最後回報', unreported: '未收到進度回報', stopped: '工作已停止 · 僅計時',
    completed: '已完成', in_progress: '進行中', pending: '待處理',
    total: (done, count) => done + ' / ' + count + ' 項完成',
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

  function taskRow(task) {
    const row = element('li', 'ctp-task');
    row.dataset.status = task.status;
    const icon = element('span', 'ctp-icon', icons[task.status]);
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', strings[task.status]);
    const title = element('span', 'ctp-task-title', task.title);
    title.title = task.title;
    const count = task.count ? task.count.done + '/' + task.count.total : '';
    const metric = element('span', 'ctp-task-count', count);
    const elapsed = element('span', 'ctp-time', task.seconds == null ? '' : duration(task.seconds));
    const percent = taskPercent(task);
    const track = element('span', 'ctp-task-track');
    track.setAttribute('aria-hidden', 'true');
    if (percent === null) track.hidden = true;
    else {
      const fill = element('span', 'ctp-task-fill');
      fill.style.width = percent + '%';
      track.append(fill);
    }
    const fraction = element('span', 'ctp-task-percent', percent === null ? '—' : percent + '%');
    row.append(icon, title, track, fraction, metric, elapsed);
    return row;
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
      if (status.textContent !== label) status.textContent = label;
      time.hidden = ['idle', 'unpaired'].includes(snapshot.status);
      time.textContent = time.hidden ? '' : duration(snapshot.elapsed);
      const percent = tasks.length && !hasUnknown && Number.isFinite(snapshot.percent)
        ? Math.min(completed === tasks.length ? 100 : 99, snapshot.percent) : null;
      bar.hidden = percent === null;
      percentLabel.hidden = percent === null;
      if (percent !== null) {
        bar.value = percent;
        percentLabel.textContent = percent + '%';
      } else {
        percentLabel.textContent = '';
      }
      const scrollTop = previousTurn === turnId ? list.scrollTop : 0;
      list.hidden = tasks.length === 0;
      list.replaceChildren(...tasks.map(taskRow));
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

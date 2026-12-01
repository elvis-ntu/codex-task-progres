import { channelPattern, serverOrigin } from './thread.mjs';
import { normalizeMode, needsRelay } from './mode.mjs';

const empty = (status, elapsed) =>
  ({ turnId: 'observed', status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null });
const integer = n => Number.isSafeInteger(n) && n >= 0;

function validSnapshot(view) {
  return view === null || (view && typeof view.turnId === 'string' &&
    ['running', 'ended', 'interrupted'].includes(view.status) && integer(view.elapsed) &&
    Array.isArray(view.tasks) && view.tasks.length <= 50 &&
    view.tasks.every(t => t && typeof t.title === 'string' && t.title.length <= 240 &&
      ['pending', 'in_progress', 'completed'].includes(t.status) &&
      (t.count == null || (integer(t.count.done) && integer(t.count.total) &&
        t.count.total > 0 && t.count.done <= t.count.total)) &&
      (t.seconds == null || integer(t.seconds))) &&
    view.completed === view.tasks.filter(t => t.status === 'completed').length &&
    typeof view.hasUnknown === 'boolean' &&
    (view.percent === null || (Number.isFinite(view.percent) && view.percent >= 0 && view.percent <= 100)));
}

// All fetches run inside the extension page, not the ChatGPT page.
export async function readPairSnapshot(pair, fetcher = fetch) {
  if (!pair) return { paired: false };
  const mode = normalizeMode(pair.mode);
  if (!needsRelay(mode)) return { paired: true, mode, snapshot: null };
  if (!channelPattern.test(pair.channel ?? '') || !pair.origin ||
      serverOrigin(pair.origin) !== pair.origin) return { paired: true, mode, error: true };
  try {
    const response = await fetcher(pair.origin + '/progress-state', {
      headers: { Authorization: 'Bearer ' + pair.channel },
      credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error('HTTP error');
    const snapshot = await response.json();
    if (!validSnapshot(snapshot)) throw new Error('Invalid snapshot');
    return { paired: true, mode, snapshot };
  } catch { return { paired: true, mode, error: true }; }
}

// The stop control is only evidence for a timer, never for task completion.
export function createPanelModel() {
  let last, observed, wasBusy;
  function reset() { last = observed = null; wasBusy = null; }
  reset();
  return {
    reset,
    update({ snapshot = null, error = false, busy = null, mode, now = Date.now() }) {
      if (busy === true && wasBusy !== true &&
          (!snapshot || snapshot.turnId === last?.turnId || snapshot.status !== 'running')) {
        observed = { started: now, suppressed: snapshot?.turnId ?? last?.turnId };
      }
      if (observed && snapshot && snapshot.turnId !== observed.suppressed) observed = null;
      if (observed && busy === false && wasBusy === true) observed.ended = now;
      if (busy !== null) wasBusy = busy;
      if (error) return last ? { ...last, status: 'unavailable' } : empty('unavailable', 0);
      if (snapshot) last = snapshot;
      if (!observed) return snapshot;
      const elapsed = Math.max(0, Math.floor(((observed.ended ?? now) - observed.started) / 1000));
      return empty(observed.ended != null ? (mode === 'eco' ? 'stopped' : 'unreported') : 'running', elapsed);
    },
  };
}

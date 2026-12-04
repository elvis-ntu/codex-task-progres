// Browser-local turn state. A sent message starts a new observation even if
// the model never calls MCP. Old server snapshots cannot revive retired rows.
export function emptyProgress(status, elapsed = 0, id = 'observed') {
  return { turnId: id, status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null };
}

export function createTurnLifecycle({ clock = Date.now, idleGraceMs = 2500 } = {}) {
  let report = null, local = null, hostBusy = false, unavailable = false, epoch = 0;
  const retired = new Set();
  let idleSince = null, idleReport = null, locallyInterrupted = false, offlineAt = null;
  function clearIdle() { idleSince = idleReport = null; }
  // Polling changes elapsed/seconds even without a report. Only compare verified
  // task content (not clocks) to distinguish progress from an idle relay snapshot.
  function taskSignature(view) {
    return JSON.stringify(view.tasks.map(({title,status,count}) =>
      [title,status,count?.done ?? null,count?.total ?? null]));
  }
  // The host lifecycle owns the display; the relay owns verified task data.
  // Keep the last observed snapshot, never promote unfinished rows to completed.
  function settleIdle(now) {
    if (hostBusy || report?.status !== 'running') return false;
    if (idleSince === null) { idleSince = now; idleReport = report; }
    if (now - idleSince < idleGraceMs) return false;
    report = { ...idleReport, status: 'interrupted' };
    locallyInterrupted = true;
    clearIdle();
    return true;
  }
  function retire(id) {
    if (!id) return;
    retired.add(id);
    if (retired.size > 128) retired.delete(retired.values().next().value);
  }
  function reset() {
    report = local = null; hostBusy = unavailable = false; retired.clear(); epoch++;
    clearIdle(); locallyInterrupted = false; offlineAt = null;
  }
  function begin(source = 'send') {
    const now = clock();
    // The same trusted action can trigger both click/Enter and form submit.
    if (source === 'send' && local?.source === 'send' && !local.seenBusy &&
        !report && local.endedAt === null && now - local.startedAt < 250) return false;
    const baselineKnown = Boolean(report || retired.size);
    retire(report?.turnId);
    report = null; unavailable = false;
    clearIdle(); locallyInterrupted = false; offlineAt = null;
    local = { id: 'observed-' + (++epoch), source, startedAt: now, endedAt: null, seenBusy: false, baselineKnown };
    return true;
  }
  function observeBusy(busy) {
    const now = clock();
    let changed = busy !== hostBusy;
    if (busy && !hostBusy) {
      // A send may be followed by the stop control appearing; do not reset twice.
      if (local && (local.endedAt === null || (!local.seenBusy && !report && now - local.startedAt < 10000))) {
        local.endedAt = null;
      } else if (locallyInterrupted && report) {
        // Host activity may resume after a tool approval. No trusted new send
        // or new report ID has been seen, so do not retire this MCP turn.
        // Keep the last confirmed rows frozen until fresh task data arrives.
        if (local) local.endedAt = null;
      } else if (report?.status === 'running') {
        // Attached to a running MCP turn before the host control became visible.
        if (local) local.endedAt = null;
      } else {
        begin('host');
      }
      if (local) local.seenBusy = true;
    }
    if (!busy && local && local.endedAt === null &&
        (hostBusy || (!local.seenBusy && !report && now - local.startedAt >= idleGraceMs))) {
      local.endedAt = now;
      changed = true;
    }
    hostBusy = busy;
    if (busy) clearIdle();
    else if (settleIdle(now)) changed = true;
    return changed;
  }
  function receive(view, { busy, error = false }) {
    observeBusy(busy);
    // If attached mid-stream with no baseline, an already-ended report may be
    // from the previous turn. Do not present it as the active turn.
    if (!error && view && local?.source === 'host' && !local.baselineKnown && !report &&
        view.status !== 'running' && hostBusy) retire(view.turnId);
    // Always check retirement, including after the local timer has stopped.
    if (!error && view && !retired.has(view.turnId)) {
      if (report?.turnId !== view.turnId) {
        retire(report?.turnId);
        clearIdle(); locallyInterrupted = false;
        report = view;
      } else if (report.status === 'running' || (locallyInterrupted &&
          (view.status !== 'running' || taskSignature(view) !== taskSignature(report)))) {
        // Verified task changes are authoritative even when the host Stop
        // control is hidden. Refresh the idle baseline and grace period only
        // for real task changes, never for clock-only polls.
        if (taskSignature(view) !== taskSignature(report)) clearIdle();
        // Explicit terminal reports still settle the turn permanently.
        report = view;
        locallyInterrupted = false;
      }
      if (report.status !== 'running') {
        clearIdle();
        // A terminal MCP report can arrive without the browser ever seeing a
        // busy control (for example, a tool-only turn). If the host is idle,
        // close that local observation as well. Otherwise a later busy edge
        // can resume the previous observation and keep its completed rows.
        if (!hostBusy && local && local.endedAt === null) local.endedAt = clock();
      } else settleIdle(clock());
    }
    // An empty relay after a restart is not evidence that the old report is live.
    unavailable = error || Boolean(report && !view);
    offlineAt = unavailable ? (offlineAt ?? clock()) : null;
  }
  function snapshot(mode) {
    if (report) {
      const visible = idleReport ?? report;
      if (unavailable) return { ...visible, status: 'unavailable' };
      // A resumed busy signal alone is ambiguous (approval vs missed send).
      // Show frozen, explicitly labeled last-confirmed data until a report
      // changes the task list or a genuine new turn replaces it.
      if (locallyInterrupted && hostBusy) return { ...visible, resumePending: true };
      // A missing terminal report is not proof the user cancelled the work.
      if (locallyInterrupted) return { ...visible, reportIncomplete: true };
      return visible;
    }
    if (!local) return emptyProgress(unavailable ? 'unavailable' : mode === 'eco' ? 'stopped' : 'waiting');
    const elapsed = Math.max(0, Math.floor((Math.min(local.endedAt ?? Infinity, offlineAt ?? Infinity, clock()) - local.startedAt) / 1000));
    const status = unavailable ? 'unavailable' : local.endedAt === null ? 'running' : mode === 'eco' ? 'stopped' : 'unreported';
    const view = emptyProgress(status, elapsed, local.id);
    // A local busy signal proves activity, not a reported task plan.
    if (status === 'running' && (mode === 'balanced' || mode === 'detailed')) view.reportPending = true;
    return view;
  }
  return { reset, begin, observeBusy, receive, snapshot,
    restoreRetired(ids) { if (Array.isArray(ids)) for (const id of ids.slice(-128)) if (typeof id === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(id)) retire(id); },
    retiredIds: () => [...retired],
    revision: () => epoch,
    pending: () => Boolean(local && local.endedAt === null && !report),
  };
}

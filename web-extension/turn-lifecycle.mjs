// Browser-local turn state. A sent message starts a new observation even if
// the model never calls MCP. Old server snapshots cannot revive retired rows.
export function emptyProgress(status, elapsed = 0, id = 'observed') {
  return { turnId: id, status, elapsed, tasks: [], completed: 0, hasUnknown: false, percent: null };
}

export function createTurnLifecycle({ clock = Date.now, idleGraceMs = 2500 } = {}) {
  let report = null, local = null, hostBusy = false, unavailable = false, epoch = 0;
  const retired = new Set();
  function retire(id) {
    if (!id) return;
    retired.add(id);
    if (retired.size > 128) retired.delete(retired.values().next().value);
  }
  function reset() {
    report = local = null; hostBusy = unavailable = false; retired.clear(); epoch++;
  }
  function begin(source = 'send') {
    const now = clock();
    // The same trusted action can trigger both click/Enter and form submit.
    if (source === 'send' && local?.source === 'send' && !local.seenBusy &&
        !report && local.endedAt === null && now - local.startedAt < 250) return false;
    const baselineKnown = Boolean(report || retired.size);
    retire(report?.turnId);
    report = null; unavailable = false;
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
      } else if (report?.status === 'running') {
        // Attached to a running MCP turn before the host control became visible.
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
      if (report && report.turnId !== view.turnId) retire(report.turnId);
      report = view;
    }
    // An empty relay after a restart is not evidence that the old report is live.
    unavailable = error || Boolean(report && !view);
  }
  function snapshot(mode) {
    if (report) return unavailable ? { ...report, status: 'unavailable' } : report;
    if (!local) return emptyProgress(unavailable ? 'unavailable' : mode === 'eco' ? 'stopped' : 'waiting');
    const elapsed = Math.max(0, Math.floor(((local.endedAt ?? clock()) - local.startedAt) / 1000));
    const status = unavailable ? 'unavailable' : local.endedAt === null ? 'running' : mode === 'eco' ? 'stopped' : 'unreported';
    return emptyProgress(status, elapsed, local.id);
  }
  return { reset, begin, observeBusy, receive, snapshot,
    restoreRetired(ids) { if (Array.isArray(ids)) for (const id of ids.slice(-128)) if (typeof id === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(id)) retire(id); },
    retiredIds: () => [...retired],
    revision: () => epoch,
    pending: () => Boolean(local && local.endedAt === null && !report),
  };
}

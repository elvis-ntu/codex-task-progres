// Diagnostic codes are intentionally bounded. Never preserve raw errors, URLs,
// tickets, reader capabilities, task names, or arbitrary message fields.
const stages = new Set(['no-offer','native-not-ready','route-not-ready','invalid-ticket','invalid-source','document-hidden','frame-not-found','frame-detached','frame-not-assistant','frame-hidden','frame-chain-invalid','frame-access-error','offer-validated','portal-offer-validated','connector-offer-validated','connector-origin-mismatch','connector-frame-mismatch','connector-sandbox-mismatch','frame-stale-route','claim-pending','accepted','ack-send-failed','claim-rejected','claim-unavailable']);
export function composerTransportError(error) {
  const message = String(error?.message ?? '').toLowerCase();
  if (message.includes('extension context invalidated')) return 'extension-context-invalidated';
  if (message.includes('receiving end does not exist') || message.includes('could not establish connection')) return 'no-message-receiver';
  if (message.includes('message port closed') || message.includes('message channel closed')) return 'message-channel-closed';
  if (message.includes('permission') || message.includes('cannot access')) return 'permission-denied';
  return 'unknown-message-error';
}
export const diagnosticKey = tabId => 'ctp:diagnostic:' + tabId;
export function sanitizeTrace(trace) {
  return { stage: stages.has(trace?.stage) ? trace.stage : 'no-offer',
    offers: Number.isSafeInteger(trace?.offers) ? Math.min(10000, Math.max(0, trace.offers)) : 0,
    http: Number.isInteger(trace?.http) && trace.http >= 100 && trace.http <= 599 ? trace.http : null };
}
export async function recordNativePoll(storage, tabId, thread, trace, result, now = Date.now()) {
  const key = diagnosticKey(tabId), previous = (await storage.get(key))[key];
  const state = { thread, nativeTrace: sanitizeTrace(trace), relayHttp: Number.isInteger(result.relayHttp) ? result.relayHttp : null,
    relayError: result.error === true, reportStatus: ['running','ended','interrupted'].includes(result.snapshot?.status) ? result.snapshot.status : null,
    tasks: Array.isArray(result.snapshot?.tasks) ? Math.min(50, result.snapshot.tasks.length) : 0 };
  const { at, ...old } = previous ?? {};
  if (now - at < 5000 && JSON.stringify(state) === JSON.stringify(old)) return;
  await storage.set({ [key]: { ...state, at: now } });
}
export async function readNativePoll(storage, tabId, thread, now = Date.now()) {
  const saved = (await storage.get(diagnosticKey(tabId)))[diagnosticKey(tabId)];
  if (!saved || saved.thread !== thread || !Number.isFinite(saved.at)) return null;
  const { thread: ignored, at, ...state } = saved;
  return { stage: 'worker-last-poll', ageMs: Math.max(0, now - at), ...state };
}

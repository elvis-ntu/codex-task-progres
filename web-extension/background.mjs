import { diagnosticKey, recordNativePoll, readNativePoll } from './native-diagnostics.mjs';
import { nativeSnapshot } from './native-client.mjs';
import { createNativeCredentialRecovery } from './native-bootstrap.mjs';
import { createQuickSettingsController } from './quick-settings.mjs';
import { threadFromUrl, storageKey } from './thread.mjs';
import { needsRelay, reportingInstruction } from './mode.mjs';
import { globalKey, preparedKey, resolvePair, pairingFailure, preparationRevision, canPrepareDraft, shouldPrepareDraft } from './pairing.mjs';
import { contextFromUrl, isDraftContext, aliasKey, pendingKey, canAdoptDraft } from './session-flow.mjs';

// Do not change browser storage during recovery; a popup may save or revoke
// consent concurrently. The verified replacement credential lives only in
// this worker, scoped to the original saved native identity.
const recoverCredential=createNativeCredentialRecovery(chrome);
const quickSettings=createQuickSettingsController(chrome);

// Only our top-frame content script can request its own context. Prefer the current
// tab URL when available, because sender.url can lag during single-page navigation.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if(['global-select','global-pending','global-resume','global-cancel'].includes(message?.type)){
    // Only the extension's own settings page can change global consent.
    if(sender.id!==chrome.runtime.id||sender.url!==chrome.runtime.getURL('popup.html'))return false;
    quickSettings(message).then(respond,()=>respond({ok:false,reason:'storage-failed'}));
    return true;
  }
  // Popup recovery path: use the last verified worker poll if the direct
  // content-script health ping has no receiver. Restrict to our own popup.
  if (message?.type === 'composer-worker-health') {
    if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html') ||
        !Number.isInteger(message.tabId) || !threadFromUrl('https://chatgpt.com/c/' + message.thread)) return false;
    readNativePoll(chrome.storage.session, message.tabId, message.thread).then(respond, () => respond(null));
    return true;
  }
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0 ||
      !['snapshot', 'prepare', 'draft-prepared', 'claim-draft', 'native-claim'].includes(message?.type)) return false;
  const url = sender.tab?.url || sender.url;
  const thread = contextFromUrl(url, message.thread);
  if (!thread || message.thread !== thread) return false;
  const provisional = isDraftContext(thread);
  const tabId = sender.tab?.id;
  if (provisional && !Number.isInteger(tabId)) return false;
  (async () => {
    const key = storageKey(thread), marker = preparedKey(thread), alias = aliasKey(thread);
    const saved = await chrome.storage.local.get(provisional ? [globalKey] : [globalKey, key, marker, alias]);
    const config = saved[globalKey];
    if (message.type === 'claim-draft') {
      if (provisional || !Number.isInteger(tabId) || !isDraftContext(message.draft)) return { ok: false };
      const pkey = pendingKey(tabId);
      const pending = (await chrome.storage.session.get(pkey))[pkey];
      if (!canAdoptDraft({ pending, draft: message.draft, revision: message.revision,
        saved: saved[key] || saved[marker], alias: saved[alias] })) return { ok: false };
      const pair = await resolvePair(config, null, message.draft);
      if (preparationRevision(pair) !== message.revision) return { ok: false };
      // The content script requests a claim only after observing the exact channel
      // in the newly sent user message. Never overwrite an established binding.
      await chrome.storage.local.set({ [alias]: message.draft, [marker]: message.revision });
      await chrome.storage.session.remove(pkey);
      return { ok: true };
    }
    const context = config?.nativeSession !== true && !provisional && isDraftContext(saved[alias]) ? saved[alias] : thread;
    const override=saved[key];
    const failure=pairingFailure(config,override,context);
    let effective=config, recovered=false;
    let recoveryReason=null;
    async function restoreCredential() {
      const repair=await recoverCredential(config,override);
      if(!repair.installKey){recoveryReason=repair.reason;return false;}
      // A change to consent or the explicit override invalidates this attempt.
      const latest=await chrome.storage.local.get(provisional?[globalKey]:[globalKey,key]);
      if(JSON.stringify(latest[globalKey])!==JSON.stringify(config)||
        JSON.stringify(latest[key])!==JSON.stringify(override)){
        recoveryReason='settings-changed';return false;
      }
      effective={...config,installKey:repair.installKey};recovered=true;return true;
    }
    if(failure==='native-credential-missing'&&['snapshot','native-claim'].includes(message.type)&&!provisional)
      await restoreCredential();
    let pair=await resolvePair(effective,override,context);
    if(!pair)return {paired:false,disabled:override?.disabled===true,
      reason:recoveryReason??failure??'invalid-binding'};
    if(pair.native){
      let result=await nativeSnapshot(pair,message,provisional);
      if(!recovered&&!provisional&&((message.type==='snapshot'&&result.relayHttp===401)||
        (message.type==='native-claim'&&result.http===401))){
        if(await restoreCredential()){
          pair=await resolvePair(effective,override,context);
          result=await nativeSnapshot(pair,message,provisional);
        }else if(recoveryReason==='settings-changed'){
          return {paired:false,reason:recoveryReason};
        }else result={...result,reason:recoveryReason};
      }
      if(recovered)result={...result,credentialRecovery:'verified'};
      if (message.type === 'snapshot' && !provisional && Number.isInteger(tabId)) {
        try { await recordNativePoll(chrome.storage.session, tabId, thread, message.nativeTrace, result); } catch {}
      }
      return result;
    }
    if (message.type === 'native-claim') return { ok: false };
    // Prepare a fresh opted-in channel locally, before waiting for the relay.
    // Existing conversations still consult the relay before deciding to attach.
    if (message.type === 'prepare' && (!provisional || !pair.automatic || !pair.prepareDraft || pair.attachDraft !== true))
      return { paired: false };
    const { mode } = pair;
    if (!needsRelay(mode)) return { paired: true, mode, binding: 'eco', snapshot: null };
    const revision = preparationRevision(pair);
    if (provisional) {
      const pkey = pendingKey(tabId), old = (await chrome.storage.session.get(pkey))[pkey];
      if (old?.draft !== thread || old?.revision !== revision || Date.now() - old.at > 60000)
        await chrome.storage.session.set({ [pkey]: { draft: thread, revision, at: Date.now() } });
    }
    if (message.type === 'draft-prepared') {
      if (provisional || message.revision !== revision) return { ok: false };
      await chrome.storage.local.set({ [marker]: revision });
      return { ok: true };
    }
    const result = {
      paired: true, mode, binding: revision,
      preparation: {
        instruction: reportingInstruction(mode, pair.channel),
        revision, auto: false, eligible: false, automatic: pair.automatic,
        prepared: saved[marker] ?? null, attach: pair.attachDraft === true,
      },
    };
    function setPreparation(hasReport) {
      const state = { pair, prepared: result.preparation.prepared, hasReport,
        busy: message.busy !== false, focused: message.focused === true, empty: message.empty === true };
      result.preparation.eligible = canPrepareDraft(state);
      result.preparation.auto = shouldPrepareDraft(state);
    }
    // A new draft has its own independent channel, so no relay read is needed.
    if (provisional && pair.attachDraft === true) setPreparation(false);
    if (message.type === 'prepare') return result;
    try {
      const response = await fetch(pair.origin + '/progress-state', {
        headers: { Authorization: 'Bearer ' + pair.channel },
        credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) throw new Error('HTTP error');
      const view = await response.json();
      if (view !== null && (typeof view.turnId !== 'string' || !Array.isArray(view.tasks) || view.tasks.length > 50 ||
          !['running', 'ended', 'interrupted'].includes(view.status) || !Number.isFinite(view.elapsed))) throw new Error('Invalid snapshot');
      if (view && pair.automatic && !saved[marker] && !provisional) {
        await chrome.storage.local.set({ [marker]: revision });
        result.preparation.prepared = revision;
      }
      setPreparation(Boolean(view));
      return { ...result, snapshot: view };
    } catch { return { ...result, error: true }; }
  })().then(respond, () => respond({ paired: false, error: true, reason:'worker-read-error' }));
  return true;
});
chrome.tabs?.onRemoved?.addListener(tab => {
  void chrome.storage.session.remove(pendingKey(tab)).catch(() => {});
  void chrome.storage.session.remove(diagnosticKey(tab)).catch(() => {});
});

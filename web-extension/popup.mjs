import { composerTransportError, inspectRelayHealth, minimumRelayForMode } from './native-diagnostics.mjs';
import { nativeSnapshot } from './native-client.mjs';
import { nativeOrigin, nativeHost, verifyNativeBootstrap } from './native-bootstrap.mjs';
import { threadFromUrl, storageKey, serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay, reportingInstruction } from './mode.mjs';
import { globalKey, makeGlobalSettings, makeNativeConnectionSettings, resolvePair, pairingFailure } from './pairing.mjs';
import { aliasKey, isDraftContext, isNewChatUrl } from './session-flow.mjs';

const byId = id => document.getElementById(id);
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const thread = threadFromUrl(tab?.url);
const key = thread && storageKey(thread);
const alias = thread && aliasKey(thread);
const values = await chrome.storage.local.get(key ? [globalKey, key, alias] : [globalKey]);
const context = isDraftContext(values[alias]) ? values[alias] : thread;
let settings = values[globalKey], saved = key ? values[key] : null;
let pair;
const status = byId('status'), mode = byId('mode'), origin = byId('origin');
const enabled = byId('enabled'), prepare = byId('prepare'), attach = byId('attach'), instruction = byId('instruction');
const native = byId('native'), nativeKey = byId('native-key');
native.checked = settings?.nativeSession === true;
if (settings?.installKey) nativeKey.placeholder = '已設定（留白保留）';
mode.value = normalizeMode(settings?.mode ?? saved?.mode);
origin.value = settings?.origin ?? saved?.origin ?? 'http://127.0.0.1:8789';
enabled.checked = settings?.enabled === true;
prepare.checked = settings?.prepareDraft ?? true;
// Recommend one-time visible attachment on fresh installation; preserve saved consent.
attach.checked = settings ? settings.attachDraft === true : true;
if (!settings) status.textContent = '全域設定尚未儲存，請完成一次設定。';
function syncMode() {
  origin.disabled = !needsRelay(mode.value);
  native.disabled = !enabled.checked || !needsRelay(mode.value);
  nativeKey.disabled = native.disabled || !native.checked;
  prepare.disabled = !enabled.checked || !needsRelay(mode.value) || (!native.disabled && native.checked);
  attach.disabled = prepare.disabled || !prepare.checked;
}
mode.addEventListener('change', syncMode);
enabled.addEventListener('change', syncMode);
prepare.addEventListener('change', syncMode);
native.addEventListener('change', syncMode);
syncMode();

async function render() {
  pair = await resolvePair(settings, saved, settings?.nativeSession ? thread : context);
  const msg = !thread ? (isNewChatUrl(tab?.url) && settings?.enabled === true
      ? '新對話：全域設定已啟用，可預先準備回報與計時。' : '目前尚未建立對話；請確認全域設定已儲存。')
    : saved?.disabled ? '已個別停用。'
    : pair?.native ? 'Native Session · ' + pair.mode + ' · 自動配對'
    : pair?.automatic ? '自動配對 · ' + pair.mode
    : pair ? '保留既有個別設定 · ' + pair.mode
    : '配對未完成 · ' + (pairingFailure(settings,saved,settings?.nativeSession?thread:context)??'invalid-binding') + '。請查看上方診斷。';
  byId('thread-status').textContent = msg;
  instruction.value = pair?.native ? '' : pair ? reportingInstruction(pair.mode, pair.channel)
    : saved?.disabled ? reportingInstruction('eco') : '';
  byId('copy').disabled = !instruction.value;
  for (const id of ['use-global', 'save-thread', 'unlink']) byId(id).disabled = !thread;
}
function settingsInput() {
  return { enabled: enabled.checked, mode: mode.value,
    origin: origin.value.trim(), prepareDraft: prepare.checked, attachDraft: prepare.checked && attach.checked,
    nativeSession: native.checked, installKey: nativeKey.value.trim() };
}
function requestedSettings() { return makeGlobalSettings(settings,settingsInput()); }
async function grant(config) {
  if (!needsRelay(config.mode)) return true;
  const url = new URL(config.origin);
  return chrome.permissions.request({ origins: [url.protocol + '//' + url.hostname + '/*'] });
}
byId('save-global').addEventListener('click', async () => {
  const button=byId('save-global');
  button.disabled=true;
  try {
    const input=settingsInput();
    let nativeGranted=false;
    // Save is an explicit user gesture. If an older configuration lost the
    // key, this button can perform the same verified local setup as Connect,
    // rather than leaving checked but unsaved controls on the screen.
    if(input.enabled&&input.nativeSession&&needsRelay(input.mode)&&
      !channelPattern.test(input.installKey||settings?.installKey||'')){
      if(serverOrigin(input.origin)!==nativeOrigin){status.textContent='Native Session 必須使用本機 Relay 網址。設定未儲存。';return;}
      const allowed=await chrome.permissions.request({permissions:['nativeMessaging'],origins:['http://127.0.0.1/*']});
      if(!allowed){status.textContent='未授權本機 Native Session。設定未儲存。';return;}
      nativeGranted=true;
      input.installKey=await verifyNativeBootstrap(await chrome.runtime.sendNativeMessage(nativeHost,{type:'get-native-install-key'}));
      input.prepareDraft=input.attachDraft=false;
    }
    const next=makeGlobalSettings(settings,input);
    if(next.enabled&&!nativeGranted&&!await grant(next)){status.textContent='未授權進度服務連線。設定未儲存。';return;}
    await chrome.storage.local.set({ [globalKey]: next });
    settings = next;
    nativeKey.value = '';
    if (next.installKey) nativeKey.placeholder = '已設定（留白保留）';
    prepare.checked=next.prepareDraft;attach.checked=next.attachDraft;syncMode();
    await render();
    status.textContent = next.enabled ? (next.mode==='detailed'&&!next.nativeSession ? '已儲存 Detailed（舊配對模式）。若先前用 Native Session，請按「連接本機 Native Session」一次，恢復原授權。' : '已儲存全域設定 · ' + next.mode) : '已關閉全域自動配對；個別設定仍保留。';
    void checkHealth();
  } catch { status.textContent = '設定未儲存。請檢查本機 Native Session 授權、Relay 或網址，原設定保留。'; }
  finally{button.disabled=false;}
});
// Only the settings page may contact the registered native host. The key
// never enters a prompt, a page message, a diagnostic report or the clipboard.
byId('copy-extension-id').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(chrome.runtime.id); status.textContent = '已複製擴充套件 ID（不是金鑰）。'; }
  catch { status.textContent = '請從瀏覽器擴充套件管理頁複製 ID。'; }
});
byId('connect-local').addEventListener('click', async () => {
  const button = byId('connect-local');
  button.disabled = true;
  try {
    const allowed = await chrome.permissions.request({
      permissions:['nativeMessaging'], origins:['http://127.0.0.1/*'],
    });
    if (!allowed) { status.textContent = '未授權本機連線。'; return; }
    const reply = await chrome.runtime.sendNativeMessage(nativeHost, {type:'get-native-install-key'});
    const installKey = await verifyNativeBootstrap(reply);
    const next = makeNativeConnectionSettings(settings, mode.value, nativeOrigin, installKey);
    await chrome.storage.local.set({[globalKey]:next});
    settings = next;
    enabled.checked = true; mode.value = next.mode; origin.value = nativeOrigin;
    prepare.checked = attach.checked = false; native.checked = true;
    nativeKey.value = ''; nativeKey.placeholder = '已設定（留白保留）';
    syncMode(); await render();
    status.textContent = '本機 Native Session 已驗證並儲存 · ' + next.mode + '。請確認 ChatGPT 已更新 MCP 工具定義。';
    void checkHealth();
  } catch (error) {
    const messages = {
      'native-host-not-configured':'本機安裝尚未完成，請先執行 Enable-NativeSession.cmd。',
      'native-relay-not-enabled':'Relay 尚未啟用 Native Session，請檢查背景服務。',
      'native-relay-auth-failed':'本機 Relay 憑證驗證失敗，設定未儲存。',
    };
    status.textContent = messages[error?.message] ?? '無法連接本機安裝程式或 Relay。請檢查安裝及擴充套件 ID。';
  } finally { button.disabled = false; }
});
byId('use-global').addEventListener('click', async () => {
  if (!key) return;
  try {
    await chrome.storage.local.remove(key);
    saved = null;
    await render();
    status.textContent = '此對話已改用全域設定。';
  } catch { status.textContent = '無法更新設定。'; }
});
byId('save-thread').addEventListener('click', async () => {
  if (!key) return;
  try {
    const next = requestedSettings();
    if (!await grant(next)) { status.textContent = '未授權進度服務連線。'; return; }
    const explicit = { mode: next.mode };
    if (needsRelay(next.mode)) {
      explicit.origin = next.origin;
      explicit.channel = !pair?.native && pair?.origin === next.origin && channelPattern.test(pair.channel ?? '')
        ? pair.channel : Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2, '0')).join('');
    }
    await chrome.storage.local.set({ [key]: explicit });
    saved = explicit;
    await render();
    status.textContent = '已儲存此對話的個別設定。請使用回報指令。';
  } catch { status.textContent = '設定失敗，請確認網址與擴充套件權限。'; }
});
byId('unlink').addEventListener('click', async () => {
  if (!key) return;
  try {
    await chrome.storage.local.set({ [key]: { disabled: true } });
    saved = { disabled: true };
    await render();
    status.textContent = '此對話已停用。請停用 MCP 或使用下方停止回報指令。';
  } catch { status.textContent = '無法更新設定。'; }
});
byId('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(instruction.value); status.textContent = '已複製回報指令。'; }
  catch { instruction.focus(); instruction.select(); status.textContent = '請手動複製選取的指令。'; }
});
await render();

const health = byId('health');
let diagnosticResult;
async function checkHealth() {
  byId('copy-health').disabled = true;
  const result = { version: chrome.runtime.getManifest().version, paired: Boolean(pair), mode: pair?.mode ?? null,
    globalSaved: Boolean(settings), globalEnabled: settings?.enabled === true,
    globalPrepareDraft: settings?.prepareDraft === true, globalAttachDraft: settings?.attachDraft === true,
    explicitOverride: Boolean(saved), native: settings?.nativeSession === true,
    pairingReason: pairingFailure(settings,saved,settings?.nativeSession?thread:context),
    hasReaderIdentity: channelPattern.test(settings?.seed??''),
    hasNativeCredential: channelPattern.test(settings?.installKey??'') };
  // Check relay liveness even before ChatGPT assigns a conversation ID.
  if (settings?.enabled && needsRelay(settings.mode)) {
    try {
      const health = await fetch(settings.origin + '/health', {credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(2500)});
      result.healthHttp = health.status;
      if (health.ok) {
        const body = await health.json();
        Object.assign(result, inspectRelayHealth(body, result.native, settings.mode));
      }
    } catch { result.health = 'unreachable'; }
  }
  if (pair?.channel && needsRelay(pair.mode)) {
    try {
      let view;
      if(pair.native) {
        // Synchronize the saved mode immediately for the current verified chat.
        const nativeView=await nativeSnapshot(pair,{type:'snapshot'},false);
        result.relayHttp=nativeView.relayHttp;
        if(!nativeView.error)view=nativeView.snapshot;
        else result.relay='unreachable-or-invalid';
      } else {
        const response=await fetch(pair.origin+'/progress-state',{
          headers:{Authorization:'Bearer '+pair.channel},credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(2500),
        });
        result.relayHttp=response.status;
        if(response.ok)view=await response.json();
      }
      if(view!==undefined)result.report=view?{status:view.status,tasks:view.tasks?.length??0,completed:view.completed,percent:view.percent}:null;
    } catch { result.relay = 'unreachable'; }
  }
  try {
    result.composer = await chrome.tabs.sendMessage(tab.id, { type: 'composer-health' }, { frameId: 0 });
    if (!result.composer) result.composer = { stage:'content-script-unreachable', transport:'empty-response' };
  } catch (error) {
    result.composer = { stage:'content-script-unreachable', transport:composerTransportError(error) };
  }
  // An independent worker record can distinguish a failed health ping from
  // a dead content script. Mark its age; never describe a stale record as live.
  if (thread && pair?.native && result.composer.stage === 'content-script-unreachable') {
    try {
      result.composer.lastPoll = await chrome.runtime.sendMessage({type:'composer-worker-health',thread,tabId:tab.id}) ?? null;
    } catch (error) { result.composer.workerTransport = composerTransportError(error); }
  }
  const info = result.composer ?? {};
  // Worker recovery is authoritative for the current page. Do not hide a
  // saved-key defect, but distinguish a verified in-memory recovery.
  if(info.stage==='poll'&&info.credentialRecovery==='verified'&&info.paired===true){
    result.effectivePaired=true;result.effectiveMode=info.mode;result.effectiveNative=info.native===true;
    result.credentialRecovery='verified';result.effectivePairingReason=info.pairingReason;
  }
  diagnosticResult = result;
  const relay = result.relayHttp ? 'Relay HTTP ' + result.relayHttp : result.relay ?? (result.healthHttp ? 'Health HTTP ' + result.healthHttp : result.health ?? '未輪詢');
  const count = result.report ? String(result.report.completed) + '/' + String(result.report.tasks) + ' · ' + String(result.report.percent ?? '—') + '%' : '無快照';
  const versionText = 'Extension v' + result.version + ' | Relay ' + (result.relayVersion ?? '未確認') +
    ' | Recovery: ' + (result.nativeRecovery ?? '未知') + ' | Mode: ' + (result.mode ?? settings?.mode ?? '未設定');
  const warning = {
    'relay-too-old': 'Relay 版本過舊（需 ' + minimumRelayForMode(settings?.mode) + ' 以上），請檢查 Windows 實際啟動目錄',
    'relay-version-unknown':'無法確認 Relay 版本',
    'invalid-relay-health':'健康端點不是有效的 Task Progress Relay',
    'native-disabled':'Relay 未啟用 Native Session',
    'recovery-unknown':'尚無恢復狀態，請檢查 Relay 版本',
    'recovery-read-error':'恢復檔讀取失敗',
    'recovery-write-error':'恢復檔寫入失敗',
    'recovery-memory-only':'Relay 尚未設定持久化路徑',
    'recovery-disabled':'恢復機制未啟用',
  }[result.recoveryWarning] ?? '';
  health.textContent = versionText + (warning ? ' | ' + warning : '') + ' | ' + (result.globalSaved ? (result.globalEnabled ? '全域已啟用' : '全域已關閉') : '全域未儲存') + ' | ' + relay + ' | ' + count + ' | Composer: ' + (info.kind ?? info.stage ?? 'unknown') +
    ' | mounted: ' + String(info.mounted ?? false) + ' | visible: ' + String(info.visible ?? false) +
    ' | Pairing: ' + (info.pairingReason ?? (result.effectivePaired||result.paired?'resolved':result.pairingReason??'unknown')) +
    (result.credentialRecovery==='verified'?' | Native 憑證已安全恢復（本次 worker）':'');
  byId('copy-health').disabled = false;
}
byId('refresh-health').addEventListener('click', checkHealth);
byId('copy-health').addEventListener('click', async () => {
  if (!diagnosticResult) return;
  const text = JSON.stringify(diagnosticResult, null, 2);
  try { await navigator.clipboard.writeText(text); health.textContent += ' | 已複製'; }
  catch { health.textContent = text; }
});
void checkHealth();

import { composerTransportError, inspectRelayHealth, minimumRelayForMode } from './native-diagnostics.mjs';
import { nativeSnapshot } from './native-client.mjs';
import { nativeOrigin } from './native-bootstrap.mjs';
import { threadFromUrl, storageKey, serverOrigin, channelPattern } from './thread.mjs';
import { normalizeMode, needsRelay, reportingInstruction } from './mode.mjs';
import { globalKey, makeGlobalSettings, resolvePair, pairingFailure } from './pairing.mjs';
import { preferredTransport, openQuickSettingsTab } from './quick-settings.mjs';
import { aliasKey, isDraftContext, isNewChatUrl } from './session-flow.mjs';

const byId=id=>document.getElementById(id);
// Read the loaded extension version before asynchronous settings requests.
byId('extension-version').textContent='Native Session · v'+chrome.runtime.getManifest().version;
const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
const thread=threadFromUrl(tab?.url),key=thread&&storageKey(thread),alias=thread&&aliasKey(thread);
const inSettingsTab=Boolean(await chrome.tabs.getCurrent?.());
let settings,saved,context,pair,pending,busy=false,currentMode='off';
const status=byId('status'),mode=byId('mode'),origin=byId('origin'),transport=byId('transport');
const prepare=byId('prepare'),attach=byId('attach'),instruction=byId('instruction'),nativeKey=byId('native-key');
const labels={off:'停用',eco:'Eco',balanced:'Balanced',detailed:'Detailed'};
const failures={
 'native-host-not-configured':'本機宿主尚未安裝或未正確授權。請檢查 Enable-NativeSession.cmd。',
 'native-host-unavailable':'無法連接本機宿主，請檢查擴充套件 ID 與 Windows 安裝。',
 'native-host-timeout':'本機宿主未回應。',
 'native-relay-not-enabled':'Relay 尚未啟用 Native Session。',
 'native-relay-auth-failed':'Relay 憑證驗證失敗。',
 'relay-unreachable':'本機 Relay 無法連線。',
 'permission-required':'需要瀏覽器授權，尚未套用。',
 'manual-key-permission-required':'請先授權本機連線，再使用備援憑證。',
 'settings-changed':'設定已在其他視窗變更，請重新選擇。',
 'storage-failed':'瀏覽器未能儲存設定。',
 'invalid-origin':'Relay 網址無效。',
};
function say(text,error=false){status.textContent=text;status.dataset.error=String(error);}
function syncControls(){
  const relay=settings?.enabled===true&&needsRelay(settings.mode),legacy=transport.value==='legacy';
  mode.disabled=busy;transport.disabled=busy||!relay;
  origin.disabled=busy||!relay||!legacy;
  prepare.disabled=busy||!relay||!legacy;attach.disabled=prepare.disabled||!prepare.checked;
  nativeKey.disabled=busy||!relay||legacy;
  byId('repair-native').disabled=busy||!relay||legacy;
  byId('allow-connection').disabled=busy;byId('cancel-connection').disabled=busy;
  byId('save-thread').disabled=busy||!thread||!relay;
  byId('use-global').disabled=busy||!thread;byId('unlink').disabled=busy||!thread;
}
async function loadSaved(){
  const values=await chrome.storage.local.get(key?[globalKey,key,alias]:[globalKey]);
  settings=values[globalKey];saved=key?values[key]:null;
  context=isDraftContext(values[alias])?values[alias]:thread;
  currentMode=settings?.enabled===true?normalizeMode(settings.mode):'off';
  for(const button of mode.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===currentMode));
  transport.value=preferredTransport(settings);
  origin.value=settings?.origin??nativeOrigin;
  prepare.checked=settings?.prepareDraft===true;attach.checked=settings?.attachDraft===true;
  nativeKey.value='';nativeKey.placeholder=settings?.installKey?'已設定（留白保留）':'備援憑證';
  pair=await resolvePair(settings,saved,settings?.nativeSession?thread:context);
  byId('saved-state').textContent=settings?.enabled===true
    ?(labels[normalizeMode(settings.mode)]+(settings.mode==='eco'?' · 僅本機計時':settings.nativeSession?(channelPattern.test(settings.installKey??'')?' · Native 已啟用':' · Native 憑證待恢復'):' · 舊版已啟用'))
    :'全域已停用';
  byId('thread-status').textContent=!thread?'目前非既有對話頁面。'
    :saved?.disabled?'此對話已個別停用。':pair?.native?'此對話使用 Native 自動配對。'
    :pair?.automatic?'此對話使用全域設定。':pair?'此對話保留舊版個別設定。'
    :'此對話尚未啟用進度回報。';
  instruction.value=pair?.native?'':pair?reportingInstruction(pair.mode,pair.channel):saved?.disabled?reportingInstruction('eco'):'';
  byId('copy').disabled=!instruction.value;
  syncControls();
}
async function getPending(){
  const reply=await chrome.runtime.sendMessage({type:'global-pending'});
  pending=reply?.pending??null;
  byId('pending-box').hidden=!pending;
  if(pending)byId('pending-text').textContent=labels[pending.mode]+' 需要首次瀏覽器授權。原設定尚未變更。';
}
async function applySelection(action){
  if(busy)return;
  busy=true;syncControls();say('正在套用設定…');
  try{
    const reply=await chrome.runtime.sendMessage(action);
    await loadSaved();await getPending();
    if(reply?.ok)say('已自動儲存 · '+labels[currentMode]);
    else if(reply?.reason==='permission-required'&&pending){
      say('需要瀏覽器授權；尚未套用。');
      // An actual tab has a stable lifetime during a browser permission
      // dialog. Use the extension's own tab API, not an external URL.
      if(!inSettingsTab)try{await openQuickSettingsTab(chrome);}catch{say('無法自動開啟設定分頁；請從擴充套件圖示的「選項」開啟。',true);}
    }else say((failures[reply?.reason]??'無法套用設定。')+' 原設定保留。',true);
  }catch{
    try{await loadSaved();}catch{}
    say('設定未確認儲存；請重新開啟擴充套件查看實際狀態。',true);
  }finally{busy=false;syncControls();void checkHealth();}
}
mode.addEventListener('click',event=>{
  const button=event.target.closest('[data-mode]');
  if(!button||busy)return;
  const selected=button.dataset.mode;
  // The selected visual state always comes from storage, never from a click.
  if(selected===currentMode&&selected!=='off'&&settings?.nativeSession&&channelPattern.test(settings.installKey??''))return;
  void applySelection({type:'global-select',mode:selected});
});
transport.addEventListener('change',()=>void applySelection({type:'global-select',mode:currentMode,transport:transport.value}));
origin.addEventListener('change',()=>void applySelection({type:'global-select',mode:currentMode,transport:'legacy',origin:origin.value.trim()}));
prepare.addEventListener('change',()=>void applySelection({type:'global-select',mode:currentMode,transport:'legacy',prepareDraft:prepare.checked,attachDraft:prepare.checked&&attach.checked}));
attach.addEventListener('change',()=>void applySelection({type:'global-select',mode:currentMode,transport:'legacy',prepareDraft:prepare.checked,attachDraft:attach.checked}));
nativeKey.addEventListener('change',()=>{if(nativeKey.value.trim())void applySelection({type:'global-select',mode:currentMode,transport:'native',installKey:nativeKey.value.trim()});});
byId('repair-native').addEventListener('click',()=>void applySelection({type:'global-select',mode:currentMode,transport:'native',repair:true}));
byId('allow-connection').addEventListener('click',async()=>{
  if(!pending||busy)return;
  if(!inSettingsTab){try{await openQuickSettingsTab(chrome);}catch{say('無法自動開啟設定分頁；請從擴充套件圖示的「選項」開啟。',true);}return;}
  // Called directly from the user's click; Chrome requires a user gesture.
  const id=pending.id,permissions=pending.permissions;
  busy=true;syncControls();
  let allowed=false;
  try{allowed=await chrome.permissions.request(permissions);}catch{}
  busy=false;
  if(allowed)await applySelection({type:'global-resume',id});
  else{
    await applySelection({type:'global-cancel',id});
    say('未授予瀏覽器權限，原設定保留。',true);
  }
});
byId('cancel-connection').addEventListener('click',()=>{if(pending)void applySelection({type:'global-cancel',id:pending.id});});
byId('copy-extension-id').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(chrome.runtime.id);say('已複製擴充套件 ID（不是金鑰）。');}
  catch{say('請從瀏覽器擴充套件管理頁複製 ID。',true);}
});
byId('use-global').addEventListener('click',async()=>{
  if(!key)return;try{await chrome.storage.local.remove(key);await loadSaved();say('此對話已改用全域設定。');}catch{say('無法更新設定。',true);}
});
byId('unlink').addEventListener('click',async()=>{
  if(!key)return;try{await chrome.storage.local.set({[key]:{disabled:true}});await loadSaved();say('此對話已停用。');}catch{say('無法更新設定。',true);}
});
byId('save-thread').addEventListener('click',async()=>{
  if(!key||!settings?.enabled||!needsRelay(settings.mode))return;
  try{
    // This is a deliberate legacy per-conversation override, not a global
    // Save confirmation. Do not silently convert any existing native reader.
    const next=makeGlobalSettings(settings,{enabled:true,mode:settings.mode,origin:settings.origin,nativeSession:false});
    const url=new URL(next.origin);
    if(!await chrome.permissions.request({origins:[url.protocol+'//'+url.hostname+'/*']})){say('未授權進度服務連線。',true);return;}
    const channel=!pair?.native&&pair?.origin===next.origin&&channelPattern.test(pair.channel??'')?pair.channel:
      Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
    await chrome.storage.local.set({[key]:{mode:next.mode,origin:next.origin,channel}});
    await loadSaved();say('已套用此對話的舊版個別設定。');
  }catch{say('設定失敗，原設定保留。',true);}
});
byId('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(instruction.value);say('已複製回報指令。');}catch{instruction.focus();instruction.select();}});
await loadSaved();
await getPending();
chrome.storage.onChanged?.addListener((changes,area)=>{
  if(busy)return;
  if(area==='local'&&(changes[globalKey]||(key&&changes[key])))void loadSaved().then(()=>checkHealth()).catch(()=>say('設定讀取失敗。',true));
  if(area==='session'&&changes['ctp:quick-settings-pending:v1'])void getPending().catch(()=>{});
});
const health = byId('health');
let diagnosticResult, healthRevision=0;
async function checkHealth() {
  const revision=++healthRevision;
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
    result.composer = await chrome.tabs.sendMessage(tab?.id, { type: 'composer-health' }, { frameId: 0 });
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
  if(revision!==healthRevision)return;
  diagnosticResult = result;
  const relay = result.relayHttp ? 'Relay HTTP ' + result.relayHttp : result.relay ?? (result.healthHttp ? 'Health HTTP ' + result.healthHttp : result.health ?? '未輪詢');
  const count = result.report ? String(result.report.completed) + '/' + String(result.report.tasks) + ' · ' + String(result.report.percent ?? '—') + '%' : '無快照';
  const versionText = 'myGPT Task Progress Bar v' + result.version +
    (result.relayVersion === result.version ? ' | Relay 版本一致' : ' | Relay ' + (result.relayVersion ?? '未確認')) +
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

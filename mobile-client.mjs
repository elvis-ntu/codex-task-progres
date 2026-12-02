// This module is inlined by mobile-page.mjs. Keep it free of remote dependencies.
const mobileConfig = /* MOBILE_CONFIG */ null;
const tokenPattern = /^[0-9a-f]{64}$/;
const storageKey = 'task-progress:mobile-owner:v1';

const translations = {
  'zh-TW': {
    title: '任務進度', refresh: '重新整理', mobile: '手機也能掌握進度',
    setupTitle: '把這個對話，連到手機。',
    setupDescription: '建立配對，再將指令貼到已啟用 Task Progress Live 的 ChatGPT 對話。每個對話使用自己的配對。',
    create: '建立手機配對', existing: '接續已配對的對話', pairingCode: '配對碼', connect: '使用這組配對',
    waitingTitle: '等待第一筆進度', waitingDescription: '工作開始並回報後，任務會出現在這裡。',
    currentTurn: '本輪工作', milestones: '已完成任務', elapsed: '已經過',
    unknown: '工作量尚未確定，先顯示已完成項目。', copyLink: '複製唯讀連結', openBrowser: '在瀏覽器開啟',
    fullscreen: '放大檢視', pairingSettings: '配對與回報設定',
    instructionHelp: '貼上以下指令一次，再開始多步驟工作。配對碼僅供這個對話使用。',
    mode: '回報頻率', balanced: '平衡 · 主要里程碑', detailed: '詳細 · 可驗證的進度變化',
    instructionLabel: '貼到 ChatGPT 的配對指令', copyInstruction: '複製配對指令', unlink: '清除此頁配對',
    sessionStorage: '配對只保留於這個瀏覽分頁的工作階段。清除不會撤銷已分享的連結。',
    honesty: '只顯示實際回報。計時經過，不代表任務已完成。',
    privacy: '唯讀連結可查看任務內容，請只提供給可信任的人。',
    foreground: '回到此頁時會重新同步；離開畫面後暫停更新。',
    unpaired: '等待配對', connecting: '正在連線', connected: '已連線 · 自動同步', waiting: '已連線 · 等待回報',
    offline: '連線中斷 · 保留上次資料', expired: '資料已清空或過期 · 保留上次資料', paused: '已暫停同步',
    bridgeMissing: '等待宿主提供卡片資料', bridgeFailed: '卡片連線未就緒，請重新開啟',
    snapshotOnly: '此宿主僅顯示快照 · 可複製連結查看即時進度',
    running: '處理中', ended: '本輪已結束', interrupted: '已中斷',
    pending: '待處理', in_progress: '進行中', completed: '已完成',
    copyDone: '已複製。', copyManual: '請長按下方文字，手動複製。',
    invalid: '配對碼必須是 64 位小寫英數字元（0–9、a–f）。',
    invalidLink: '觀看連結格式不正確，請重新複製完整的唯讀連結。',
    secure: '請使用 HTTPS 網址，才能在手機讀取進度或建立安全配對。',
    storageUnavailable: '此瀏覽器無法保留配對；重新整理後需要再次配對。',
    unlinked: '已清除此頁配對。先前分享的配對與觀看連結仍可能有效。',
    browserFailed: '無法從這個宿主開啟，請複製唯讀連結後用 Safari 開啟。',
    fullscreenFailed: '這個宿主目前無法切換顯示模式。',
    synced: '上次同步', expand: '顯示全部任務', collapse: '收合任務',
  },
  en: {
    title: 'Task progress', refresh: 'Refresh', mobile: 'KEEP UP FROM YOUR PHONE',
    setupTitle: 'One conversation. Every step.',
    setupDescription: 'Create a pairing, then paste its instruction into a ChatGPT conversation with Task Progress Live enabled. Use a separate pairing for each conversation.',
    create: 'Create mobile pairing', existing: 'Use an existing pairing', pairingCode: 'Pairing code', connect: 'Connect this pairing',
    waitingTitle: 'Waiting for the first report', waitingDescription: 'Tasks appear here after work starts and reports its progress.',
    currentTurn: 'Current turn', milestones: 'Tasks complete', elapsed: 'Elapsed',
    unknown: 'Work is not yet countable. Completed tasks are shown without a percentage.',
    copyLink: 'Copy read-only link', openBrowser: 'Open in browser', fullscreen: 'Expand view',
    pairingSettings: 'Pairing and reporting',
    instructionHelp: 'Paste this instruction once, then start a multi-step task. Keep the pairing code within this conversation.',
    mode: 'Reporting frequency', balanced: 'Balanced · major milestones', detailed: 'Detailed · verified changes',
    instructionLabel: 'Pairing instruction for ChatGPT', copyInstruction: 'Copy pairing instruction', unlink: 'Clear this page’s pairing',
    sessionStorage: 'Pairing is saved only for this browser tab’s session. Clearing it does not revoke shared links.',
    honesty: 'Only reported work is shown. Elapsed time does not mean a task is complete.',
    privacy: 'A read-only link reveals task details. Share it only with people you trust.',
    foreground: 'This page refreshes when you return and pauses updates while hidden.',
    unpaired: 'Not paired', connecting: 'Connecting', connected: 'Connected · auto-refreshing', waiting: 'Connected · waiting for a report',
    offline: 'Disconnected · last received data', expired: 'Data cleared or expired · last received data', paused: 'Refresh paused',
    bridgeMissing: 'Waiting for host data', bridgeFailed: 'Card connection unavailable. Reopen the card.',
    snapshotOnly: 'Snapshot only in this host · copy the link for live progress',
    running: 'Working', ended: 'Turn ended', interrupted: 'Interrupted',
    pending: 'Pending', in_progress: 'In progress', completed: 'Complete',
    copyDone: 'Copied.', copyManual: 'Press and hold the text below to copy it manually.',
    invalid: 'The pairing code must be 64 lowercase hexadecimal characters (0–9, a–f).',
    invalidLink: 'Invalid viewer link. Copy the complete read-only link again.',
    secure: 'Open an HTTPS URL to view progress or create a secure pairing on your phone.',
    storageUnavailable: 'This browser cannot retain the pairing. Pair again after reloading.',
    unlinked: 'This page is unpaired. Previously shared pairing and viewer links may still work.',
    browserFailed: 'This host could not open the link. Copy the read-only link and open it in Safari.',
    fullscreenFailed: 'This host cannot change the display mode right now.',
    synced: 'Last synced', expand: 'Show all tasks', collapse: 'Show fewer tasks',
  },
};

export function mobileInstruction(mode, channel, language = 'zh-TW') {
  if (!tokenPattern.test(channel ?? '')) return '';
  mode = mode === 'detailed' ? 'detailed' : 'balanced';
  if (language === 'en') return [
    `Enable Task Progress (${mode}) in this conversation using the paired report_task_progress tool:`, channel,
    'Skip simple questions. Start each multi-step turn with a new turnId, sequence=0, status=running and its initial tasks. Increment sequence on later reports; use patch=true with changed tasks, keeping titles stable. Use patch=false with the full list to reorder or remove tasks.',
    mode === 'balanced' ? 'Report only at major milestone changes and the end.' : 'Report meaningful verified count or status changes; combine simultaneous changes.',
    'Finish with status=ended or interrupted and patch=true; tasks may be empty to retain the list. Never invent counts. Do not reveal the pairing code in ordinary replies. Only if I request a mobile card, call open_task_progress once with this channel; subsequent reports must not insert more cards.',
  ].join('\n');
  return [
    `本對話啟用 Task Progress（${mode}），使用已配對的 report_task_progress 工具：`, channel,
    '簡單問答不呼叫。多步驟工作以新 turnId、sequence=0、status=running 與初始任務清單開始；之後 sequence 遞增，patch=true 只傳變動任務，標題沿用。需要重排或刪除時，patch=false 傳完整清單。',
    mode === 'balanced' ? '只在主要里程碑轉換或結束時回報。' : '只回報可驗證的計數或狀態變化；合併同時變更。',
    '結束時使用 status=ended 或 interrupted、patch=true，tasks 可為空以保留清單；不得假造計數，不在一般回覆揭露配對碼。只有我要求手機進度卡時，才以這組 channel 呼叫一次 open_task_progress；後續回報不要新增卡片。',
  ].join('\n');
}

export async function deriveViewToken(channel, cryptoProvider = globalThis.crypto) {
  if (!tokenPattern.test(channel ?? '')) throw new Error('Invalid channel');
  // This domain-separated hash matches mobile-access.mjs. A view token cannot
  // be reversed into the writer capability or used to update its channel.
  const input = new TextEncoder().encode('task-progress-view-v1:' + channel);
  const bytes = new Uint8Array(await cryptoProvider.subtle.digest('SHA-256', input));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function duration(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  if (seconds < 60) return seconds + 's';
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm ' + seconds % 60 + 's';
  return Math.floor(seconds / 3600) + 'h ' + Math.floor(seconds % 3600 / 60) + 'm';
}

// The bridge accepts messages only from this iframe's parent. RPC replies have
// bounded waits, and their errors never print private tool arguments.
function createBridge(onResult, onContext) {
  let nextId = 0;
  let parentOrigin;
  let closed = false;
  const pending = new Map();
  const send = message => { if (!closed) window.parent.postMessage({ jsonrpc: '2.0', ...message }, parentOrigin || '*'); };
  function receive(event) {
    if (event.source !== window.parent || event.data?.jsonrpc !== '2.0' ||
      (parentOrigin && event.origin !== parentOrigin)) return;
    const message = event.data;
    // JSON-RPC IDs are scoped independently in each direction. A host request
    // can reuse our pending ID and must not be mistaken for its response.
    const isResponse = !Object.hasOwn(message, 'method') &&
      (Object.hasOwn(message, 'result') || Object.hasOwn(message, 'error'));
    if (isResponse && pending.has(message.id)) {
      if (!parentOrigin && event.origin && event.origin !== 'null') parentOrigin = event.origin;
      const request = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(request.timeout);
      if (message.error) request.reject(new Error('Host request failed'));
      else request.resolve(message.result);
    } else if (message.method === 'ui/notifications/tool-result') onResult(message.params);
    else if (message.method === 'ui/notifications/host-context-changed') onContext(message.params);
    else if (message.method === 'ui/resource-teardown' && message.id !== undefined) {
      send({ id: message.id, result: {} });
      closed = true;
      window.removeEventListener('message', receive);
      window.dispatchEvent(new Event('pagehide'));
      for (const request of pending.values()) { clearTimeout(request.timeout); request.reject(new Error('Viewer closed')); }
      pending.clear();
    } else if (message.method === 'ping' && message.id !== undefined) {
      send({ id: message.id, result: {} });
    } else if (message.method && message.id !== undefined) {
      send({ id: message.id, error: { code: -32601, message: 'Method not supported' } });
    }
  }
  window.addEventListener('message', receive);
  function request(method, params) {
    if (closed) return Promise.reject(new Error('Viewer closed'));
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error('Host timeout')); }, 8000);
      pending.set(id, { resolve, reject, timeout });
      send({ id, method, params });
    });
  }
  return { request, notify: (method, params) => send({ method, params }), get closed() { return closed; } };
}

function startMobile() {
  const config = mobileConfig ?? { embedded: false };
  const embedded = config.embedded;
  document.body.dataset.embedded = String(embedded);
  const byId = id => document.getElementById(id);
  let language = /^zh/i.test(navigator.language) ? 'zh-TW' : 'en';
  let owner = null, viewToken = null, viewerUrl = null, snapshot = null;
  let phase = embedded ? 'bridgeMissing' : 'unpaired';
  let syncedAt = 0, failures = 0, expanded = false, generation = 0;
  let timer, controller, inFlight = false, bridge, hostContext = {}, hostCapabilities = {};
  let pendingPairing = 0;
  const text = key => translations[language][key] ?? key;

  function feedback(key, error = false) {
    byId('feedback').textContent = key ? text(key) : '';
    byId('feedback').dataset.error = String(error);
  }
  function element(tag, className, value) {
    const node = document.createElement(tag);
    node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  function saveOwner() {
    try {
      if (owner) sessionStorage.setItem(storageKey, JSON.stringify(owner));
      else sessionStorage.removeItem(storageKey);
    } catch { feedback('storageUnavailable', true); }
  }
  function validViewerUrl(value) {
    try {
      const url = new URL(value);
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if (url.pathname === '/mobile/') url.pathname = '/mobile';
      if (url.username || url.password || url.search || url.pathname !== '/mobile' ||
        (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
        url.hash !== '#view=' + viewToken) return null;
      return url.href;
    } catch { return null; }
  }

  function taskRow(task) {
    const status = ['completed', 'in_progress', 'pending'].includes(task.status) ? task.status : 'pending';
    const row = element('li', 'task');
    row.dataset.status = status;
    const icon = element('span', 'task-icon', { completed: '✓', in_progress: '●', pending: '○' }[status]);
    icon.setAttribute('aria-hidden', 'true');
    const content = element('div', 'task-content');
    content.append(element('p', 'task-title', task.title));
    const details = element('div', 'task-details');
    details.append(element('span', 'task-label', text(status)));
    const count = task.count;
    const known = count && Number.isSafeInteger(count.done) && Number.isSafeInteger(count.total) &&
      count.done >= 0 && count.total > 0 && count.done <= count.total;
    if (known) details.append(element('span', 'task-count', count.done + ' / ' + count.total));
    if (Number.isFinite(task.seconds)) details.append(element('span', 'task-time', duration(task.seconds)));
    content.append(details);
    const percent = status === 'completed' ? 100 : status === 'pending' ? 0 :
      known ? Math.min(99, Math.floor(100 * count.done / count.total)) : null;
    if (percent !== null) {
      const meter = element('div', 'task-meter');
      const bar = element('progress', '');
      bar.max = 100; bar.value = percent;
      bar.setAttribute('aria-label', task.title);
      meter.append(bar, element('span', '', percent + '%'));
      content.append(meter);
    }
    row.append(icon, content);
    return row;
  }

  function render() {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = text(node.dataset.i18n);
    byId('language').textContent = language === 'zh-TW' ? 'EN' : '繁中';
    byId('language').setAttribute('aria-label', language === 'zh-TW' ? 'Switch to English' : '切換繁體中文');
    byId('connection-label').textContent = text(phase);
    byId('connection').dataset.state = phase;
    byId('setup').hidden = embedded || !!viewToken;
    byId('empty').hidden = !!snapshot || (!viewToken && !embedded);
    byId('progress').hidden = !snapshot;
    byId('refresh').disabled = !viewToken || (embedded && !hostCapabilities.serverTools);
    byId('pairing').hidden = !owner || embedded;
    byId('view-tools').hidden = !viewToken;
    byId('copy-link').hidden = !viewerUrl;
    byId('open-browser').hidden = !embedded || !viewerUrl || !hostCapabilities.openLinks;
    if (viewerUrl) byId('open-browser').href = viewerUrl;
    byId('fullscreen').hidden = !embedded || !hostContext.availableDisplayModes?.includes('fullscreen') ||
      hostContext.displayMode === 'fullscreen';
    if (owner) {
      byId('mode').value = owner.mode;
      byId('instruction').value = mobileInstruction(owner.mode, owner.channel, language);
    }
    if (!snapshot) return;
    const tasks = Array.isArray(snapshot.tasks) ? snapshot.tasks : [];
    const complete = tasks.filter(task => task.status === 'completed').length;
    byId('completed').textContent = complete;
    byId('total').textContent = '/ ' + tasks.length;
    byId('elapsed').textContent = duration(snapshot.elapsed);
    const status = ['running', 'ended', 'interrupted'].includes(snapshot.status) ? snapshot.status : 'running';
    byId('turn-status').textContent = text(status);
    byId('turn-status').dataset.status = status;
    const percent = tasks.length && !snapshot.hasUnknown && Number.isFinite(snapshot.percent)
      ? Math.max(0, Math.min(complete === tasks.length ? 100 : 99, snapshot.percent)) : null;
    byId('overall').hidden = byId('percent').hidden = percent === null;
    byId('overall').setAttribute('aria-label', text('title'));
    byId('unknown').hidden = percent !== null || tasks.length === 0;
    if (percent !== null) { byId('overall').value = percent; byId('percent').textContent = percent + '%'; }
    const active = Math.max(0, tasks.findIndex(task => task.status === 'in_progress'));
    const from = expanded ? 0 : Math.min(Math.max(0, active - 1), Math.max(0, tasks.length - 5));
    byId('task-list').replaceChildren(...(expanded ? tasks : tasks.slice(from, from + 5)).map(taskRow));
    byId('expand').hidden = tasks.length <= 5;
    byId('expand').textContent = text(expanded ? 'collapse' : 'expand') + ' (' + tasks.length + ')';
    byId('expand').setAttribute('aria-expanded', String(expanded));
    byId('synced').textContent = text('synced') + ' ' + new Date(syncedAt).toLocaleTimeString(language);
  }

  function stopPolling() {
    clearTimeout(timer);
    generation++;
    controller?.abort();
    controller = null;
    inFlight = false;
  }
  function receiveSnapshot(value) {
    if (value !== null && (!value || !Array.isArray(value.tasks))) throw new Error('Invalid snapshot');
    if (value) {
      if (snapshot?.turnId !== value.turnId) expanded = false;
      snapshot = value;
      syncedAt = Date.now();
      phase = 'connected';
    } else phase = snapshot ? 'expired' : 'waiting';
    failures = 0;
    render();
  }
  async function refresh(force = false) {
    if (force) stopPolling();
    if (!viewToken || document.hidden || inFlight || (embedded && (!hostCapabilities.serverTools || bridge?.closed))) return;
    const attempt = generation;
    inFlight = true;
    let timeout;
    try {
      let value;
      if (embedded) {
        const result = await bridge.request('tools/call', { name: 'read_task_progress', arguments: { viewToken } });
        if (result?.isError || !result?.structuredContent || !Object.hasOwn(result.structuredContent, 'snapshot')) throw new Error('Read failed');
        value = result.structuredContent.snapshot;
      } else {
        const requestController = new AbortController();
        controller = requestController;
        timeout = setTimeout(() => requestController.abort(), 6500);
        const response = await fetch('/progress-view', {
          headers: { Authorization: 'Bearer ' + viewToken }, cache: 'no-store', credentials: 'omit',
          referrerPolicy: 'no-referrer', signal: requestController.signal,
        });
        if (!response.ok) throw new Error('Read failed');
        value = await response.json();
      }
      if (attempt === generation) receiveSnapshot(value);
    } catch {
      if (attempt === generation) { phase = 'offline'; failures++; render(); }
    } finally {
      clearTimeout(timeout);
      if (attempt === generation) {
        inFlight = false; controller = null;
        // Hidden views do no polling. Completed turns still check occasionally
        // so the next reported turn can replace the retained result.
        const delay = failures ? Math.min(30000, 3000 * 2 ** Math.min(failures, 4)) : snapshot?.status === 'running' ? 3000 : 10000;
        if (!document.hidden && viewToken) timer = setTimeout(refresh, delay);
      }
    }
  }

  async function pair(channel, mode = 'balanced') {
    if (!tokenPattern.test(channel ?? '')) { feedback('invalid', true); return; }
    if (!globalThis.isSecureContext || !crypto.subtle) { feedback('secure', true); return; }
    const pairingAttempt = ++pendingPairing;
    try {
      const derived = await deriveViewToken(channel);
      if (pairingAttempt !== pendingPairing) return;
      stopPolling();
      owner = { channel, mode: mode === 'detailed' ? 'detailed' : 'balanced' };
      viewToken = derived;
      viewerUrl = validViewerUrl(location.origin + '/mobile#view=' + viewToken);
      snapshot = null; failures = 0; expanded = false; phase = 'connecting';
      byId('existing-channel').value = '';
      byId('pairing').open = true;
      feedback(''); saveOwner(); render();
      await refresh();
    } catch { feedback('secure', true); }
  }

  async function copy(value) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      byId('copy-fallback').hidden = true; feedback('copyDone');
    } catch {
      byId('copy-fallback').value = value;
      byId('copy-fallback').hidden = false;
      byId('copy-fallback').focus(); byId('copy-fallback').select();
      feedback('copyManual');
    }
  }

  byId('language').addEventListener('click', () => { language = language === 'zh-TW' ? 'en' : 'zh-TW'; feedback(''); render(); });
  byId('refresh').addEventListener('click', () => { void refresh(true); });
  byId('create').addEventListener('click', () => {
    if (!globalThis.isSecureContext || !crypto.subtle) { feedback('secure', true); return; }
    const channel = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    void pair(channel);
  });
  byId('connect').addEventListener('click', () => { void pair(byId('existing-channel').value.trim()); });
  byId('mode').addEventListener('change', () => {
    if (owner) { owner.mode = byId('mode').value; saveOwner(); render(); }
  });
  byId('copy-instruction').addEventListener('click', () => { void copy(byId('instruction').value); });
  byId('copy-link').addEventListener('click', () => { void copy(viewerUrl); });
  byId('unlink').addEventListener('click', () => {
    pendingPairing++; stopPolling(); owner = null; viewToken = null; viewerUrl = null; snapshot = null;
    byId('instruction').value = ''; byId('copy-fallback').value = ''; byId('copy-fallback').hidden = true;
    phase = 'unpaired'; saveOwner(); render(); feedback('unlinked');
  });
  byId('expand').addEventListener('click', () => { expanded = !expanded; render(); });
  byId('open-browser').addEventListener('click', async event => {
    if (!embedded || !bridge || !viewerUrl) return;
    event.preventDefault();
    try {
      const result = await bridge.request('ui/open-link', { url: viewerUrl });
      if (result?.isError) throw new Error('Open failed');
    } catch { feedback('browserFailed', true); }
  });
  byId('fullscreen').addEventListener('click', async () => {
    try {
      const result = await bridge.request('ui/request-display-mode', { mode: 'fullscreen' });
      if (result?.mode) hostContext.displayMode = result.mode;
      render();
    } catch { feedback('fullscreenFailed', true); }
  });

  function resume() { if (viewToken && !document.hidden) void refresh(true); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopPolling(); phase = 'paused'; render(); }
    else resume();
  });
  window.addEventListener('pagehide', stopPolling);
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', resume);
  window.addEventListener('offline', () => { stopPolling(); phase = 'offline'; render(); });

  function showViewLink() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (!params.has('view')) return false;
    // A viewer link always wins over stored owner credentials. This tab never
    // exposes a previous writer's instruction while showing a read-only link.
    pendingPairing++;
    stopPolling(); owner = null; snapshot = null; viewToken = null; viewerUrl = null;
    byId('instruction').value = ''; byId('existing-channel').value = '';
    byId('copy-fallback').value = ''; byId('copy-fallback').hidden = true;
    if (!globalThis.isSecureContext) { phase = 'unpaired'; render(); feedback('secure', true); return true; }
    const value = params.get('view');
    if (!tokenPattern.test(value ?? '')) { phase = 'unpaired'; render(); feedback('invalidLink', true); return true; }
    viewToken = value; viewerUrl = validViewerUrl(location.href); phase = 'connecting';
    feedback(''); render(); void refresh(); return true;
  }
  if (!embedded) {
    window.addEventListener('hashchange', () => { if (!showViewLink()) location.reload(); });
    if (!showViewLink()) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey));
        if (tokenPattern.test(saved?.channel ?? '')) void pair(saved.channel, saved.mode);
      } catch { /* Storage may be disabled; pairing remains available. */ }
    }
  } else if (window.parent !== window) {
    bridge = createBridge(result => {
      if (result?.isError) { phase = 'offline'; render(); return; }
      const metadata = result?._meta;
      if (!tokenPattern.test(metadata?.viewToken ?? '')) return;
      const changed = viewToken !== metadata.viewToken;
      stopPolling();
      viewToken = metadata.viewToken;
      viewerUrl = validViewerUrl(metadata.viewerUrl);
      if (changed) snapshot = null;
      try {
        receiveSnapshot(result.structuredContent?.snapshot ?? null);
        if (!hostCapabilities.serverTools) { phase = 'snapshotOnly'; render(); }
      }
      catch { phase = 'offline'; render(); }
      void refresh();
    }, context => { hostContext = { ...hostContext, ...context }; render(); });
    void bridge.request('ui/initialize', {
      appInfo: { name: 'Task Progress Mobile', version: '0.1.0' },
      appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] }, protocolVersion: '2026-01-26',
    }).then(result => {
      hostContext = result?.hostContext ?? {};
      hostCapabilities = result?.hostCapabilities ?? {};
      if (hostContext.locale) language = /^zh/i.test(hostContext.locale) ? 'zh-TW' : 'en';
      bridge.notify('ui/notifications/initialized', {});
      render();
      if (viewToken) void refresh();
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
        bridge.notify('ui/notifications/size-changed', { height: document.querySelector('.app').offsetHeight });
      }).observe(document.querySelector('.app'));
    }).catch(() => { phase = 'bridgeFailed'; render(); });
  }
  render();
}

if (typeof document !== 'undefined') startMobile();

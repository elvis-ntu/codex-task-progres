/* Observe rendered host controls only. No network, private APIs, cookies or prompt text. */
(function (root) {
  'use strict';
  const EDITOR='#prompt-textarea, .ProseMirror[role="textbox"], [contenteditable="true"][role="textbox"]';
  const EXCLUDED='dialog,[role="dialog"],[data-message-author-role],[data-testid^="conversation-turn"]';
  const SEND='[data-testid="send-button"],button[aria-label="Send prompt"],button[aria-label="Send message"],button[aria-label="Send"],button[aria-label="送出"],button[aria-label="傳送訊息"],button[aria-label="傳送提示"]';
  const STOP='[data-testid="stop-button"],[data-testid="stop-generating-button"],button[aria-label="Stop streaming"],button[aria-label="Stop generating"],button[aria-label="Stop response"],button[aria-label="Stop"],button[aria-label="停止生成"],button[aria-label="停止產生"],button[aria-label="停止回應"],button[aria-label="停止"]';
  const TERMINAL='button[data-testid="copy-turn-action-button"],button[data-testid="good-response-turn-action-button"],button[data-testid="bad-response-turn-action-button"],button[aria-label="Copy response"],button[aria-label="Good response"],button[aria-label="Bad response"],button[aria-label="複製回覆"]';
  const PLAN_LABELS=new Set(['task progress','research progress','research plan','task plan','工作進度','研究進度','研究計畫','任務進度','工作計畫']);
  const PHASES=new Map([
    ['thinking','thinking'],['思考中','thinking'],['正在思考','thinking'],['searching the web','search'],['正在搜尋網頁','search'],['搜尋網頁中','search'],
    ['analyzing','analyze'],['分析中','analyze'],['正在分析','analyze'],['running code','code'],['執行程式碼中','code'],['正在執行程式碼','code'],
    ['reading files','files'],['正在讀取檔案','files'],['讀取檔案中','files'],['generating image','image'],['正在產生圖片','image'],
    ['writing','write'],['撰寫中','write'],['waiting for approval','approval'],['waiting for confirmation','approval'],['等待授權','approval'],['等待確認','approval']]);
  const ERRORS=new Set(['something went wrong','an error occurred','network error','發生錯誤','發生網路錯誤']);
  const STATUSES=new Map([['pending','pending'],['not started','pending'],['尚未開始','pending'],['待處理','pending'],['running','running'],['in_progress','running'],['in progress','running'],['處理中','running'],['進行中','running'],['completed','completed'],['done','completed'],['已完成','completed'],['failed','failed'],['失敗','failed']]);
  const normal=s=>(s??'').trim().toLowerCase().replace(/[\s]+/g,' ').replace(/(?:\.{3}|…|。|\.)$/,'').trim();
  function routeFromUrl(url) {
    try {
      const u=new URL(url);
      if (u.protocol!=='https:'||u.hostname!=='chatgpt.com') return null;
      const p=u.pathname.replace(/\/+$/,'')||'/';
      let m=p.match(/^\/c\/([a-zA-Z0-9_-]{1,160})$/) || p.match(/^\/g\/[^/]+\/c\/([a-zA-Z0-9_-]{1,160})$/);
      if (m) return 'chat:'+m[1];
      if (p==='/') return 'draft:root';
      if (/^\/g\/[a-zA-Z0-9_-]{1,200}$/.test(p)) return 'draft:'+p;
      return null; // Unsupported route: fail closed instead of overlaying another page.
    } catch {return null;}
  }
  function rendered(el, viewport=false) {
    if (!el?.isConnected || el.closest('[hidden],[aria-hidden="true"],[inert]')) return false;
    const win=el.ownerDocument.defaultView;
    for(let n=el;n && n.nodeType===1;n=n.parentElement){
      const s=win.getComputedStyle(n);
      if (s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0) return false;
    }
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&(!viewport||(r.bottom>0&&r.right>0&&r.top<win.innerHeight&&r.left<win.innerWidth));
  }
  function verticalParent(el) {
    const p=el.parentElement;
    if(!p||['BODY','HTML'].includes(p.tagName))return false;
    const s=el.ownerDocument.defaultView.getComputedStyle(p);
    return ['block','flow-root'].includes(s.display)||(['flex','inline-flex'].includes(s.display)&&s.flexDirection==='column');
  }
  function findComposer(doc) {
    const editors=[...doc.querySelectorAll(EDITOR)].filter(e=>rendered(e,true)&&!e.closest(EXCLUDED));
    const named=editors.filter(e=>e.id==='prompt-textarea');
    const eligible=named.length===1?named:editors;
    if(eligible.length!==1)return {anchor:null,editor:null,kind:eligible.length?'ambiguous':'missing-editor'};
    const editor=eligible[0];
    const known=[editor.closest('form'),editor.closest('[data-testid="composer-root"]')].find(e=>e&&rendered(e,true)&&verticalParent(e));
    if(known)return {anchor:known,editor,kind:'known-root'};
    const r=editor.getBoundingClientRect();
    for(let e=editor.parentElement,d=0;e&&d<16;e=e.parentElement,d++){
      if(['BODY','HTML','MAIN'].includes(e.tagName)||e.matches('[role="main"]'))break;
      const b=e.getBoundingClientRect();
      if(rendered(e,true)&&verticalParent(e)&&b.width+2>=r.width&&b.width<=r.width+Math.max(400,r.width)&&b.height<=Math.max(320,r.height+220)&&b.top<=r.top+2&&b.bottom>=r.bottom-2&&[...e.querySelectorAll('button,[role="button"],input[type="submit"]')].some(c=>rendered(c,true)&&!editor.contains(c)))return {anchor:e,editor,kind:'semantic-root'};
    }
    return {anchor:null,editor,kind:'missing-root'};
  }
  const enabled=e=>!e.disabled&&e.getAttribute('aria-disabled')!=='true';
  function controls(doc,composer,selector) {
    if(!composer.anchor)return [];
    const all=[...doc.querySelectorAll(selector)].filter(e=>rendered(e,true)&&!e.closest(EXCLUDED));
    const scoped=all.filter(e=>composer.anchor.contains(e));
    return scoped.length?scoped:all.length===1?all:[];
  }
  function identity(el){
    if(!el)return null;
    const msg=el.getAttribute('data-message-id')||el.closest('[data-message-id]')?.getAttribute('data-message-id');
    if(msg&&/^[\w-]{1,180}$/.test(msg))return 'm:'+msg;
    const turn=el.closest('[data-testid^="conversation-turn"]')?.getAttribute('data-testid');
    return turn&&/^conversation-turn-[\w-]{1,180}$/.test(turn)?'t:'+turn:null;
  }
  function latestMessages(doc){
    // Only message-role metadata and the current assistant's explicit host widgets are inspected.
    const all=doc.querySelectorAll('[data-message-author-role="user"],[data-message-author-role="assistant"]');
    let user=null,assistant=null;
    // Search backwards and stop at the newest eligible user turn. Do not force
    // layout/style reads for every historical message on each streaming update.
    for(let i=all.length-1;i>=0;i--){const e=all[i];
      if(e.parentElement?.closest('[data-message-author-role]')||e.closest('dialog,[role="dialog"],[hidden],[aria-hidden="true"]')||!rendered(e))continue;
      if(e.dataset.messageAuthorRole==='user'){user=e;break;}
      if(!assistant)assistant=e;
    }
    if(!user)return {user:null,assistant:null,scope:null};
    let scope=assistant?.closest('[data-testid^="conversation-turn"]')||assistant;
    // Do not use a wrapper that also includes other turns.
    if(scope&&scope!==assistant&&(scope.contains(user)||scope.querySelectorAll('[data-message-author-role="assistant"]').length!==1))scope=assistant;
    return {user,assistant,scope};
  }
  const prose='pre,code,.markdown,[contenteditable="true"]';
  const actual=(el)=>rendered(el)&&!el.closest(prose);
  function explicitPlan(scope){
    if(!scope)return null;
    // Experimental adapter: semantic regions only. Unknown host layouts fall back to activity.
    const regions=[...scope.querySelectorAll('[data-testid="task-progress"],[data-testid="research-progress"],[data-testid="research-plan"],[role="region"][aria-label]')].filter(e=>actual(e)&&(PLAN_LABELS.has(normal(e.getAttribute('aria-label')))||['task-progress','research-progress','research-plan'].includes(e.getAttribute('data-testid'))));
    if(regions.length!==1)return null;
    const region=regions[0], candidates=[...region.querySelectorAll('[role="listitem"],li,[data-task-id]')];
    // A partial or nested/ambiguous list must not be presented as a known denominator.
    if(!candidates.length||candidates.length>40||candidates.some(e=>!actual(e)||e.parentElement?.closest('[role="listitem"],li,[data-task-id]')))return null;
    const rows=[];
    for(const [i,e] of candidates.entries()){
      const titleNodes=[...e.querySelectorAll('[data-task-title],[data-testid="task-title"]')].filter(actual);
      if(titleNodes.length!==1)return null;
      const title=titleNodes[0].innerText.trim();
      const statusNodes=[...e.querySelectorAll('[data-testid="task-status"]')].filter(actual);
      const raw=e.getAttribute('data-status')||(statusNodes.length===1?statusNodes[0].getAttribute('aria-label')||statusNodes[0].innerText:'');
      const status=STATUSES.get(normal(raw));
      if(!title||!status)return null;
      rows.push({id:e.getAttribute('data-task-id')||'row:'+i,title:title.slice(0,160),status});
    }
    return rows;
  }
  function read(doc,url,at,composer=findComposer(doc)) {
    const route=routeFromUrl(url);
    const blank={at,route,user:null,assistant:null,busy:false,waiting:false,terminal:false,error:false,phase:null,plan:null};
    if(!route)return blank;
    const {user,assistant,scope}=latestMessages(doc);
    let phase=null,error=false,terminal=false,explicitBusy=false;
    if(scope){
      terminal=[...scope.querySelectorAll(TERMINAL)].some(actual);
      explicitBusy=[scope,assistant].some(e=>e?.getAttribute('aria-busy')==='true');
      const signals=[...scope.querySelectorAll('[role="status"],[role="alert"],[data-testid="working-status"]')].filter(actual);
      const phases=new Set();
      for(const s of signals){const label=normal(s.innerText);if(PHASES.has(label))phases.add(PHASES.get(label));if(s.getAttribute('role')==='alert'&&ERRORS.has(label))error=true;}
      if(phases.size===1)phase=[...phases][0];
    }
    const stop=controls(doc,composer,STOP).length>0;
    const waiting=phase==='approval'&&!terminal&&!error;
    return {...blank,user:identity(user),assistant:identity(assistant),busy:stop||explicitBusy,waiting,terminal,error,phase,plan:explicitPlan(scope)};
  }
  function trustedAction(event,doc,composer,composing){
    if(!event.isTrusted||!composer.editor||!composer.anchor)return null;
    const target=event.target;
    if(event.type==='click'&&controls(doc,composer,STOP).some(e=>e.contains(target)))return 'stop';
    if(controls(doc,composer,STOP).length)return null;
    const sends=controls(doc,composer,SEND).filter(enabled);
    if(event.type==='click'&&sends.some(e=>e.contains(target)))return 'send';
    if(event.type==='keydown'&&event.key==='Enter'&&!event.repeat&&!event.shiftKey&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.isComposing&&event.keyCode!==229&&!composing&&composer.editor.contains(target)&&sends.length)return 'send';
    if(event.type==='submit'&&target?.tagName==='FORM'&&target.contains(composer.editor))return 'send';
    return null;
  }
  const api={routeFromUrl,rendered,findComposer,read,trustedAction};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.MyGPTStandardHost=api;
})(globalThis);

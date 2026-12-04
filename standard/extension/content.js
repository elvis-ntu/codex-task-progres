/* Browser-only Standard controller. It never submits, rewrites, or exports messages. */
(function(root){
  'use strict';
  const Core=root.MyGPTStandardCore, Host=root.MyGPTStandardHost;
  if(!Core||!Host)return;
  const ID='mygpt-task-progress-standard-dock';
  const STR={
    zh:{title:'myGPT Task Progress Bar · 標準版',idle:'待命',starting:'等待網頁確認送出',working:'已觀察到處理活動',waiting:'等待授權／確認',quiet:'暫無活動訊號 · 等待更新',finished:'已觀察到回覆停止',stopped:'已觀察到停止操作',error:'網頁回報錯誤',unconfirmed:'未確認工作結束',observed:'自開始觀察起',unknown:'完成比例未知',visible:'可見工作項完成',stale:'上次觀察 · 目前未顯示',activity:'活動指示（非完成比例）',pending:'待處理',running:'進行中',completed:'已完成',failed:'失敗',thinking:'思考中',search:'搜尋網頁',analyze:'分析',code:'執行程式碼',files:'讀取檔案',image:'產生圖片',write:'撰寫',approval:'等待授權'},
    en:{title:'myGPT Task Progress Bar · Standard',idle:'Ready',starting:'Waiting for send evidence',working:'Activity observed',waiting:'Waiting for approval',quiet:'No activity signal · awaiting updates',finished:'Response stopped (observed)',stopped:'Stop action observed',error:'Host reported an error',unconfirmed:'End not confirmed',observed:'Since observation began',unknown:'Completion unknown',visible:'Visible tasks complete',stale:'Last observation · no longer visible',activity:'Activity indicator, not completion',pending:'Pending',running:'In progress',completed:'Completed',failed:'Failed',thinking:'Thinking',search:'Searching the web',analyze:'Analyzing',code:'Running code',files:'Reading files',image:'Generating image',write:'Writing',approval:'Awaiting approval'}
  };
  const CSS=`:host{display:block!important;box-sizing:border-box;width:100%;margin:0 0 8px;flex:0 0 auto;align-self:stretch;color:inherit;font:12px/1.45 system-ui,sans-serif;min-width:0;}
  *{box-sizing:border-box}.panel{border:1px solid color-mix(in srgb,currentColor 20%,transparent);border-radius:12px;padding:9px 12px;background:color-mix(in srgb,currentColor 4%,transparent);max-height:min(30vh,240px);overflow:auto;}
  .header,.line,.task{display:flex;align-items:center;gap:8px;min-width:0}.header{justify-content:space-between}.title{font-weight:650;font-size:11px;opacity:.72;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.time{flex:none;font-weight:600;font-variant-numeric:tabular-nums}.line{justify-content:space-between;flex-wrap:wrap;margin-top:3px}.state{font-weight:600;overflow-wrap:anywhere}.metric{font-variant-numeric:tabular-nums;opacity:.85}.track{position:relative;height:5px;border-radius:4px;overflow:hidden;background:color-mix(in srgb,currentColor 16%,transparent);margin-top:7px}.fill{height:100%;width:0;background:#2aab7d;border-radius:4px;transition:width .18s linear}.track[data-kind=activity] .fill{width:30%;background:#4b95df;animation:move 1.8s ease-in-out infinite alternate}.track[data-kind=paused] .fill{width:30%;background:#b88b3a;opacity:.75}.track[data-stale=true] .fill{background:#b88b3a;opacity:.75}.rows{margin:6px 0 0;padding:0;list-style:none}.rows:empty{display:none}.task{justify-content:flex-start;margin:2px 0}.dot{width:12px;text-align:center;flex:none;font-weight:700}.task[data-status=completed] .dot{color:#22986e}.task[data-status=running] .dot{color:#4b95df}.task[data-status=failed] .dot{color:#df6969}.tasktext{overflow-wrap:anywhere;flex:1;min-width:0}.detail{font-size:11px;opacity:.72;margin-top:4px;overflow-wrap:anywhere}.detail:empty{display:none}@keyframes move{from{transform:translateX(-100%)}to{transform:translateX(335%)}}@media(prefers-reduced-motion:reduce){.track[data-kind=activity] .fill{animation:none;transform:translateX(100%)}.fill{transition:none}}`;
  function clockText(n){if(n<60)return n+'s';const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return (h?h+'h ':'')+m+'m '+String(s).padStart(2,'0')+'s';}
  function makePanel(doc,lang){
    const words=STR[lang]||STR.en;
    const host=doc.createElement('div');host.id=ID;host.dataset.mygptStandard='1';
    const shadow=host.attachShadow({mode:'open'});
    try {const sheet=new doc.defaultView.CSSStyleSheet();sheet.replaceSync(CSS);shadow.adoptedStyleSheets=[sheet];}
    catch {const style=doc.createElement('style');style.textContent=CSS;shadow.append(style);}
    const el=(tag,cls,text)=>{const e=doc.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
    const panel=el('section','panel');panel.setAttribute('aria-label',words.title);
    const header=el('div','header'),title=el('span','title',words.title),time=el('span','time');time.setAttribute('aria-hidden','true');header.append(title,time);
    const line=el('div','line'),state=el('span','state'),metric=el('span','metric');state.setAttribute('role','status');state.setAttribute('aria-live','polite');line.append(state,metric);
    const track=el('div','track'),fill=el('div','fill');track.setAttribute('role','progressbar');track.append(fill);
    const rows=el('ul','rows'),detail=el('div','detail');panel.append(header,line,track,rows,detail);shadow.append(panel);
    let lastRows='';
    const set=(e,t)=>{if(e.textContent!==t)e.textContent=t;};
    return {host,update(v){
      host.dataset.state=v.state;
      set(state,words[v.state]||v.state);set(time,v.state==='idle'?'—':clockText(v.elapsed));
      const known=v.percent!==null;
      set(metric,known?`${v.done}/${v.total} · ${v.percent}%`:v.state==='idle'?'':words.unknown);
      track.dataset.stale=String(v.stale);
      track.dataset.kind=known?'known':v.state==='working'||v.state==='starting'?'activity':v.state==='waiting'||v.state==='quiet'?'paused':'none';
      fill.style.width=known?v.percent+'%':track.dataset.kind==='none'?'0%':'30%';
      track.setAttribute('aria-label',known?(v.stale?words.stale:words.visible):words.activity);
      if(known){track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(v.percent));}
      else for(const k of ['aria-valuemin','aria-valuemax','aria-valuenow'])track.removeAttribute(k);
      const signature=JSON.stringify(v.rows);
      if(signature!==lastRows){
        rows.replaceChildren(...v.rows.map(r=>{const li=el('li','task');li.dataset.status=r.status;const dot=el('span','dot',({pending:'○',running:'◉',completed:'✓',failed:'×'})[r.status]);dot.setAttribute('aria-hidden','true');const text=el('span','tasktext',r.title);li.setAttribute('aria-label',`${r.title}: ${words[r.status]}`);li.append(dot,text);return li;}));lastRows=signature;
      }
      const parts=[];if(v.stale)parts.push(words.stale);else if(known)parts.push(words.visible);if(v.phase)parts.push(words[v.phase]);if(v.source==='observed')parts.push(words.observed);
      set(detail,parts.join(' · '));
    }};
  }
  function createController({doc=document,getUrl=()=>location.href,now=()=>Date.now(),lang=(navigator.language||'').toLowerCase().startsWith('zh')?'zh':'en',alive=()=>true,initialEnabled=true}={}){
    const win=doc.defaultView,tracker=Core.createTracker();let enabled=initialEnabled,disposed=false,panel=null,anchor=null,timer=null,queued=null,composing=false;
    let lastRoute=null,lastIdentity=null,blockedUser=null,health={mounted:false,reason:'initializing'};
    function unmount(){panel?.host.remove();panel=null;anchor=null;}
    function read(composer){
      let o=Host.read(doc,getUrl(),now(),composer);
      const identity=(o.user||'')+'|'+(o.assistant||'');
      if(lastRoute!==o.route){
        const oldUser=lastIdentity?.split('|')[0]||blockedUser;
        const draftMigration=lastRoute?.startsWith('draft:')&&o.route?.startsWith('chat:')&&o.user&&oldUser===o.user;
        // Even an empty transient DOM during navigation does not prove the old page is gone.
        blockedUser=!draftMigration&&lastRoute&&o.route&&oldUser&&(!o.user||o.user===oldUser)?oldUser:null;
        lastRoute=o.route;
      }
      lastIdentity=identity;
      if(blockedUser!==null){
        if(o.user&&o.user!==blockedUser){blockedUser=null;tracker.reset();}
        else o={...o,user:null,assistant:null,busy:false,waiting:false,terminal:false,error:false,phase:null,plan:null};
      }
      return o;
    }
    function tick(){
      if(disposed)return;
      if(!alive()){dispose();return;}
      if(!enabled){unmount();health={mounted:false,reason:'disabled'};return;}
      if(!Host.routeFromUrl(getUrl())){tracker.reset();lastRoute=lastIdentity=blockedUser=null;unmount();health={mounted:false,reason:'unsupported-route'};return;}
      const composer=Host.findComposer(doc),observation=read(composer),v=tracker.observe(observation);
      // Do not compete with the installed Advanced panel. Never change its settings.
      if([...doc.querySelectorAll('.ctp-extension-dock')].some(e=>Host.rendered(e))){unmount();health={mounted:false,reason:'advanced-present'};return;}
      if(!composer.anchor){unmount();health={mounted:false,reason:composer.kind};return;}
      if(!panel||anchor!==composer.anchor||!panel.host.isConnected||panel.host.nextElementSibling!==composer.anchor){
        unmount();doc.querySelectorAll('#'+ID+'[data-mygpt-standard="1"]').forEach(e=>e.remove());
        panel=makePanel(doc,lang);anchor=composer.anchor;anchor.before(panel.host);
      }
      panel.update(v);health={mounted:true,reason:'ready',state:v.state,visibleRows:v.total};
    }
    function schedule(){if(disposed||queued!==null)return;queued=win.setTimeout(()=>{queued=null;tick();},120);}
    function action(event){
      if(!enabled||disposed)return;
      const composer=Host.findComposer(doc),kind=Host.trustedAction(event,doc,composer,composing);
      if(!kind)return;const o=read(composer);if(kind==='send')tracker.noteSend(o);else tracker.noteStop(o);tick();
    }
    const onCompositionStart=()=>{composing=true;},onCompositionEnd=()=>{composing=false;};
    const observer=new win.MutationObserver(records=>{if(records.some(r=>r.type!=='childList'||![...r.addedNodes,...r.removedNodes].every(n=>n.id===ID)))schedule();});
    observer.observe(doc.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','aria-busy','aria-hidden','aria-disabled','data-testid','data-message-id','data-message-author-role','data-status','data-task-id','hidden','disabled','class','style']});
    for(const type of ['click','keydown','submit'])doc.addEventListener(type,action,true);
    doc.addEventListener('compositionstart',onCompositionStart,true);doc.addEventListener('compositionend',onCompositionEnd,true);
    doc.addEventListener('visibilitychange',schedule);win.addEventListener('popstate',schedule);win.addEventListener('pageshow',schedule);
    timer=win.setInterval(tick,750);
    function dispose(){if(disposed)return;disposed=true;observer.disconnect();win.clearInterval(timer);if(queued!==null)win.clearTimeout(queued);for(const type of ['click','keydown','submit'])doc.removeEventListener(type,action,true);doc.removeEventListener('compositionstart',onCompositionStart,true);doc.removeEventListener('compositionend',onCompositionEnd,true);doc.removeEventListener('visibilitychange',schedule);win.removeEventListener('popstate',schedule);win.removeEventListener('pageshow',schedule);unmount();tracker.reset();}
    const controller={tick,dispose,diagnostic:()=>({...health}),setEnabled(value){const next=value===true;if(enabled!==next){enabled=next;tracker.reset();lastRoute=lastIdentity=blockedUser=null;}tick();}};
    tick();return controller;
  }
  function attachRuntime(api,makeController=enabled=>createController({initialEnabled:enabled,alive:()=>{try{return !!api.runtime.id;}catch{return false;}}})){
    const key='mygpt-standard-enabled';
    let c=null,settingsChanged=false,disposed=false;
    const start=enabled=>{if(disposed)return;if(!c)c=makeController(enabled);else c.setEnabled(enabled);};
    const change=(changes,area)=>{if(area==='local'&&changes[key]){settingsChanged=true;start(changes[key].newValue!==false);}};
    const message=(message,sender,respond)=>{if(sender.id===api.runtime.id&&message?.type==='mygpt-standard-health'){respond(c?.diagnostic()||{mounted:false,reason:'initializing'});}return false;};
    api.storage.onChanged.addListener(change);
    api.runtime.onMessage.addListener(message);
    api.storage.local.get({[key]:true},values=>{if(!settingsChanged)start(!api.runtime.lastError&&values[key]!==false);});
    return {dispose(){disposed=true;api.storage.onChanged.removeListener(change);api.runtime.onMessage.removeListener(message);c?.dispose();}};
  }
  root.MyGPTStandardController={createController,attachRuntime};
  // Production entry point. Test fixtures invoke the same controller and runtime binding.
  if(typeof chrome!=='undefined'&&chrome.runtime?.id&&chrome.storage?.local&&location.hostname==='chatgpt.com'){
    root.__mygptStandardRuntime?.dispose();root.__mygptStandardRuntime=attachRuntime(chrome);
  }
})(globalThis);

from pathlib import Path
import base64, json, subprocess, os
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent
EXT=ROOT/'web-extension'
OUT=Path(os.environ.get('CTP_SANDBOX_OUTPUT',str(ROOT/'dist'/'sandbox-recovery')))
OUT.mkdir(parents=True,exist_ok=True)
def source(name):
    path=ROOT/name
    return path if path.is_file() else EXT/name
# Generate snapshots with the production store, rather than making up percentages.
raw=subprocess.check_output(['node','--input-type=module','-e', '''import {createProgressStore} from './live-state.mjs'; const s=createProgressStore(); const c='a'.repeat(64);const turnId='sandbox-actual-turn'; const rows=[];for(let done=1;done<=3;done++){s.report(c,{turnId,sequence:done-1,status:done===3?'ended':'running',tasks:[{title:'Verify reboot recovery',status:done===3?'completed':'in_progress',count:{done,total:3}}]});rows.push(s.read(c));}console.log(JSON.stringify(rows));'''],cwd=ROOT,text=True)
views=json.loads(raw)
def module_url(src): return 'data:text/javascript;base64,'+base64.b64encode(src.encode()).decode()
# Data-module URLs keep the renderer independent of external network policy.
# All module bodies are the hash-verified originals; only import specifiers change.
composer=source('composer-progress.mjs').read_text()
for f in ['progress-theme.mjs','progress-math.mjs']:
    composer=composer.replace('./'+f,module_url(source(f).read_text()))
dock=(EXT/'dock.mjs').read_text().replace('./composer-progress.mjs',module_url(composer))
lifecycle=module_url((EXT/'turn-lifecycle.mjs').read_text())
fixture='''<!doctype html><html><head><meta charset="utf-8"><style>body{background:#141414;color:#eee;font-family:system-ui;margin:0;display:flex;justify-content:center}main{width:min(900px,95vw);height:92vh;display:flex;flex-direction:column;justify-content:end}#host{display:flex;flex-direction:column}form,.semantic{padding:16px;border:1px solid #555;border-radius:20px;background:#202020}textarea,[role=textbox]{box-sizing:border-box;width:100%;height:50px;color:white;background:#202020;border:none;font:16px system-ui}button{padding:8px}h2{margin-bottom:auto}</style><style>'''+source('composer-progress.css').read_text()+(EXT/'dock.css').read_text()+'''</style></head><body><main><h2>Sandbox browser fixture (not ChatGPT)</h2><div id="host"><form><textarea id="prompt-textarea" placeholder="Ask anything"></textarea><button type="button">Send</button></form></div></main></body></html>'''
checks=[]
def ok(name, condition):
    assert condition,name
    checks.append(name); print('PASS',name,flush=True)
with sync_playwright() as p:
    for cycle in range(2):
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],timeout=8000)
        page=browser.new_page(viewport={'width':1024,'height':650},color_scheme='dark')
        page.set_content(fixture,timeout=5000)
        page.evaluate('''async ({dockURL,lifecycleURL})=>{const {createDock}=await import(dockURL);const {createTurnLifecycle}=await import(lifecycleURL);window.testDock=createDock(document,{language:'en'});window.testTurn=createTurnLifecycle();window.apply=(view,busy,error=false)=>{testTurn.receive(view,{busy,error});testDock.update(testTurn.snapshot('balanced'));};testTurn.begin();}''',{'dockURL':module_url(dock),'lifecycleURL':lifecycle})
        page.evaluate('(view)=>apply(view,true)',views[0])
        ok(f'browser launch {cycle+1}: 1/3 and 33% rendered',page.locator('.ctp-task-count').inner_text()=='1/3' and page.locator('.ctp-percent').inner_text()=='33%' and page.locator('.ctp-bar').evaluate('(x)=>x.value')==33)
        ok(f'browser launch {cycle+1}: dock visible directly above composer',page.evaluate('''()=>{const p=document.querySelector('.ctp-extension-dock'),e=document.querySelector('form');return p.nextElementSibling===e&&p.getBoundingClientRect().bottom<=e.getBoundingClientRect().top&&testDock.diagnostic().visible}'''))
        if cycle==0: page.screenshot(path=str(OUT/'sandbox-running-33.png'))
        page.evaluate('()=>apply(null,true,true)')
        ok(f'browser launch {cycle+1}: offline freezes actual count with connection-lost label',page.locator('.ctp-status').inner_text().startswith('Connection lost') and page.locator('.ctp-task-count').inner_text()=='1/3')
        page.evaluate('(view)=>apply(view,true)',views[1])
        ok(f'browser launch {cycle+1}: recovery displays 2/3 and 66%',page.locator('.ctp-task-count').inner_text()=='2/3' and page.locator('.ctp-percent').inner_text()=='66%')
        # Host can recreate the entire composer. The original dock must not persist elsewhere.
        page.evaluate('''()=>{document.querySelector('form').outerHTML='<div class="semantic"><div class="ProseMirror" role="textbox" contenteditable="true">Ask anything</div><button>Send</button></div>';testDock.ensure();}''')
        ok(f'browser launch {cycle+1}: ID-less composer remount retains verified rows',page.locator('.ctp-extension-dock').count()==1 and page.locator('.ctp-task-count').inner_text()=='2/3' and page.evaluate('()=>testDock.diagnostic().kind')=='semantic-root')
        page.evaluate('(view)=>apply(view,false)',views[2])
        ok(f'browser launch {cycle+1}: terminal 3/3 and 100%',page.locator('.ctp-task-count').inner_text()=='3/3' and page.locator('.ctp-percent').inner_text()=='100%' and 'Turn ended' in page.locator('.ctp-status').inner_text())
        if cycle==0: page.screenshot(path=str(OUT/'sandbox-ended-100.png'))
        page.set_viewport_size({'width':360,'height':650})
        ok(f'browser launch {cycle+1}: mobile width keeps metrics visible',page.locator('.ctp-task-count').is_visible() and page.locator('.ctp-percent').is_visible() and page.evaluate('''()=>[...document.querySelectorAll('.ctp-task')].every(r=>r.scrollWidth<=r.clientWidth)'''))
        page.evaluate('''()=>{testTurn.begin();testDock.update(testTurn.snapshot('balanced'));}''')
        ok(f'browser launch {cycle+1}: next turn clears completed rows without fabricated percent',page.locator('.ctp-task').count()==0 and page.locator('.ctp-percent').is_hidden() and page.locator('.ctp-bar').evaluate('(x)=>!x.hasAttribute("value")'))
        browser.close()
print(f'BROWSER FIXTURE: {len(checks)}/{len(checks)} assertions passed across 2 real Chromium launches')

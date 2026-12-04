"""Real Chromium MV3 extension integration, using only synthetic credentials.
Runs production JS, production MCP SDK/HTTP relay and actual popup UI/storage.
The host is an intercepted synthetic chatgpt.com page, NOT hosted ChatGPT.
For deterministic unattended testing, optional loopback/nativeMessaging
permissions are pre-granted in a TEST COPY of the built manifest; JS unchanged.
The Linux native messaging fixture returns an ephemeral test-only key.
"""
import json, os, sys, tempfile, shutil, secrets, subprocess, time, urllib.request, struct, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist'/'installed-extension-evidence'/os.environ.get('CTP_EVIDENCE_LABEL','candidate')
OUT.mkdir(parents=True,exist_ok=True)
KEY=secrets.token_hex(32)
ORIGIN='http://127.0.0.1:8789'
A='12345678-1234-1234-1234-123456789abc'
B='12345678-1234-1234-1234-123456789abd'
CHECKS=[]
def check(name,condition=True):
    if not condition: raise AssertionError(name)
    CHECKS.append(name)
    print('PASS:',name,flush=True)
def wait_for(fn,timeout=12):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        try:
            if fn(): return
        except Exception: pass
        time.sleep(.15)
    raise AssertionError('Timed out waiting for condition')
def get(url):
    with urllib.request.urlopen(url,timeout=3) as r: return json.load(r)
serial=0
def rpc(method,params):
    global serial
    serial+=1
    body=json.dumps(dict(jsonrpc='2.0',id=serial,method=method,params=params)).encode()
    req=urllib.request.Request(ORIGIN+'/mcp',data=body,headers={'Content-Type':'application/json','Accept':'application/json, text/event-stream','MCP-Protocol-Version':'2025-03-26'})
    with urllib.request.urlopen(req,timeout=5) as response:
        raw=response.read().decode()
    if raw.startswith('event:') or raw.startswith('data:'):
        raw=next(line[6:] for line in raw.splitlines() if line.startswith('data: '))
    result=json.loads(raw)
    assert 'error' not in result, 'MCP protocol failure: '+str(result.get('error',{}).get('code'))
    return result['result']
def tool(name,thread,args):
    result=rpc('tools/call',{'name':name,'arguments':args,'_meta':{'openai/subject':'sandbox-user','openai/session':thread,'openai/organization':'sandbox-org'}})
    assert not result.get('isError'), 'Tool error: '+name
    return result
def report(thread,turn,seq,done):
    result=tool('report_task_progress',thread,dict(turnId=turn,sequence=seq,status='ended' if done==3 else 'running',patch=bool(seq),tasks=[dict(title='Verified subitems',status='completed' if done==3 else 'in_progress',count=dict(done=done,total=3))]))
    return result['content'][0]['text']
FIXTURE='''<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
body{background:#151515;color:#eee;font:16px system-ui;margin:0;display:flex;justify-content:center} main{width:min(850px,94vw);height:95vh;display:flex;flex-direction:column;justify-content:space-between}
form{border:1px solid #555;border-radius:20px;padding:16px;background:#232323}textarea{width:95%;height:60px;background:#232323;color:#fff;font:16px system-ui}button{padding:8px} iframe{display:block;width:100%;height:50px;border:0}#composer{display:flex;flex-direction:column}
</style></head><body><main><section><h2>Installed extension sandbox — synthetic ChatGPT host</h2><div id="assistant" data-message-author-role="assistant"></div></section><div id="composer"><form><textarea id="prompt-textarea" placeholder="Ask anything"></textarea><button type="button" data-testid="send-button">Send</button><button type="button" data-testid="stop-button" hidden>Stop</button></form></div></main>
<script>document.querySelector('[data-testid="send-button"]').onclick=()=>{document.querySelector('[data-testid="stop-button"]').hidden=false;document.querySelector('[data-testid="send-button"]').hidden=true;};</script></body></html>'''
def new_turn(page):
    page.bring_to_front()
    page.locator('[data-testid="send-button"]').click()
def end_turn(page):
    page.evaluate("""()=>{document.querySelector('[data-testid="stop-button"]').hidden=true;document.querySelector('[data-testid="send-button"]').hidden=false;}""")
def rows(page,count,percent,shot=None):
    expect(page.locator('.ctp-task-count')).to_have_text(count,timeout=10000)
    expect(page.locator('.ctp-percent')).to_have_text(percent,timeout=10000)
    assert page.locator('.ctp-extension-dock').count()==1
    assert page.evaluate("""()=>{let x=document.querySelector('.ctp-extension-dock'), f=document.querySelector('form');return x.nextElementSibling===f&&x.getBoundingClientRect().bottom<=f.getBoundingClientRect().top+1}""")
    if shot: page.screenshot(path=str(OUT/shot))
def host_manifest(home,extension_id):
    # Use the actual Chrome native-messaging protocol and a synthetic credential.
    host=home/'fixture-native-host.py'
    keyfile=home/'fixture.key';keyfile.write_text(KEY);keyfile.chmod(0o600)
    host.write_text('#!'+sys.executable+'\nimport sys,struct,json,pathlib\nn=struct.unpack("<I",sys.stdin.buffer.read(4))[0]\nq=json.loads(sys.stdin.buffer.read(n))\nr={"ok":True,"installKey":pathlib.Path(__file__).with_name("fixture.key").read_text()} if q.get("type")=="get-native-install-key" else {"ok":False}\nb=json.dumps(r).encode();sys.stdout.buffer.write(struct.pack("<I",len(b))+b);sys.stdout.buffer.flush()\n')
    host.chmod(0o700)
    data=dict(name='com.taskprogress.live',description='Sandbox fixture only',path=str(host),type='stdio',allowed_origins=['chrome-extension://'+extension_id+'/'])
    for browser in ('chromium','google-chrome','google-chrome-for-testing','google-chrome-unstable'):
        folder=home/'.config'/browser/'NativeMessagingHosts';folder.mkdir(parents=True,exist_ok=True)
        (folder/'com.taskprogress.live.json').write_text(json.dumps(data))
def install(source,target):
    shutil.copytree(source,target,dirs_exist_ok=True)
    manifest=target/'manifest.json'; m=json.loads(manifest.read_text())
    # Unattended fixture pre-authorizes only the two permissions the real user
    # would grant. Do not modify production JavaScript, CSS, or popup HTML.
    m['permissions']=sorted(set(m['permissions']+['nativeMessaging']))
    m['host_permissions']=['http://127.0.0.1/*']
    m['optional_permissions']=[x for x in m.get('optional_permissions',[]) if x!='nativeMessaging']
    m['optional_host_permissions']=[x for x in m.get('optional_host_permissions',[]) if x!='http://127.0.0.1/*']
    manifest.write_text(json.dumps(m))
    assert all(p.read_bytes()==(target/p.relative_to(source)).read_bytes() for p in source.rglob('*') if p.is_file() and p.name!='manifest.json')
    return m['version']
def wait_worker(browser,ext,probe,extension_id=None):
    # Playwright can announce the Worker target before its Chrome runtime API
    # exists. Wait for the actual script and version, not merely the CDP event.
    manifest=json.loads((ext/'manifest.json').read_text())
    expected=manifest['background']['service_worker']
    seen=[]
    deadline=time.monotonic()+20
    while time.monotonic()<deadline:
        for worker in browser.service_workers:
            if not worker.url.startswith('chrome-extension://'): continue
            if extension_id and worker.url.split('/')[2]!=extension_id: continue
            if worker.url.split('/')[-1]!=expected: continue
            try:
                version=worker.evaluate("()=>globalThis.chrome?.runtime?.getManifest()?.version??null")
                if version==manifest['version']:
                    print('ACTUAL WORKER:',expected,'version',version,flush=True)
                    return worker
                seen.append(str(version))
            except Exception:
                seen.append('initializing')
        probe.wait_for_timeout(200)
    raise AssertionError('Worker not ready for '+expected+' version '+manifest['version']+'; observed '+str(seen[-8:]))

def launch(p,profile,ext,home,widget):
    browser=p.chromium.launch_persistent_context(str(profile),channel='chromium',headless=True,
        args=['--disable-extensions-except='+str(ext),'--load-extension='+str(ext),'--no-sandbox'],
        env={**os.environ,'HOME':str(home),'XDG_CONFIG_HOME':str(home/'.config')},viewport={'width':1100,'height':780},locale='en-US',timeout=20000)
    def route(r):
        url=r.request.url
        if url.startswith('https://chatgpt.com/'):
            r.fulfill(status=200,content_type='text/html',body=widget if '/fixture-widget' in url else FIXTURE)
        elif url.startswith(ORIGIN+'/') or url.startswith('chrome-extension://'):
            r.continue_()
        else:
            r.abort()
    browser.route('**/*',route)
    probe=browser.new_page();probe.goto('https://chatgpt.com/c/'+A)
    worker=wait_worker(browser,ext,probe)
    ext_id=worker.url.split('/')[2]
    host_manifest(home,ext_id)
    manifest_dir=profile/'NativeMessagingHosts'
    manifest_dir.mkdir(exist_ok=True)
    shutil.copyfile(home/'.config'/'chromium'/'NativeMessagingHosts'/'com.taskprogress.live.json',manifest_dir/'com.taskprogress.live.json')
    probe.close()
    return browser,worker,ext_id

def upgrade_in_place(browser,page,ext,source,extension_id):
    # Click the real Chromium developer reload control. runtime.reload from
    # an extension page was not reliably completing in this test environment.
    manager=browser.new_page()
    manager.goto('chrome://extensions/')
    item=manager.locator('extensions-item#'+extension_id)
    expect(item).to_have_count(1,timeout=10000)
    toggle=manager.locator('#devMode')
    if toggle.count() and toggle.get_attribute('aria-pressed')!='true':
        # Chrome uses a cr-toggle; its checked property is the authoritative state.
        if not toggle.evaluate('(x)=>x.checked===true'):
            toggle.click()
    reload_button=item.locator('#dev-reload-button')
    expect(reload_button).to_be_visible(timeout=10000)
    version=install(source,ext)
    reload_button.click()
    # Wait for the browser's own extension manager to show the updated version,
    # before refreshing the chat page. If it fails, report only public status.
    try:
        expect(item.locator('#version')).to_contain_text(version,timeout=15000)
    except BaseException:
        print('MANAGER STATE:',item.inner_text()[:350],flush=True)
        raise
    print('EXTENSION MANAGER LOADED VERSION:',version,flush=True)
    # Opening the actual new popup wakes the worker and proves the extension
    # context is registered. Reload the conversation only after that.
    popup=open_popup(browser,extension_id)
    expect(popup.locator('#copy-health')).to_be_enabled(timeout=15000)
    assert popup.evaluate('()=>chrome.runtime.getManifest().version')==version
    popup.close()
    manager.close()
    page.bring_to_front()
    page.reload()
    worker=wait_worker(browser,ext,page,extension_id)
    return worker,extension_id
def open_chat(ctx,thread):
    page=ctx.new_page()
    page.goto('https://chatgpt.com/c/'+thread)
    expect(page.locator('.ctp-extension-dock')).to_be_visible(timeout=12000)
    return page
def open_popup(ctx,extension_id):
    popup=ctx.new_page()
    popup.goto('chrome-extension://'+extension_id+'/popup.html')
    expect(popup.locator('#mode')).to_be_visible(timeout=10000)
    expect(popup.locator('#copy-health')).to_be_enabled(timeout=15000)
    # Historical fixtures predating dynamic version labels remain unchanged.
    version=popup.evaluate('()=>chrome.runtime.getManifest().version')
    if tuple(map(int,version.split('.'))) >= (0,4,14):
        expect(popup.locator('#extension-version')).to_have_text('Native Session · v'+version)
    return popup
def quick_ui(popup):
    return popup.locator('#saved-state').count()==1

def choose_mode(popup,mode):
    if quick_ui(popup): popup.locator(f'[data-mode="{mode}"]').click()
    else: popup.locator('#mode').select_option(mode)

def expect_mode(popup,mode):
    if quick_ui(popup): expect(popup.locator(f'[data-mode="{mode}"]')).to_have_attribute('aria-pressed','true',timeout=15000)
    else: expect(popup.locator('#mode')).to_have_value(mode)
def connect_native(popup,mode):
    if quick_ui(popup):
        choose_mode(popup,mode)
        # Older enabled legacy installations retain their explicit transport;
        # switching to Native is a single deliberate advanced action.
        expect(popup.locator('#mode')).to_be_enabled(timeout=15000)
        if popup.locator('#transport').input_value()!='native':
            popup.locator('#advanced summary').click()
            popup.locator('#transport').select_option('native')
        elif 'Native' not in popup.locator('#saved-state').inner_text():
            popup.locator('#advanced summary').click()
            popup.locator('#repair-native').click()
        expect(popup.locator('#saved-state')).to_contain_text('Native 已啟用',timeout=15000)
        expect_mode(popup,mode)
        expect(popup.locator('#save-global')).to_have_count(0)
        print('NATIVE HOST: real fixture native messaging succeeded via one-action settings',flush=True)
        return
    choose_mode(popup,mode)
    popup.locator('#connect-local').click()
    expect(popup.locator('#connect-local')).to_be_enabled(timeout=12000)
    status=popup.locator('#status').inner_text()
    assert '本機 Native Session 已驗證並儲存' in status, 'Actual native messaging setup failed: '+status
    print('NATIVE HOST: real fixture native messaging succeeded',flush=True)
    assert popup.locator('#native').is_checked()
    assert popup.locator('#enabled').is_checked()
def set_mode(popup,mode):
    choose_mode(popup,mode)
    if quick_ui(popup):
        expect(popup.locator('#mode')).to_be_enabled(timeout=15000)
        expect_mode(popup,mode)
        expect(popup.locator('#status')).to_contain_text('已自動儲存',timeout=10000)
    else:
        popup.locator('#save-global').click()
        expect(popup.locator('#status')).to_contain_text('已儲存',timeout=10000)
def link(page,thread):
    result=tool('connect_task_progress',thread,{})
    assert result.get('_meta',{}).get('ctp/claim'), 'Missing verified claim result'
    page.evaluate("""result=>{const box=document.querySelector('#assistant');box.replaceChildren();const f=document.createElement('iframe');f.src='/fixture-widget';f.onload=()=>{f.contentWindow.postMessage({jsonrpc:'2.0',id:1,result:{}},'*');f.contentWindow.postMessage({jsonrpc:'2.0',method:'ui/notifications/tool-result',params:result},'*')};box.append(f)}""",result)
    expect(page.frame_locator('#assistant iframe').locator('#status')).to_have_text('myGPT Task Progress Bar link v2: connected',timeout=15000)
def start_relay(tmp):
    env={**os.environ,'CTP_NATIVE_INSTALL_KEY':KEY,'CTP_NATIVE_STATE_PATH':str(tmp/'bindings'),'HOST':'127.0.0.1','PORT':'8789'}
    env['CTP_TRACE_PATH']=str(OUT/'http-trace.jsonl')
    process=subprocess.Popen(['node','tests/trace-relay.mjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    wait_for(lambda: get(ORIGIN+'/health').get('nativeSession') is True)
    rpc('initialize',{'protocolVersion':'2025-03-26','capabilities':{},'clientInfo':{'name':'browser-fixture','version':'1.0'}})
    return process
def stop_relay(process):
    if process.poll() is None: process.kill();process.wait(timeout=5)
def config_summary(worker):
    # Never return the actual key, reader seed, ticket, or user text to logs.
    return worker.evaluate("""async()=>{const c=(await chrome.storage.local.get('ctp:global:v1'))['ctp:global:v1'];return c?{enabled:c.enabled,mode:c.mode,native:c.nativeSession===true,hasKey:typeof c.installKey==='string',hasSeed:typeof c.seed==='string'}:null}""")
def diagnostics(worker,thread):
    state=worker.evaluate("""async thread=>{
        const config=(await chrome.storage.local.get('ctp:global:v1'))['ctp:global:v1'];
        const records=Object.values(await chrome.storage.session.get(null)).filter(x=>x?.thread===thread);
        let peers=[];
        for(const t of await chrome.tabs.query({})) {
          try{let d=await chrome.tabs.sendMessage(t.id,{type:'composer-health'},{frameId:0});if(d)peers.push({stage:d.stage,native:d.native,mode:d.mode,paired:d.paired,reason:d.pairingReason,relayHttp:d.relayHttp,relayError:d.relayError,reportStatus:d.reportStatus,tasks:d.tasks})}catch{}
        }
        return {manifestVersion:chrome.runtime.getManifest().version,explicitOverride:!!(await chrome.storage.local.get('ctp:thread:'+thread))['ctp:thread:'+thread],mode:config?.mode,enabled:config?.enabled,native:config?.nativeSession===true,hasKey:typeof config?.installKey==='string',records:records.map(r=>({relayHttp:r.relayHttp,relayError:r.relayError,reportStatus:r.reportStatus,tasks:r.tasks})),peers};
    }""",thread)
    print('SANITIZED BROWSER DIAGNOSTICS:',json.dumps(state,ensure_ascii=False),flush=True)
    trace_path=OUT/'http-trace.jsonl'
    if trace_path.exists(): print('SANITIZED HTTP TRACE:',trace_path.read_text().splitlines()[-12:],flush=True)
    return state
def fresh_install():
  with tempfile.TemporaryDirectory(prefix='ctp-fresh-') as directory, sync_playwright() as p:
    tmp=Path(directory);home=tmp/'home';home.mkdir()
    ext=tmp/'extension';profile=tmp/'profile'
    current=Path(os.environ.get('CTP_CURRENT_EXTENSION',str(ROOT/'dist'/'web-extension')))
    upgrade_from=os.environ.get('CTP_UPGRADE_FROM')
    install(Path(upgrade_from) if upgrade_from else current,ext)
    process=start_relay(tmp);ctx=None;page=None
    try:
      widget=rpc('resources/read',{'uri':'ui://task-progress/session-link.html'})['contents'][0]['text']
      ctx,worker,extension_id=launch(p,profile,ext,home,widget)
      page=open_chat(ctx,A)
      popup=open_popup(ctx,extension_id);connect_native(popup,'detailed')
      check('Fresh installed extension: real Native Messaging and saved Detailed',config_summary(worker)=={'enabled':True,'mode':'detailed','native':True,'hasKey':True,'hasSeed':True})
      popup.close();page.bring_to_front()
      expect(page.locator('.ctp-status')).to_contain_text('waiting for MCP',timeout=8000)
      new_turn(page)
      assert 'connect_task_progress' in report(A,'fresh-install-turn',0,1)
      link(page,A);rows(page,'1/3','33%','01-fresh-33.png')
      check('Fresh Detailed installed extension renders 1/3 with actual widget and MCP')
      check('Fresh claim communicates Detailed cadence', 'Detailed:' in report(A,'fresh-install-turn',1,2))
      rows(page,'2/3','66%','02-fresh-66.png')
      report(A,'fresh-install-turn',2,3);end_turn(page);rows(page,'3/3','100%','03-fresh-100.png')
      check('Fresh Detailed 100% shown')
      if os.environ.get('CTP_QUICK_SETTINGS')=='1':
        # Reproduce the user's exact saved state (disabled, legacy flags,
        # intact original reader seed, no native key). Actual UI interaction
        # must restore it without a second click or a save button.
        worker.evaluate("""async()=>{const k='ctp:global:v1',c=(await chrome.storage.local.get(k))[k];delete c.nativeSession;delete c.installKey;delete c.transportPreference;c.enabled=false;c.prepareDraft=true;c.attachDraft=true;await chrome.storage.local.set({[k]:c});}""")
        popup=open_popup(ctx,extension_id)
        expect_mode(popup,'off')
        expect(popup.locator('#save-global')).to_have_count(0)
        choose_mode(popup,'balanced')
        expect(popup.locator('#saved-state')).to_contain_text('Balanced · Native 已啟用',timeout=15000)
        popup.screenshot(path=str(OUT/'14-quick-settings-enabled.png'))
        popup.close()
        check('Single mode selection restores the exact disabled saved config',config_summary(worker)=={'enabled':True,'mode':'balanced','native':True,'hasKey':True,'hasSeed':True})
        popup=open_popup(ctx,extension_id)
        expect_mode(popup,'balanced')
        check('Closing and reopening settings retains the enabled selection')
        # Submit another selection then immediately destroy the settings page.
        # The worker must complete the transaction after the page is gone.
        choose_mode(popup,'detailed')
        popup.close()
        wait_for(lambda: config_summary(worker)['mode']=='detailed')
        check('Worker persists selection when settings page closes immediately')
        popup=open_popup(ctx,extension_id)
        expect_mode(popup,'detailed')
        popup.close();page.bring_to_front();page.wait_for_timeout(2500);new_turn(page)
        check('One-action recovery resumes Detailed without a new claim','Detailed:' in report(A,'quick-recovered-turn',0,1))
        rows(page,'1/3','33%','15-quick-recovery-33.png')
        report(A,'quick-recovered-turn',1,2);rows(page,'2/3','66%','16-quick-recovery-66.png')
        report(A,'quick-recovered-turn',2,3);end_turn(page);rows(page,'3/3','100%','17-quick-recovery-100.png')
        check('One-action recovery shows actual 33%, 66%, and 100%')
      if os.environ.get('CTP_RECOVERY_FAULT')=='missing-key':
        # Test fixture only: remove the key from an already opted-in native
        # configuration, leaving its valid seed and all visible choices intact.
        before=config_summary(worker)
        worker.evaluate("""async()=>{const k='ctp:global:v1', c=(await chrome.storage.local.get(k))[k];delete c.installKey;await chrome.storage.local.set({[k]:c});}""")
        check('Injected missing key while visible enabled and Native settings remain true',config_summary(worker)=={**before,'hasKey':False})
        page.reload()
        page.wait_for_timeout(3000);new_turn(page)
        text=report(A,'recover-missing-key-turn',0,1)
        check('Missing saved credential recovers existing Detailed reader without reconnect','Detailed:' in text)
        rows(page,'1/3','33%','09-credential-recovery-33.png')
        report(A,'recover-missing-key-turn',1,2);rows(page,'2/3','66%','10-credential-recovery-66.png')
        report(A,'recover-missing-key-turn',2,3);end_turn(page);rows(page,'3/3','100%','11-credential-recovery-100.png')
        check('Actual Chromium shows verified progress with recovered credential')
        check('Recovery does not rewrite stored consent or original reader identity',config_summary(worker)=={**before,'hasKey':False})
        # A separate legacy fault: older Detailed save discarded both the
        # native flag and key. Exercise the real Save button, not Connect.
        worker.evaluate("""async()=>{const k='ctp:global:v1',c=(await chrome.storage.local.get(k))[k];delete c.nativeSession;delete c.installKey;await chrome.storage.local.set({[k]:c});}""")
        popup=open_popup(ctx,extension_id)
        if quick_ui(popup):
            connect_native(popup,'balanced')
        else:
            choose_mode(popup,'balanced')
            popup.locator('#native').check()
            popup.locator('#save-global').click()
            expect(popup.locator('#status')).to_contain_text('已儲存',timeout=12000)
        check('Actual settings restore older missing native flag and key',config_summary(worker)=={**before,'mode':'balanced'})
        popup.close();page.bring_to_front();page.wait_for_timeout(2500);new_turn(page)
        check('Recovered Balanced retains original verified reader without new link',report(A,'recover-save-turn',0,1)=='OK')
        rows(page,'1/3','33%','12-save-recovery-33.png')
        report(A,'recover-save-turn',1,3);end_turn(page);rows(page,'3/3','100%','13-save-recovery-100.png')
        check('Saved Balanced mode renders task count after recovery')
        print('CREDENTIAL RECOVERY ACCEPTANCE:',len(CHECKS),'checks passed',flush=True)
        return
      if upgrade_from:
        # The user's current v0.4.9 installation already has a valid binding.
        # Upgrade the exact same browser profile and extension path. Do NOT
        # click Connect or Save, and do not change local credentials.
        saved_before=config_summary(worker)
        worker,new_id=upgrade_in_place(ctx,page,ext,current,extension_id)
        check('Direct upgrade preserves ID and Detailed authorization without reconnect',new_id==extension_id and config_summary(worker)==saved_before)
        expect(page.locator('.ctp-extension-dock')).to_be_visible(timeout=12000)
        page.wait_for_timeout(2500);new_turn(page)
        check('Direct upgrade continues Detailed MCP without link request','Detailed:' in report(A,'direct-upgrade-turn',0,1))
        rows(page,'1/3','33%','06-direct-upgrade-33.png')
        assert 'Detailed:' in report(A,'direct-upgrade-turn',1,2)
        rows(page,'2/3','66%','07-direct-upgrade-66.png')
        report(A,'direct-upgrade-turn',2,3);end_turn(page);rows(page,'3/3','100%','08-direct-upgrade-100.png')
        check('Direct upgrade displays 1/3, 2/3 and 3/3 without changing settings')
      popup=open_popup(ctx,extension_id);set_mode(popup,'balanced');popup.close();page.bring_to_front()
      page.wait_for_timeout(2500);new_turn(page)
      check('Balanced cadence after Detailed','OK'==report(A,'fresh-balanced-turn',0,1))
      rows(page,'1/3','33%')
      report(A,'fresh-balanced-turn',1,3);end_turn(page);rows(page,'3/3','100%')
      popup=open_popup(ctx,extension_id);set_mode(popup,'eco')
      check('Eco preserves authorization',config_summary(worker)['native'] and config_summary(worker)['hasKey'])
      set_mode(popup,'detailed');popup.close();page.bring_to_front()
      check('Detailed restored after Eco',config_summary(worker)['native'] and config_summary(worker)['mode']=='detailed')
      ctx.close();ctx=None;stop_relay(process);process=start_relay(tmp)
      check('Relay restarted with ready recovery',get(ORIGIN+'/health')['nativeRecovery']=='ready')
      ctx,worker,new_id=launch(p,profile,ext,home,widget)
      check('Browser restarted with retained ID and Detailed',new_id==extension_id and config_summary(worker)['mode']=='detailed')
      page=open_chat(ctx,A);page.wait_for_timeout(2500);new_turn(page)
      check('Same conversation resumes Detailed without claim after restart','Detailed:' in report(A,'fresh-restarted-turn',0,1))
      rows(page,'1/3','33%','04-restart-33.png')
      report(A,'fresh-restarted-turn',1,3);end_turn(page);rows(page,'3/3','100%')
      fresh=open_chat(ctx,B);new_turn(fresh)
      check('New conversation gets separate claim after restart','connect_task_progress' in report(B,'fresh-second-turn',0,1))
      link(fresh,B);rows(fresh,'1/3','33%','05-second-33.png')
      check('New conversation Detailed cadence','Detailed:' in report(B,'fresh-second-turn',1,2))
      rows(fresh,'2/3','66%')
      page.bring_to_front();rows(page,'3/3','100%')
      check('Two browser conversations remain isolated')
      fresh.bring_to_front();report(B,'fresh-second-turn',2,3);end_turn(fresh);rows(fresh,'3/3','100%')
      check('New conversation finishes at 100%')
    except BaseException:
      if page:
        try: page.screenshot(path=str(OUT/'failure.png'))
        except Exception: pass
      if ctx:
        try: diagnostics(worker,A)
        except Exception: pass
      raise
    finally:
      if ctx: ctx.close()
      stop_relay(process)
      (OUT/'results.json').write_text(json.dumps(dict(passed=CHECKS,scope='installed Chromium, real local MCP SDK and Linux Native Messaging, pre-granted test permissions, synthetic ChatGPT host'),indent=2))
  print('FRESH INSTALL ACCEPTANCE:',len(CHECKS),'checks passed',flush=True)

def main():
  with tempfile.TemporaryDirectory(prefix='ctp-installed-') as directory, sync_playwright() as p:
    tmp=Path(directory);home=tmp/'home';home.mkdir()
    ext=tmp/'extension';profile=tmp/'profile'
    old=Path(os.environ['CTP_OLD_EXTENSION']);current=Path(os.environ.get('CTP_CURRENT_EXTENSION',str(ROOT/'dist'/'web-extension')))
    current_version=json.loads((current/'manifest.json').read_text())['version']
    assert install(old,ext)=='0.4.7'
    process=start_relay(tmp)
    ctx=None;page=None
    try:
      widget=rpc('resources/read',{'uri':'ui://task-progress/session-link.html'})['contents'][0]['text']
      ctx,worker,extension_id=launch(p,profile,ext,home,widget)
      page=open_chat(ctx,A)
      expect(page.locator('.ctp-status')).to_have_text('Open extension to enable global setup',timeout=8000)
      page.screenshot(path=str(OUT/'01-unconfigured-actual-browser.png'))
      check('Exact unpaired screenshot symptom reproduced in a real installed extension with no global configuration')
      popup=open_popup(ctx,extension_id)
      connect_native(popup,'balanced')
      popup.close();page.bring_to_front()
      expect(page.locator('.ctp-status')).to_contain_text('waiting for MCP',timeout=8000)
      new_turn(page)
      assert 'connect_task_progress' in report(A,'old-balanced-turn',0,1)
      link(page,A);rows(page,'1/3','33%')
      report(A,'old-balanced-turn',1,3);end_turn(page);rows(page,'3/3','100%')
      check('Old Balanced actually renders task rows through installed browser + real MCP relay and widget')
      popup=open_popup(ctx,extension_id)
      set_mode(popup,'detailed')
      check('Old v0.4.7 Detailed save drops native authorization',config_summary(worker)=={'enabled':True,'mode':'detailed','native':False,'hasKey':False,'hasSeed':True})
      popup.close();page.bring_to_front()
      new_turn(page);report(A,'old-detailed-turn',0,1)
      expect(page.locator('.ctp-task-count')).to_have_count(0,timeout=8000)
      page.screenshot(path=str(OUT/'02-old-detailed-no-tasks.png'))
      check('Old Detailed mode loses actual task rows despite successful reporter')
      worker,new_id=upgrade_in_place(ctx,page,ext,current,extension_id)
      check('Upgrade keeps installed extension ID and real browser storage',new_id==extension_id and config_summary(worker)['mode']=='detailed')
      check('Actual MV3 worker is the new version after explicit reload',worker.evaluate('chrome.runtime.getManifest().version')==current_version)
      if current_version=='0.4.10': check('Candidate uses content-addressed new entry',worker.url.split('/')[-1].startswith('background-'))
      expect(page.locator('.ctp-extension-dock')).to_be_visible(timeout=12000)
      popup=open_popup(ctx,extension_id)
      connect_native(popup,'detailed')
      check('Real new popup restores Detailed using real native messaging',config_summary(worker)=={'enabled':True,'mode':'detailed','native':True,'hasKey':True,'hasSeed':True})
      popup.screenshot(path=str(OUT/'03-new-popup.png'))
      popup.close();page.bring_to_front()
      # Previously linked session: no new widget is required. Use the browser
      # poll to re-announce preference; the next report must say Detailed.
      page.wait_for_timeout(3000)
      diagnostics(worker,A)
      new_turn(page)
      text=report(A,'new-detailed-turn',0,1)
      print('MCP initial cadence:', 'Detailed' if 'Detailed:' in text else 'not-detailed',flush=True)
      try: rows(page,'1/3','33%','04-detailed-33.png')
      except BaseException:
        diagnostics(worker,A)
        raise
      check('Actual MCP report returns Detailed after browser synchronization','Detailed:' in text)
      check('Installed Detailed content script renders 1/3 and 33%')
      assert 'Detailed:' in report(A,'new-detailed-turn',1,2)
      rows(page,'2/3','66%','05-detailed-66.png')
      check('Installed Detailed updates verified subitems to 2/3 and 66%')
      report(A,'new-detailed-turn',2,3);end_turn(page);rows(page,'3/3','100%','06-detailed-100.png')
      check('Installed Detailed renders terminal 3/3 and 100% above composer')
      popup=open_popup(ctx,extension_id);set_mode(popup,'balanced');popup.close();page.bring_to_front();page.wait_for_timeout(1800)
      new_turn(page);check('Balanced switch updates actual MCP cadence',report(A,'new-balanced-turn',0,1)=='OK')
      rows(page,'1/3','33%')
      report(A,'new-balanced-turn',1,3);end_turn(page);rows(page,'3/3','100%')
      popup=open_popup(ctx,extension_id);set_mode(popup,'eco')
      check('Eco saved with real retained authorization',config_summary(worker)['native'] and config_summary(worker)['hasKey'])
      set_mode(popup,'detailed');popup.close();page.bring_to_front();page.wait_for_timeout(1800)
      check('Return to Detailed retains real saved authorization',config_summary(worker)['mode']=='detailed' and config_summary(worker)['native'])
      ctx.close();ctx=None;stop_relay(process)
      process=start_relay(tmp)
      check('Actual Relay process restarted with ready encrypted recovery file',get(ORIGIN+'/health')['nativeRecovery']=='ready')
      ctx,worker,new_id=launch(p,profile,ext,home,widget)
      check('Actual browser restart preserves Detailed and extension ID',new_id==extension_id and config_summary(worker)['mode']=='detailed' and config_summary(worker)['native'])
      page=open_chat(ctx,A);page.wait_for_timeout(1800);new_turn(page)
      check('Same conversation reports Detailed after browser + Relay restart without connect', 'Detailed:' in report(A,'after-restart-turn',0,1))
      rows(page,'1/3','33%','07-restart-33.png')
      report(A,'after-restart-turn',1,3);end_turn(page);rows(page,'3/3','100%')
      fresh=open_chat(ctx,B);new_turn(fresh)
      check('Fresh conversation requests its own real claim', 'connect_task_progress' in report(B,'fresh-detailed-turn',0,1))
      link(fresh,B);rows(fresh,'1/3','33%','08-fresh-33.png')
      check('Fresh conversation obtains Detailed cadence via actual iframe claim','Detailed:' in report(B,'fresh-detailed-turn',1,2))
      rows(fresh,'2/3','66%')
      page.bring_to_front();rows(page,'3/3','100%')
      check('Parallel conversation remains isolated in actual browser')
      fresh.bring_to_front();report(B,'fresh-detailed-turn',2,3);end_turn(fresh);rows(fresh,'3/3','100%')
      check('Fresh Detailed terminal visible')
    except BaseException:
      if page:
        try: page.screenshot(path=str(OUT/'failure.png'))
        except Exception: pass
      raise
    finally:
      if ctx: ctx.close()
      stop_relay(process)
      (OUT/'results.json').write_text(json.dumps(dict(passed=CHECKS,scope='real Chromium extension, pre-authorized fixture manifest, real local MCP SDK, synthetic chat and Linux native host; not hosted ChatGPT/Windows'),indent=2))
  print('INSTALLED EXTENSION ACCEPTANCE:',len(CHECKS),'checks passed',flush=True)
def permission_flow():
  # Exact production built manifest: unlike the other browser cases,
  # optional permissions are NOT pre-granted or modified.
  with tempfile.TemporaryDirectory(prefix='ctp-ungranted-') as directory, sync_playwright() as p:
    tmp=Path(directory);home=tmp/'home';home.mkdir()
    ext=tmp/'extension';profile=tmp/'profile';current=ROOT/'dist'/'web-extension'
    shutil.copytree(current,ext)
    assert (ext/'manifest.json').read_bytes()==(current/'manifest.json').read_bytes()
    ctx=None
    try:
      ctx,worker,extension_id=launch(p,profile,ext,home,'')
      def has_permissions():
        return worker.evaluate("""()=>chrome.permissions.contains({permissions:['nativeMessaging'],origins:['http://127.0.0.1/*']})""")
      check('Actual fresh browser with unmodified manifest has no Native permission',not has_permissions())
      def options_page():
        # Call the exact production extension helper from a trusted extension
        # document. No external URL, manifest change, or permission injection.
        trigger=open_popup(ctx,extension_id)
        url='chrome-extension://'+extension_id+'/popup.html'
        with ctx.expect_page(timeout=15000) as opened:
            trigger.evaluate("""async()=>{const m=await import(chrome.runtime.getURL('quick-settings.mjs'));return m.openQuickSettingsTab(chrome)}""")
        page=opened.value
        page.wait_for_url(url,timeout=15000)
        trigger.close()
        expect(page.locator('#mode')).to_be_enabled(timeout=10000)
        return page
      popup=options_page()
      expect_mode(popup,'off')
      choose_mode(popup,'balanced')
      expect(popup.locator('#pending-box')).to_be_visible(timeout=10000)
      check('Explicit mode selection without permission leaves the actual setting disabled',config_summary(worker) is None and not has_permissions())
      expect_mode(popup,'off')
      popup.screenshot(path=str(OUT/'18-permission-pending.png'))
      popup.close()
      popup=options_page()
      expect(popup.locator('#pending-box')).to_be_visible(timeout=10000)
      check('Extension-owned settings tab resumes bounded pending intent after close')
      popup.locator('#cancel-connection').click()
      expect(popup.locator('#pending-box')).to_be_hidden(timeout=10000)
      expect_mode(popup,'off')
      check('Cancel preserves disabled state and does not grant browser access',config_summary(worker) is None and not has_permissions())
      popup.screenshot(path=str(OUT/'19-permission-canceled.png'))
    finally:
      if ctx: ctx.close()
      (OUT/'results.json').write_text(json.dumps(dict(passed=CHECKS,scope='actual built Chromium manifest, no optional permission pregrant, extension-owned tab API and pending/cancel; interactive grant dialog is not automated'),indent=2))
  print('PERMISSION FLOW ACCEPTANCE:',len(CHECKS),'checks passed',flush=True)

if __name__=='__main__':
    if os.environ.get('CTP_SCENARIO')=='fresh': fresh_install()
    elif os.environ.get('CTP_SCENARIO')=='permission': permission_flow()
    else: main()

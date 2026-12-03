import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createNativeRecovery,nativeRecoveryPath} from './native-recovery.mjs';
import {handleReport} from './native-mcp.mjs';
import {createNativeSessionRouter} from './native-session.mjs';
import {createProgressStore} from './live-state.mjs';
import {handleNativeRequest} from './native-http.mjs';
import {nativeSnapshot} from './web-extension/native-client.mjs';

// Synthetic credentials and metadata; no real installation secrets are used.
const install='d'.repeat(64), reader='a'.repeat(64), other='b'.repeat(64);
const meta=(session='conversation-a',subject='test-subject',org='test-org')=>({'openai/session':session,'openai/subject':subject,'openai/organization':org});
const first=(turnId='turn-before')=>({turnId,sequence:0,status:'running',tasks:[{title:'Private task fixture',status:'in_progress',count:{done:1,total:3}}]});
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'ctp-recovery-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return join(dir,'native-bindings.v1');}
function restart(path,key=install,clock=Date.now){return createNativeSessionRouter({store:createProgressStore({clock}),clock,persistence:createNativeRecovery(path,key)});}
function bind(router,identity=meta(),cap=reader){assert.equal(router.report(identity,first()).linked,false);const ticket=router.issue(identity);assert.equal(router.claim(cap,ticket),true);return ticket;}
async function serve(router){const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,install))res.writeHead(404).end();});server.listen(0,'127.0.0.1');await once(server,'listening');return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};}
const browserRequest=(url,options)=>fetch(url,{...options,headers:{...options.headers,Origin:'chrome-extension://'+'a'.repeat(32)}});
const pair=(origin,channel=reader,key=install)=>({origin,channel,installKey:key,mode:'balanced'});
const read=(origin,channel=reader,key=install)=>nativeSnapshot(pair(origin,channel,key),{type:'snapshot'},false,browserRequest);

test('browser client module, authorized HTTP, and task store recover counts and percentage after restart',async t=>{
  const path=fixture(t),before=restart(path),a=await serve(before);let ticket;
  try{
    assert.equal(before.report(meta(),first()).linked,false);ticket=before.issue(meta());
    assert.equal((await nativeSnapshot(pair(a.origin),{type:'native-claim',ticket},false,browserRequest)).ok,true);
    assert.equal((await read(a.origin)).snapshot.percent,33);
  }finally{await a.close();}
  const after=restart(path),b=await serve(after);
  try{
    assert.equal(after.recoveryStatus(),'ready');
    assert.equal((await read(b.origin)).snapshot,null); // no stale running tasks
    assert.equal(after.claim(reader,ticket),false); // tickets never survive restart
    assert.equal(after.report(meta(),first('turn-after')).linked,true);
    assert.equal(after.issue(meta()),null);
    const running=(await read(b.origin)).snapshot;
    assert.equal(running.turnId,'turn-after');assert.deepEqual(running.tasks[0].count,{done:1,total:3});assert.equal(running.percent,33);
    after.report(meta(),{turnId:'turn-after',sequence:1,status:'ended',patch:true,tasks:[{title:'Private task fixture',status:'completed',count:{done:3,total:3}}]});
    assert.equal((await read(b.origin)).snapshot.percent,100);assert.equal((await read(b.origin)).snapshot.completed,1);
    assert.equal((await read(b.origin,other)).snapshot,null);assert.equal((await read(b.origin,reader,'e'.repeat(64))).relayHttp,401);
    const encrypted=readFileSync(path);
    for(const forbidden of [install,reader,ticket,'conversation-a','test-subject','Private task fixture'])assert.equal(encrypted.includes(forbidden),false);
  }finally{await b.close();}
});

test('fresh ticket for rotated host identity can replace dormant binding of same owner, never an active binding',t=>{
  const path=fixture(t),before=restart(path);bind(before);
  const after=restart(path),rotated=meta('rotated-session');
  assert.equal(after.report(rotated,first('turn-rotated')).linked,false);
  assert.equal(after.claim(reader,after.issue(rotated)),true);
  assert.equal(after.read(reader).turnId,'turn-rotated');
  assert.equal(after.report(meta(),first('turn-old-again')).linked,false);
  assert.equal(after.claim(reader,after.issue(meta())),false);
  const reopened=restart(path);
  assert.equal(reopened.report(rotated,first('turn-reopened')).linked,true);
  assert.equal(reopened.read(reader).turnId,'turn-reopened');
});

test('wrong account or organization cannot take a dormant reader; active sessions remain isolated',t=>{
  const path=fixture(t),before=restart(path);bind(before);
  const after=restart(path);
  for(const identity of [meta('same','different-subject'),meta('same','test-subject','different-org')]){
    assert.equal(after.report(identity,first()).linked,false);assert.equal(after.claim(reader,after.issue(identity)),false);
  }
  assert.equal(after.report(meta(),first('turn-after')).linked,true);
  const b=meta('conversation-b');assert.equal(after.report(b,first('turn-other')).linked,false);
  const ticket=after.issue(b);assert.equal(after.claim(reader,ticket),false);assert.equal(after.claim(other,ticket),true);
  assert.equal(after.read(reader).turnId,'turn-after');assert.equal(after.read(other).turnId,'turn-other');
  const again=restart(path);assert.equal(again.report(b,first('turn-next-b')).linked,true);assert.equal(again.report(meta(),first('turn-next-a')).linked,true);
  assert.equal(again.read(reader).turnId,'turn-next-a');assert.equal(again.read(other).turnId,'turn-next-b');
});

test('expired bindings, corrupted state, and changed install key require fresh authorized pairing',t=>{
  const path=fixture(t);let now=1000;const clock=()=>now;bind(restart(path,install,clock));
  now+=24*60*60*1000;assert.equal(restart(path,install,clock).report(meta(),first()).linked,false);
  const wrong=restart(path,'e'.repeat(64),()=>1000);assert.equal(wrong.recoveryStatus(),'read-error');assert.equal(wrong.report(meta(),first()).linked,false);assert.equal(wrong.read(reader),null);
  const bytes=readFileSync(path);bytes[bytes.length-1]^=1;writeFileSync(path,bytes);
  const corrupt=restart(path);assert.equal(corrupt.recoveryStatus(),'read-error');assert.equal(corrupt.read(reader),null);bind(corrupt);assert.equal(corrupt.recoveryStatus(),'ready');
});

test('disk failure does not acknowledge a binding that was not saved',t=>{
  const path=fixture(t);mkdirSync(path); // destination is a directory, not a state file
  const router=restart(path);assert.equal(router.report(meta(),first()).linked,false);
  assert.equal(router.claim(reader,router.issue(meta())),false);assert.equal(router.recoveryStatus(),'write-error');assert.equal(router.read(reader),null);
});

test('managed Windows uses existing per-user LocalAppData, manual relay can opt in',()=>{
  const env={LOCALAPPDATA:'C:\\Users\\Fixture\\AppData\\Local'};
  assert.equal(nativeRecoveryPath({platform:'win32',env}),'C:\\Users\\Fixture\\AppData\\Local\\CodexTaskProgressLive\\native-bindings.v1');
  assert.equal(nativeRecoveryPath({platform:'linux',env}),undefined);
  assert.equal(nativeRecoveryPath({platform:'linux',env:{CTP_NATIVE_STATE_PATH:'/tmp/ctp-fixture'}}),'/tmp/ctp-fixture');
});

test('missed initial MCP connect request is offered again; live ticket suppresses duplicate offers',()=>{
  let now=1000;const clock=()=>now,store=createProgressStore({clock});
  const router=createNativeSessionRouter({store,clock,ticketTtlMs:100});
  const identity=meta(),update=first();
  const response=seq=>handleReport(store,router,{...update,sequence:seq},identity).content[0].text;
  assert.match(response(0),/connect_task_progress/);
  assert.match(response(1),/connect_task_progress/);
  const expired=router.issue(identity);
  assert.equal(response(2),'OK');
  now+=101;assert.match(response(3),/connect_task_progress/);
  assert.equal(router.claim(reader,expired),false);
  assert.equal(router.claim(reader,router.issue(identity)),true);
  assert.equal(response(4),'OK');
});

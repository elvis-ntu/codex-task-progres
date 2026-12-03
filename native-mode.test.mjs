import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createNativeSessionRouter} from './native-session.mjs';
import {createNativeRecovery} from './native-recovery.mjs';
import {createProgressStore} from './live-state.mjs';
import {handleNativeRequest} from './native-http.mjs';
import {handleReport} from './native-mcp.mjs';
import * as pairing from './web-extension/pairing.mjs';
import {nativeSnapshot} from './web-extension/native-client.mjs';
import {inspectRelayHealth} from './web-extension/native-diagnostics.mjs';

const installKey='d'.repeat(64), origin='http://127.0.0.1:8789';
const threadA='12345678-1234-1234-1234-123456789abc',threadB='12345678-1234-1234-1234-123456789abd';
const meta=(session='a',subject='fixture')=>({'openai/subject':subject,'openai/session':session});
const config=(previous,mode)=>pairing.makeGlobalSettings(previous,{enabled:true,mode,origin,nativeSession:true,...(!previous?{installKey}:{})});
const plan=(turnId,sequence=0,done=1)=>({turnId,sequence,status:done===3?'ended':'running',patch:sequence!==0,tasks:[{title:'Verified subitems',status:done===3?'completed':'in_progress',count:{done,total:3}}]});
const extensionOrigin='chrome-extension://'+'a'.repeat(32);
const browserFetch=(url,options)=>fetch(url,{...options,headers:{...options.headers,Origin:extensionOrigin}});
async function serve(t,persistence){
  const store=createProgressStore(),router=createNativeSessionRouter({store,persistence});
  const server=createServer(async(req,res)=>{if(!await handleNativeRequest(req,res,router,installKey))res.writeHead(404).end();});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  return {store,router,url,report:(identity,update)=>handleReport(store,router,update,identity),
    read:pair=>nativeSnapshot({...pair,origin:url},{type:'snapshot'},false,browserFetch),
    claim:(pair,ticket)=>nativeSnapshot({...pair,origin:url},{type:'native-claim',ticket},false,browserFetch)};
}

test('saving Detailed keeps the native reader, local authorization, and no prompt attachment',async()=>{
  const balanced=config(null,'balanced'),b=await pairing.resolvePair(balanced,null,threadA);
  const detailed=config(balanced,'detailed'),d=await pairing.resolvePair(detailed,null,threadA);
  assert.equal(detailed.nativeSession,true,'Detailed discarded the native opt-in');
  assert.equal(d.native,true);assert.equal(d.channel,b.channel);assert.equal(d.installKey,installKey);
  assert.equal(d.mode,'detailed');assert.equal(d.prepareDraft,false);
  const again=await pairing.resolvePair(JSON.parse(JSON.stringify(detailed)),null,threadA);
  assert.deepEqual(again,d);
  assert.equal((await pairing.resolvePair(config(detailed,'balanced'),null,threadA)).channel,b.channel);
});

test('Eco is timer-only but preserves authorization for returning to Detailed',async()=>{
  const balanced=config(null,'balanced'),b=await pairing.resolvePair(balanced,null,threadA);
  const eco=config(balanced,'eco');assert.equal((await pairing.resolvePair(eco,null,threadA)).channel,undefined);
  assert.equal(eco.installKey,installKey);
  const d=await pairing.resolvePair(config(eco,'detailed'),null,threadA);
  assert.equal(d.channel,b.channel);assert.equal(d.mode,'detailed');
});

test('reconnecting an old saved Detailed setting preserves the selected mode and reader seed',async()=>{
  const balanced=config(null,'balanced');
  // Old versions dropped nativeSession/installKey on save in Detailed.
  const legacy=pairing.makeGlobalSettings(balanced,{enabled:true,mode:'detailed',origin,nativeSession:false});
  assert.equal(legacy.installKey,undefined);
  const repaired=pairing.makeNativeConnectionSettings(legacy,'detailed',origin,installKey);
  assert.equal(repaired.mode,'detailed');assert.equal(repaired.seed,balanced.seed);
  assert.equal(repaired.prepareDraft,false);assert.equal(repaired.attachDraft,false);
  const d=await pairing.resolvePair(repaired,null,threadA),b=await pairing.resolvePair(balanced,null,threadA);
  assert.equal(d.channel,b.channel);assert.equal(d.native,true);
  assert.equal(pairing.makeNativeConnectionSettings(legacy,'eco',origin,installKey).mode,'balanced');
});

test('real HTTP reader after mode switch shows 1/3, 2/3, 3/3 and reporter receives Detailed cadence',async t=>{
  const s=await serve(t),identity=meta(),balanced=config(null,'balanced');
  const b=await pairing.resolvePair(balanced,null,threadA),d=await pairing.resolvePair(config(balanced,'detailed'),null,threadA);
  assert.match(s.report(identity,plan('turn-native-01')).content[0].text,/connect_task_progress/);
  assert.equal((await s.claim(b,s.router.issue(identity))).ok,true);
  assert.equal((await s.read(b)).snapshot.percent,33);
  const read=await s.read(d);assert.equal(read.snapshot?.percent,33,'switch to Detailed lost verified task rows');
  const next=s.report(identity,plan('turn-native-01',1,2));assert.match(next.content[0].text,/Detailed.*verified/i);
  assert.deepEqual((await s.read(d)).snapshot.tasks[0].count,{done:2,total:3});
  assert.equal((await s.read(d)).snapshot.percent,66);
  s.report(identity,plan('turn-native-01',2,3));
  assert.equal((await s.read(d)).snapshot.percent,100);
  await s.read(b);
  assert.equal(s.report(identity,plan('turn-native-02')).content[0].text,'OK');
  assert.equal((await s.read(b)).snapshot.percent,33);
});

test('fresh Detailed claim immediately carries cadence; isolated Balanced chat is unchanged',async t=>{
  const s=await serve(t),base=config(null,'balanced'),a=meta('a'),b=meta('b');
  const detail=await pairing.resolvePair(config(base,'detailed'),null,threadA),balanced=await pairing.resolvePair(base,null,threadB);
  s.report(a,plan('turn-fresh-a'));s.report(b,plan('turn-fresh-b'));
  assert.equal((await s.claim(detail,s.router.issue(a))).ok,true);
  assert.equal((await s.claim(balanced,s.router.issue(b))).ok,true);
  assert.match(s.report(a,plan('turn-fresh-a',1,2)).content[0].text,/Detailed.*verified/i);
  assert.equal(s.report(b,plan('turn-fresh-b',1,2)).content[0].text,'OK');
  assert.equal((await s.read(detail)).snapshot.turnId,'turn-fresh-a');
  assert.equal((await s.read(balanced)).snapshot.turnId,'turn-fresh-b');
});

test('authenticated mode synchronization never creates or changes an unverified reader',async t=>{
  const s=await serve(t),base=config(null,'balanced'),pair=await pairing.resolvePair(base,null,threadA);
  s.report(meta(),plan('turn-guarded'));assert.equal((await s.claim(pair,s.router.issue(meta()))).ok,true);
  const post=(mode,key=installKey,reader=pair.channel,origin=extensionOrigin)=>fetch(s.url+'/native-progress-state',{
    method:'POST',headers:{Authorization:'Bearer '+reader,'X-Task-Progress-Install-Key':key,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({mode})});
  assert.equal((await post('detailed','e'.repeat(64))).status,401);
  assert.equal((await post('detailed',installKey,pair.channel,'https://example.com')).status,403);
  assert.equal((await post('not-a-mode')).status,400);
  const unrelated=await post('detailed',installKey,'f'.repeat(64));assert.equal(unrelated.status,200);assert.equal(await unrelated.json(),null);
  assert.equal(s.report(meta(),plan('turn-guarded',1,2)).content[0].text,'OK');
  const authorized=await post('detailed');assert.equal(authorized.status,200);
  assert.equal((await authorized.json()).percent,66);
  assert.match(s.report(meta(),{...plan('turn-guarded',2,2)}).content[0].text,/Detailed.*verified/i);
});

test('recovery file remains compatible and browser resynchronizes Detailed after relay restart',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ctp-mode-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'bindings'),base=config(null,'balanced'),d=await pairing.resolvePair(config(base,'detailed'),null,threadA),identity=meta();
  const before=await serve(t,createNativeRecovery(path,installKey));before.report(identity,plan('turn-before-mode'));
  assert.equal((await before.claim(d,before.router.issue(identity))).ok,true);
  const after=await serve(t,createNativeRecovery(path,installKey));assert.equal(after.router.recoveryStatus(),'ready');
  // A restored binding has no task rows or remembered cadence. The current
  // browser sends its authorized preference before the next reported task.
  assert.equal((await after.read(d)).snapshot,null);
  assert.match(after.report(identity,plan('turn-after-mode')).content[0].text,/Detailed.*verified/i);
  assert.equal((await after.read(d)).snapshot.percent,33);
  assert.equal(after.router.issue(identity),null);
});

test('old relay fallback is Balanced-only; Detailed gets an explicit unsupported error',async()=>{
  const base=config(null,'balanced'),b=await pairing.resolvePair(base,null,threadA),d=await pairing.resolvePair(config(base,'detailed'),null,threadA);
  const calls=[];
  const legacy=async(_url,options)=>{calls.push(options.method);return options.method==='POST'?{ok:false,status:405}:{ok:true,status:200,json:async()=>null};};
  assert.equal((await nativeSnapshot(b,{type:'snapshot'},false,legacy)).error,undefined);assert.deepEqual(calls,['POST','GET']);
  calls.length=0;const result=await nativeSnapshot(d,{type:'snapshot'},false,legacy);
  assert.equal(result.error,true);assert.equal(result.relayHttp,405);assert.equal(result.relayError,'detailed-relay-upgrade-required');assert.deepEqual(calls,['POST']);
});

test('Detailed version diagnosis requires the new protocol, Balanced remains compatible',()=>{
  const health=version=>({ok:true,service:'task-progress-live',version,nativeSession:true,nativeRecovery:'ready'});
  assert.equal(inspectRelayHealth(health('0.4.9-experimental'),true,'balanced').recoveryWarning,null);
  assert.equal(inspectRelayHealth(health('0.4.9-experimental'),true,'detailed').recoveryWarning,'relay-too-old');
  assert.equal(inspectRelayHealth(health('0.4.10-experimental'),true,'detailed').recoveryWarning,null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {nativeSnapshot} from './web-extension/native-client.mjs';
const install=randomBytes(32).toString('hex'),readerA=randomBytes(32).toString('hex'),readerB=randomBytes(32).toString('hex');
const meta=id=>({'openai/subject':'sandbox-subject','openai/session':id,'openai/organization':'sandbox-org'});
const report=(turnId,sequence=0,done=1)=>({turnId,sequence,status:done===3?'ended':'running',patch:sequence!==0,tasks:[{title:'Test work',status:done===3?'completed':'in_progress',count:{done,total:3}}]});
const request=(url,opts)=>fetch(url,{...opts,headers:{...opts.headers,Origin:'chrome-extension://'+'a'.repeat(32)}});
async function launch(path){
  const child=fork(new URL('./sandbox-relay-child.mjs',import.meta.url),[],{env:{...process.env,TEST_INSTALL_KEY:install,TEST_STATE_PATH:path},stdio:['ignore','ignore','inherit','ipc']});
  const [ready]=await once(child,'message');let n=0;
  async function rpc(op,meta,report){const id=++n;return await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.off('message',on);reject(new Error('IPC timeout'));},3000);function on(m){if(m.id===id){clearTimeout(timer);child.off('message',on);if(m.error)reject(new Error(m.error));else resolve(m.result);}}child.on('message',on);child.send({id,op,meta,report});});}
  const pair=channel=>({origin:`http://127.0.0.1:${ready.port}`,installKey:install,channel,mode:'balanced'});
  return {pid:ready.pid,recovery:ready.recovery,report:(m,r)=>rpc('report',m,r),connect:m=>rpc('connect',m),read:async c=>(await nativeSnapshot(pair(c),{type:'snapshot'},false,request)).snapshot,claim:(c,ticket)=>nativeSnapshot(pair(c),{type:'native-claim',ticket},false,request),stop:async()=>{if(child.exitCode!==null||child.signalCode!==null)return;const exited=once(child,'exit');child.kill('SIGKILL');await exited;}};
}
function temp(t){const p=mkdtempSync(join(tmpdir(),'ctp-process-'));t.after(()=>rmSync(p,{recursive:true,force:true}));return join(p,'bindings');}
async function bind(p,m,c,turn){const result=await p.report(m,report(turn));assert.match(result.content[0].text,/connect_task_progress/);const link=await p.connect(m);assert.equal((await p.claim(c,link._meta['ctp/claim'])).ok,true);}
test('50 cold process restarts, two independent conversations, counts and final percentages', {timeout:30000},async t=>{
 const path=temp(t);let p=await launch(path);const mA=meta('chat-a'),mB=meta('chat-b');
 try{await bind(p,mA,readerA,'turn-a-init');await bind(p,mB,readerB,'turn-b-init');let previous=p.pid;
 for(let i=0;i<50;i++){
  await p.stop();p=await launch(path);assert.notEqual(p.pid,previous);previous=p.pid;assert.equal(p.recovery,'ready');assert.equal(await p.read(readerA),null);assert.equal(await p.read(readerB),null);
  const a=`turn-a-${String(i).padStart(4,'0')}`,b=`turn-b-${String(i).padStart(4,'0')}`;
  // Calls are intentionally interleaved; each reader must never see the other turn.
  assert.equal((await p.report(mB,report(b))).content[0].text,'OK');assert.equal((await p.report(mA,report(a))).content[0].text,'OK');
  for(const [reader,turn] of [[readerA,a],[readerB,b]]){const view=await p.read(reader);assert.equal(view.turnId,turn);assert.equal(view.percent,33);assert.deepEqual(view.tasks[0].count,{done:1,total:3});}
  await p.report(mA,report(a,1,2));assert.equal((await p.read(readerA)).percent,66);assert.equal((await p.read(readerB)).percent,33);
  await p.report(mB,report(b,1,3));await p.report(mA,report(a,2,3));
  assert.equal((await p.read(readerA)).percent,100);assert.equal((await p.read(readerB)).percent,100);
 }
 console.log('VERIFIED: 50 independent process restarts; 100 new turns; no wrong-reader results');
 }finally{await p.stop();}
});
test('mid-turn process restart must accept next truthful delta or request an actionable full recovery report',async t=>{
 const path=temp(t),m=meta('chat-active');let p=await launch(path);
 try{await bind(p,m,readerA,'turn-active');await p.stop();p=await launch(path);const result=await p.report(m,report('turn-active',1,2));
 assert.equal(result.isError,true);assert.match(result.content[0].text,/RECOVERY_REQUIRED.*full report.*sequence 0/);
 assert.equal(await p.read(readerA),null);
 const recovered=await p.report(m,report('turn-active',0,2));assert.equal(recovered.content[0].text,'OK');
 assert.equal((await p.read(readerA)).percent,66);assert.deepEqual((await p.read(readerA)).tasks[0].count,{done:2,total:3});
 assert.equal((await p.report(m,report('turn-active',1,3))).isError,undefined);assert.equal((await p.read(readerA)).percent,100);
 // A stale delta for a different turn must not instruct a reset of live work.
 await p.report(m,report('turn-active-new'));const stale=await p.report(m,report('turn-stale',1,2));assert.equal(stale.isError,true);assert.doesNotMatch(stale.content[0].text,/RECOVERY_REQUIRED/);assert.equal((await p.read(readerA)).turnId,'turn-active-new');
 }finally{await p.stop();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSessionRouter} from './native-session.mjs';
import {createProgressStore} from './live-state.mjs';
import {handleReport} from './native-mcp.mjs';
const meta={'openai/subject':'synthetic','openai/session':'chat-retry'};
const reader='a'.repeat(64);
const plan={turnId:'turn-retry',sequence:0,status:'running',tasks:[{title:'Work',status:'in_progress',count:{done:1,total:3}}]};
test('a widget offer that ran out of retries must not suppress new offers for 15 minutes',()=>{
 let now=1000;const clock=()=>now;const store=createProgressStore({clock});const native=createNativeSessionRouter({store,clock});
 const report=seq=>handleReport(store,native,{...plan,sequence:seq},meta).content[0].text;
 assert.match(report(0),/connect_task_progress/);const old=native.issue(meta);
 now+=10000;assert.equal(report(1),'OK');
 // The existing widget makes at most 40 offers every 1500ms (about 60s).
 now+=81000;assert.match(report(2),/connect_task_progress/,'timed-out widget is still suppressing link requests');
 const fresh=native.issue(meta);assert.notEqual(fresh,old);assert.equal(native.claim(reader,old),false);assert.equal(native.claim(reader,fresh),true);assert.equal(report(3),'OK');
});
test('unlinked terminal report asks for a connection when no widget offer exists',()=>{
 const store=createProgressStore(),native=createNativeSessionRouter({store});
 assert.match(handleReport(store,native,plan,meta).content[0].text,/connect_task_progress/);
 // The host missed the first connect tool request; a fast task finishes.
 const final={...plan,sequence:1,status:'ended',tasks:[{title:'Work',status:'completed',count:{done:3,total:3}}]};
 assert.match(handleReport(store,native,final,meta).content[0].text,/connect_task_progress/);
 assert.equal(native.claim(reader,native.issue(meta)),true);assert.equal(native.read(reader).percent,100);
});

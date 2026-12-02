import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeSessionRouter } from './native-session.mjs';

const meta = (session, subject = 'user-1') => ({'openai/session': session, 'openai/subject': subject, 'openai/organization': 'org-1'});
const first = (id = 'turn-0001') => ({turnId:id, sequence:0, status:'running', tasks:[{title:'Verify',status:'in_progress'}]});
const done = (id = 'turn-0001') => ({turnId:id,sequence:1,status:'ended',patch:true,tasks:[{title:'Verify',status:'completed'}]});
const a = 'a'.repeat(64), b = 'b'.repeat(64);
function fixture(options={}) {
  const records = new Map();
  const store = {report(channel, report){records.set(channel,report);return report;},read(channel){return records.get(channel)??null;}};
  return {records,router:createNativeSessionRouter({store,...options})};
}
test('no model channel or user prompt is needed; exact claim links the session',()=>{
  const {router,records}=fixture();
  const session=meta('conversation-a');
  assert.deepEqual(router.report(session,first()),{linked:false});
  assert.equal(router.read(a),null);
  const ticket=router.issue(session);
  assert.match(ticket,/^[0-9a-f]{64}$/);
  assert.equal(router.claim(a,ticket),true);
  assert.equal(router.read(a).status,'running');
  assert.deepEqual(router.report(session,done()),{linked:true});
  assert.equal(router.read(a).status,'ended');
  assert.equal(router.read(b),null);
  assert.equal([...records.keys()].includes(a),false);
});
test('same session id under another subject cannot access or overwrite the first session',()=>{
  const {router}=fixture();
  router.report(meta('same','one'),first('turn-0001'));
  router.report(meta('same','two'),first('turn-0002'));
  const t1=router.issue(meta('same','one')),t2=router.issue(meta('same','two'));
  assert.equal(router.claim(a,t1),true);
  assert.equal(router.claim(a,t2),false);
  assert.equal(router.claim(b,t1),false);
  assert.equal(router.claim(b,t2),true);
  assert.equal(router.read(a).turnId,'turn-0001');
  assert.equal(router.read(b).turnId,'turn-0002');
});
test('two parallel conversations are isolated and a ticket cannot be replayed into another channel',()=>{
  const {router}=fixture();
  const s1=meta('session-one'),s2=meta('session-two');
  router.report(s1,first('turn-0001'));router.report(s2,first('turn-0002'));
  const t1=router.issue(s1),t2=router.issue(s2);
  assert.equal(router.claim(b,t2),true);
  assert.equal(router.claim(a,t1),true);
  assert.equal(router.claim(a,t1),true); // exact retry after lost HTTP response
  assert.equal(router.claim(b,t1),false);
  assert.equal(router.issue(s1),null);
  assert.equal(router.read(b).turnId,'turn-0002');
});
test('missing host metadata, invalid capability and expired ticket fail closed',()=>{
  let now=1000;const {router}=fixture({clock:()=>now,ticketTtlMs:100});
  assert.throws(()=>router.report({},first()),/metadata/i);
  assert.throws(()=>router.issue(meta('missing')),/report/i);
  router.report(meta('session'),first());
  const ticket=router.issue(meta('session'));
  assert.equal(router.claim(a,'wrong'),false);
  assert.equal(router.claim('wrong',ticket),false);
  now+=101;assert.equal(router.claim(a,ticket),false);
  assert.equal(router.read(a),null);
  assert.equal(router.claim(a,router.issue(meta('session'))),true);
});
test('relay restart and capacity fail closed; native sessions never guess a browser channel',()=>{
  let now=0;const {router}=fixture({clock:()=>now,maxSessions:1,sessionTtlMs:100});
  const s=meta('one');router.report(s,first());const ticket=router.issue(s);
  assert.throws(()=>router.report(meta('two'),first()),/capacity/i);
  assert.equal(fixture().router.claim(a,ticket),false);
  assert.equal(router.claim(a,ticket),true);
  now=101;assert.equal(router.read(a),null);
  assert.deepEqual(router.report(meta('two'),first()),{linked:false});
});

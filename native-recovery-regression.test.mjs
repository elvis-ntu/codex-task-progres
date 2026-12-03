import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeSessionRouter} from './native-session.mjs';
const reader='a'.repeat(64);
const meta={'openai/subject':'synthetic-user','openai/session':'synthetic-session'};
const first=(id)=>({turnId:id,sequence:0,status:'running',tasks:[{title:'Verified work',status:'in_progress',count:{done:1,total:3}}]});
function store(){const rows=new Map();return {report:(k,v)=>rows.set(k,v),read:k=>rows.get(k)??null};}
test('same authorized session can report and display real counts after relay restart without a second claim',()=>{
  let saved=[];
  const persistence={identityKey:Buffer.alloc(32,7),load:()=>structuredClone(saved),save:rows=>{saved=structuredClone(rows);return true;}};
  const before=createNativeSessionRouter({store:store(),persistence});
  assert.equal(before.report(meta,first('turn-before')).linked,false);
  assert.equal(before.claim(reader,before.issue(meta)),true);
  assert.deepEqual(before.read(reader).tasks[0].count,{done:1,total:3});
  const after=createNativeSessionRouter({store:store(),persistence});
  assert.equal(after.read(reader),null); // Never invent or replay old task rows.
  assert.equal(after.report(meta,first('turn-after')).linked,true,'verified pairing lost after restart');
  assert.deepEqual(after.read(reader).tasks[0].count,{done:1,total:3});
  assert.equal(after.issue(meta),null);
});

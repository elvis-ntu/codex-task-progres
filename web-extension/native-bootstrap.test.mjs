import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeOrigin, verifyNativeBootstrap } from './native-bootstrap.mjs';
const installKey = 'd'.repeat(64);
const reply = {ok:true,installKey};
const response = (body,ok=true) => ({ok,json:async()=>body});

test('missing or malformed native host response cannot persist a key or contact relay', async()=>{
  for(const value of [{ok:false},{ok:true,installKey:'bad'},null]) {
    await assert.rejects(verifyNativeBootstrap(value,()=>assert.fail('unexpected fetch')), /native-host-not-configured/);
  }
});
test('the observed disabled relay and old health format fail before sending any key', async()=>{
  for(const health of [{ok:true,nativeSession:false},{ok:true,version:'0.3.0'}]) {
    let calls=0;
    await assert.rejects(verifyNativeBootstrap(reply,async(url,opts)=>{
      calls++;assert.equal(url,nativeOrigin+'/health');assert.equal(opts.headers,undefined);return response(health);
    }),/native-relay-not-enabled/);
    assert.equal(calls,1);
  }
});
test('enabled relay must actually accept the local install key',async()=>{
  let calls=0;
  await assert.rejects(verifyNativeBootstrap(reply,async()=>++calls===1?response({nativeSession:true}):response(null,false)),/native-relay-auth-failed/);
  assert.equal(calls,2);
});
test('the correct native key is accepted only after both private loopback checks',async()=>{
  const calls=[];
  assert.equal(await verifyNativeBootstrap(reply,async(url,opts)=>{
    calls.push(url);assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');
    if(url.endsWith('/health')) {assert.equal(opts.headers,undefined);return response({nativeSession:true});}
    assert.equal(url,nativeOrigin+'/native-progress-state');
    assert.equal(opts.headers['X-Task-Progress-Install-Key'],installKey);
    assert.match(opts.headers.Authorization,/^Bearer [0-9a-f]{64}$/);
    assert.notEqual(opts.headers.Authorization,'Bearer '+installKey);
    return response(null);
  }),installKey);
  assert.deepEqual(calls,[nativeOrigin+'/health',nativeOrigin+'/native-progress-state']);
});
test('unexpected nonempty probe and network errors never pass',async()=>{
  let calls=0;
  await assert.rejects(verifyNativeBootstrap(reply,async()=>++calls===1?response({nativeSession:true}):response({turnId:'unexpected'})),/native-relay-auth-failed/);
  await assert.rejects(verifyNativeBootstrap(reply,async()=>{throw new Error('offline');}),/offline/);
});

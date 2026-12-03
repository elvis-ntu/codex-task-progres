import test from 'node:test';
import assert from 'node:assert/strict';
import * as diagnostics from './native-diagnostics.mjs';
const health=(version='0.4.9-experimental',nativeRecovery='ready',nativeSession=true)=>({ok:true,service:'task-progress-live',version,nativeRecovery,nativeSession});
const inspect=(body,native=true)=>diagnostics.inspectRelayHealth(body,native);
test('old running relay is diagnosed despite a successful HTTP response',()=>{
  const old=inspect(health('0.4.2-experimental',undefined));
  assert.equal(old.relayVersion,'0.4.2-experimental');
  assert.equal(old.recoveryWarning,'relay-too-old');
});
test('empty and ready are distinct from errors or missing configuration',()=>{
  for(const state of ['empty','ready']){
    const value=inspect(health('0.4.9-experimental',state));
    assert.equal(value.nativeRecovery,state);assert.equal(value.recoveryWarning,null);
  }
  for(const state of ['read-error','write-error','memory-only','disabled']){
    assert.equal(inspect(health('0.4.9-experimental',state)).recoveryWarning,'recovery-'+state);
  }
  assert.equal(inspect(health('0.4.9-experimental','unexpected')).recoveryWarning,'recovery-unknown');
});
test('numeric component comparison accepts newer versions and rejects older ones',()=>{
  for(const version of ['0.4.10-experimental','0.5.0','1.0.0'])assert.equal(inspect(health(version)).recoveryWarning,null);
  for(const version of ['0.3.99','0.4.8-experimental'])assert.equal(inspect(health(version)).recoveryWarning,'relay-too-old');
});
test('malformed or unrelated health data never becomes trusted version or diagnostic text',()=>{
  const secret='a'.repeat(64);
  const bad=inspect({ok:true,service:'other',version:secret,nativeRecovery:secret,installKey:secret});
  assert.equal(bad.relayVersion,null);assert.equal(bad.recoveryWarning,'invalid-relay-health');
  const invalid=inspect(health(secret,secret));assert.equal(invalid.relayVersion,null);assert.equal(invalid.nativeRecovery,null);
  assert.equal(invalid.recoveryWarning,'relay-version-unknown');
  assert.ok(!JSON.stringify([bad,invalid]).includes(secret));
});
test('legacy mode does not falsely warn about Native Session recovery',()=>{
  assert.equal(inspect(health('0.4.2-experimental','disabled',false),false).recoveryWarning,null);
  assert.equal(inspect(health('0.4.9-experimental','disabled',false)).recoveryWarning,'native-disabled');
});

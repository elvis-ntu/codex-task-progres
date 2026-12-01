import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMode, needsRelay, reportingInstruction } from './mode.mjs';
const key = 'a'.repeat(64);
test('Eco needs no relay and tells the model to stop extra progress calls', () => {
  assert.equal(needsRelay('eco'), false);
  assert.match(reportingInstruction('eco', key), /停止額外/);
  assert.ok(!reportingInstruction('eco', key).includes(key));
});
test('default Balanced skips simple requests and reports coarse deltas, Detailed reports verified counts', () => {
  assert.equal(normalizeMode(undefined), 'balanced');
  assert.equal(normalizeMode('unknown'), 'balanced');
  assert.equal(needsRelay('balanced'), true);
  assert.equal(needsRelay('detailed'), true);
  const balanced = reportingInstruction('balanced', key);
  const detailed = reportingInstruction('detailed', key);
  assert.match(balanced, /不逐個子項回報/);
  assert.match(detailed, /子項計數改變/);
  for (const instruction of [balanced, detailed]) {
    assert.match(instruction, /簡單問答不呼叫/);
    assert.match(instruction, /patch=true/);
    assert.match(instruction, /tasks 可為空/);
    assert.ok(instruction.includes(key));
  }
  assert.equal(reportingInstruction('balanced', 'bad'), '');
});

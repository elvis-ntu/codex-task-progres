import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const built=new URL('../dist/web-extension/',import.meta.url);
test('built service worker entry is content-addressed over its complete bundled module graph',async()=>{
  const manifest=JSON.parse(await readFile(new URL('manifest.json',built),'utf8'));
  const worker=manifest.background.service_worker;
  assert.match(worker,/^background-[0-9a-f]{16}\.mjs$/);
  const body=await readFile(new URL(worker,built));
  assert.equal(worker,'background-'+createHash('sha256').update(body).digest('hex').slice(0,16)+'.mjs');
  const source=body.toString('utf8');
  assert.match(source,/onMessage\.addListener/);
  assert.match(source,/detailed-relay-upgrade-required/);
  assert.doesNotMatch(source,/^\s*import\s+(?:[^;]*?\sfrom\s+)?["']/m);
});

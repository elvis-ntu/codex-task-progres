import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('popup.html',import.meta.url),'utf8');
const source=readFileSync(new URL('popup.mjs',import.meta.url),'utf8');
// Execute the real popup initialization before its first asynchronous settings lookup.
const start=source.indexOf('const byId=');
const end=source.indexOf('const [tab]=await',start);
for (const version of ['0.4.13','0.4.14','9.8.7']) {
  test('popup uses installed manifest '+version,()=>{
    const match=html.match(/<small\b([^>]*)>([^<]*)<\/small>/);
    assert.ok(match);
    const label={textContent:match[2]};
    const id=match[1].match(/\bid="([^"]+)"/)?.[1];
    assert.ok(start>=0&&end>start);
    vm.runInNewContext(source.slice(start,end),{document:{getElementById:key=>key===id?label:null},chrome:{runtime:{getManifest:()=>({version})}}});
    assert.equal(label.textContent,'Native Session · v'+version);
  });
}

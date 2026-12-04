import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PRODUCT_VERSION } from './product-version.mjs';
import { assertProductVersions } from './scripts/check-product-version.mjs';

test('runtime product version and all source package versions match', () => {
  assert.equal(assertProductVersions(), PRODUCT_VERSION);
});

test('browser distribution carries the product version', () => {
  const built = JSON.parse(readFileSync(new URL('./dist/web-extension/manifest.json', import.meta.url), 'utf8'));
  assert.equal(built.version, PRODUCT_VERSION);
});

test('packaging rejects a stale or missing component version independently', t => {
  const path = mkdtempSync(join(tmpdir(), 'ctp-version-'));
  t.after(() => rmSync(path, {recursive:true,force:true}));
  const root = pathToFileURL(path + '/');
  mkdirSync(join(path,'web-extension'));
  mkdirSync(join(path,'plugins/task-progress'), {recursive:true});
  const write = (p, data) => writeFileSync(join(path,p), JSON.stringify(data));
  write('package.json',{version:'9.8.7'});
  const entries = {
    'package-lock.json': {version:'9.8.7',packages:{'':{version:'9.8.7'}}},
    'web-extension/manifest.json': {version:'9.8.7'},
    'plugins/task-progress/plugin.json': {version:'9.8.7'},
  };
  for (const [p,data] of Object.entries(entries)) write(p,data);
  assert.equal(assertProductVersions(root),'9.8.7');
  for (const [p,data] of Object.entries(entries)) {
    write(p,{...data,version:'9.8.6'});
    assert.throws(()=>assertProductVersions(root),/expected 9\.8\.7, got 9\.8\.6/);
    write(p,data);
  }
  write('package-lock.json',{version:'9.8.7',packages:{'':{}}});
  assert.throws(()=>assertProductVersions(root),/root package: expected 9\.8\.7, got missing/);
});

// Display names must agree without changing installed marketplace or plugin identities.
test('public-facing package labels match the product name', () => {
  const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
  const name = 'myGPT Task Progress Bar';
  const marketplace = read('./.agents/plugins/marketplace.json');
  const plugin = read('./plugins/task-progress/plugin.json');
  assert.equal(marketplace.interface.displayName, name);
  assert.equal(marketplace.name, 'codex-task-progress');
  assert.equal(plugin.extensions['com.openai'].interface.displayName, name);
  assert.equal(plugin.name, 'task-progress');
  assert.equal(read('./web-extension/manifest.json').name, name);
  assert.equal(read('./dist/web-extension/manifest.json').name, name);
});

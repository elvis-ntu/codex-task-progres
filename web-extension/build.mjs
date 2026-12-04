import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { assertProductVersions } from '../scripts/check-product-version.mjs';
assertProductVersions();
const output = new URL('../dist/web-extension/', import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ['manifest.json', 'thread.mjs', 'mode.mjs', 'pairing.mjs', 'session-flow.mjs', 'turn-lifecycle.mjs', 'background.mjs', 'native-client.mjs', 'native-bootstrap.mjs', 'native-diagnostics.mjs', 'native-bridge.mjs', 'content.js', 'dock.mjs', 'dock.css', 'popup.html', 'popup.mjs', 'quick-settings.mjs']) {
  await copyFile(new URL(file, import.meta.url), new URL(file, output));
}
// Package every declared browser icon at its native resolution.
await mkdir(new URL('icons/', output), { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const file = `icons/icon-${size}.png`;
  await copyFile(new URL(file, import.meta.url), new URL(file, output));
}
for (const file of ['composer-progress.mjs', 'composer-progress.css', 'progress-theme.mjs', 'progress-math.mjs']) {
  await copyFile(new URL('../' + file, import.meta.url), new URL(file, output));
}
// Chromium may retain an older MV3 worker module graph across an unpacked
// extension upgrade, even when the popup and manifest already show the new
// version. Give the complete worker graph a content-addressed entry point.
// Keep the installation directory/extension ID and chrome.storage unchanged.
const bundled = await build({
  entryPoints: [fileURLToPath(new URL('background.mjs', import.meta.url))],
  bundle: true, platform: 'browser', format: 'esm', target: 'chrome120',
  write: false, sourcemap: false, legalComments: 'none',
});
const bytes = bundled.outputFiles[0].contents;
const hash = createHash('sha256').update(bytes).digest('hex').slice(0,16);
const worker = 'background-' + hash + '.mjs';
await writeFile(new URL(worker,output),bytes);
const manifest = JSON.parse(await readFile(new URL('manifest.json',import.meta.url),'utf8'));
manifest.background.service_worker = worker;
await writeFile(new URL('manifest.json',output),JSON.stringify(manifest,null,2)+'\n');
console.log('Built unpacked browser extension: dist/web-extension (' + manifest.version + '; worker ' + worker + ')');

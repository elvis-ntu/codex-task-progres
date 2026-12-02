import { mkdir, copyFile } from 'node:fs/promises';
const output = new URL('../dist/web-extension/', import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ['manifest.json', 'thread.mjs', 'mode.mjs', 'pairing.mjs', 'session-flow.mjs', 'turn-lifecycle.mjs', 'background.mjs', 'native-client.mjs', 'native-bootstrap.mjs', 'native-diagnostics.mjs', 'native-bridge.mjs', 'content.js', 'dock.mjs', 'dock.css', 'popup.html', 'popup.mjs']) {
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
console.log('Built unpacked browser extension: dist/web-extension');

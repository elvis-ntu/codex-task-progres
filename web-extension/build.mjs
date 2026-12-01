import { mkdir, copyFile } from 'node:fs/promises';
const output = new URL('../dist/web-extension/', import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ['manifest.json', 'thread.mjs', 'mode.mjs', 'background.mjs', 'content.js', 'popup.html', 'popup.mjs', 'sidepanel-model.mjs', 'sidepanel.css']) {
  await copyFile(new URL(file, import.meta.url), new URL(file, output));
}
for (const file of ['composer-progress.mjs', 'composer-progress.css', 'progress-theme.mjs', 'progress-math.mjs']) {
  await copyFile(new URL('../' + file, import.meta.url), new URL(file, output));
}
console.log('Built unpacked browser extension: dist/web-extension');

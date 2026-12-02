import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.COMPOSER_TEST_PLAYWRIGHT ?? 'playwright');
const repo = fileURLToPath(new URL('.', import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-composer-browser-'));
const sessions = path.join(temp, 'sessions');
fs.mkdirSync(sessions);
const thread = '33333333-3333-3333-3333-333333333333';
const first = '11111111-1111-1111-1111-111111111111';
const next = '22222222-2222-2222-2222-222222222222';
const file = path.join(sessions, 'rollout-browser-' + thread + '.jsonl');
const server = spawn(process.execPath, [path.join(repo, 'composer-preview.mjs'), thread], {
  env: { ...process.env, CODEX_HOME: temp, PORT: '0' }, windowsHide: true,
});
const closed = once(server, 'close');
const output = createInterface({ input: server.stdout });
let browser;
try {
  const url = await Promise.race([
    once(output, 'line').then(([line]) => line.trim()),
    closed.then(() => { throw new Error('Preview server exited before startup.'); }),
  ]);
  console.log('Local preview started.');
  browser = await chromium.launch({
    executablePath: process.env.COMPOSER_TEST_CHROME, headless: true, chromiumSandbox: true, timeout: 10000,
  });
  console.log('Chromium started.');
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
  page.setDefaultTimeout(6000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(url);
  const panel = page.getByRole('region', { name: '任務進度' });
  const composer = page.getByRole('textbox', { name: '預覽輸入框' });
  const bar = page.getByRole('progressbar');
  const clock = panel.locator('.ctp-summary > .ctp-time');
  assert.equal(await panel.count(), 0);
  const time = Date.now();
  function append(payload, timestamp) {
    const record = { type: 'event_msg', timestamp: new Date(timestamp).toISOString(), payload };
    fs.appendFileSync(file, JSON.stringify(record) + '\n');
  }
  append({ type: 'task_started', turn_id: first }, time - 6000);
  await panel.getByText('處理中', { exact: true }).waitFor();
  assert.equal(await bar.isVisible(), true);
  assert.equal(await bar.getAttribute('value'), null);
  assert.match(await clock.textContent(), /\d+s/);

  append({ type: 'plan_update', plan: [
    { step: '檢查 [2/2]', status: 'completed' }, { step: '驗證 [1/3]', status: 'in_progress' },
  ] }, time - 5000);
  await panel.getByText('67%', { exact: true }).waitFor();
  assert.equal(await panel.locator('.ctp-task').count(), 2);
  await panel.getByText('1/3', { exact: true }).waitFor();
  assert.equal(await panel.locator('[data-status="in_progress"] [aria-label="進行中"]').count(), 1);
  await page.evaluate(() => {
    const history = document.querySelector('.history');
    for (let i = 0; i < 100; i++) {
      const p = document.createElement('p');
      p.textContent = '版面驗證用對話內容 ' + (i + 1);
      history.append(p);
    }
  });
  for (const size of [{ width: 1000, height: 720 }, { width: 390, height: 690 }]) {
    await page.setViewportSize(size);
    const before = await panel.boundingBox();
    await page.locator('.history').evaluate(history => { history.scrollTop = history.scrollHeight; });
    assert.ok(await page.locator('.history').evaluate(history => history.scrollTop) > 0);
    const after = await panel.boundingBox();
    const input = await composer.boundingBox();
    assert.equal(after.y, before.y);
    assert.ok(after.y + after.height <= input.y);
    assert.ok(input.y - (after.y + after.height) <= 10);
    await page.locator('.history').evaluate(history => { history.scrollTop = 0; });
  }
  if (process.env.COMPOSER_TEST_SCREENSHOT) {
    await page.screenshot({ path: process.env.COMPOSER_TEST_SCREENSHOT });
  }

  append({ type: 'plan_update', plan: [
    { step: '檢查 [2/2]', status: 'completed' }, { step: '驗證', status: 'in_progress' },
  ] }, time - 4000);
  await panel.getByText('任務 50%', { exact: true }).waitFor();
  assert.equal(await bar.isVisible(), true);
  assert.equal(await bar.getAttribute('value'), '50');
  assert.equal(await panel.locator('[data-status="in_progress"] .ctp-task-track').getAttribute('data-indeterminate'), 'true');
  append({ type: 'task_complete', turn_id: first }, time - 3000);
  await panel.getByText(/本輪已結束/).waitFor();
  assert.equal(await clock.textContent(), '3s');
  await page.waitForTimeout(1100);
  assert.equal(await clock.textContent(), '3s');
  assert.equal(await panel.locator('.ctp-task').count(), 2);
  append({ type: 'task_started', turn_id: next }, Date.now());
  await panel.getByText('處理中', { exact: true }).waitFor();
  assert.equal(await panel.locator('.ctp-task').count(), 0);
  assert.equal(await bar.isVisible(), true);
  assert.equal(await bar.getAttribute('value'), null);
  append({ type: 'plan_update', plan: [{ step: '新任務 [1/1]', status: 'completed' }] }, Date.now());
  await panel.locator('.ctp-percent').filter({ hasText: /^100%$/ }).waitFor();
  assert.equal(await panel.count(), 1);
  assert.deepEqual(pageErrors, []);
  console.log('Chromium passed scroll anchoring at two sizes, lifecycle, verified counts and 100% behavior.');
} finally {
  await browser?.close();
  server.kill();
  await closed;
  const resolved = fs.realpathSync(temp);
  assert.equal(path.dirname(resolved), fs.realpathSync(os.tmpdir()));
  fs.rmSync(resolved, { recursive: true, force: true });
}

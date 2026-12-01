import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createLiveServer } from './live-server.mjs';
import { createProgressStore } from './live-state.mjs';
import { createViewToken } from './mobile-access.mjs';
import { mobileHtml } from './mobile-page.mjs';

const require = createRequire(import.meta.url);
const playwright = require(process.env.MOBILE_TEST_PLAYWRIGHT ?? 'playwright');
const engines = (process.env.MOBILE_TEST_BROWSERS ?? 'chromium,webkit').split(',');
const screenshots = process.env.MOBILE_TEST_SCREENSHOTS;

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}
async function closeServer(server) {
  await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
}

for (const engine of engines) test(engine + ': real mobile viewer and MCP Apps bridge', async t => {
  let now = 0, reads = 0;
  const store = createProgressStore({ clock: () => now });
  const server = createLiveServer({ store, publicOrigin: null });
  server.on('request', request => { if (request.url === '/progress-view') reads++; });
  const origin = await listen(server);
  const client = new Client({ name: 'mobile-browser-verification', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(origin + '/mcp')));
  const host = createServer((request, response) => response.end('<!doctype html><html><body></body></html>'));
  const hostOrigin = await listen(host);
  let browser;
  try {
    browser = await playwright[engine].launch({
      headless: true, timeout: 15000,
      ...(engine === 'chromium' && process.env.MOBILE_TEST_CHROME ? { executablePath: process.env.MOBILE_TEST_CHROME } : {}),
      ...(engine === 'webkit' && process.env.MOBILE_TEST_WEBKIT ? { executablePath: process.env.MOBILE_TEST_WEBKIT } : {}),
    });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
      isMobile: true, hasTouch: true, locale: 'zh-TW', colorScheme: 'dark', reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && /Content Security Policy|Refused to execute/i.test(message.text())) errors.push(message.text());
    });
    let channel, viewToken;
    const report = async values => {
      const result = await client.callTool({ name: 'report_task_progress', arguments: { channel, ...values } });
      assert.equal(result.isError, undefined, result.content?.[0]?.text);
    };
    const refresh = async () => {
      const received = page.waitForResponse(response => response.url() === origin + '/progress-view');
      await page.locator('#refresh').click();
      await received;
    };

    await t.test('pairing, real reports, touch layout, long titles, and text scaling', async () => {
      await page.goto(origin + '/mobile');
      await page.getByRole('button', { name: '建立手機配對', exact: true }).click();
      await page.getByText('等待第一筆進度', { exact: true }).waitFor();
      channel = (await page.locator('#instruction').inputValue()).match(/\b[0-9a-f]{64}\b/)[0];
      viewToken = createViewToken(channel);
      await report({ turnId: 'browser-turn-1', sequence: 0, status: 'running', tasks: [
        { title: '檢查專案與手機顯示規格', status: 'completed', count: { done: 2, total: 2 } },
        { title: '完成手機畫面與唯讀配對', status: 'completed', count: { done: 3, total: 3 } },
        { title: '驗證進度更新與斷線恢復', status: 'in_progress', count: { done: 1, total: 3 } },
        { title: '確認 iPhone 實機呈現', status: 'pending' },
      ] });
      now = 61000;
      await refresh();
      await page.locator('#percent').getByText('58%', { exact: true }).waitFor();
      assert.equal(await page.locator('#completed').textContent(), '2');
      assert.equal(await page.locator('#elapsed').textContent(), '1m 1s');
      await page.locator('#pairing').evaluate(node => { node.open = false; });
      for (const [width, height] of [[320, 700], [390, 844], [430, 932], [844, 390]]) {
        await page.setViewportSize({ width, height });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'No horizontal overflow at ' + width);
        for (const id of ['language', 'refresh', 'copy-link']) {
          const box = await page.locator('#' + id).boundingBox();
          assert.ok(box.height >= 44, id + ' has a touch-sized target');
        }
      }
      await page.setViewportSize({ width: 390, height: 844 });
      if (screenshots) {
        await mkdir(screenshots, { recursive: true });
        await page.screenshot({ path: path.join(screenshots, 'mobile-progress.' + engine + '.zh-TW.png'), fullPage: true });
        await page.locator('#language').click();
        await page.screenshot({ path: path.join(screenshots, 'mobile-progress.' + engine + '.en.png'), fullPage: true });
        await page.locator('#language').click();
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'No horizontal overflow at 200% text size');
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      await report({ turnId: 'browser-turn-1', sequence: 1, status: 'running', patch: false, tasks: [
        { title: '這是一個很長的研究任務標題，需要在手機完整換行以便閱讀與理解。'.repeat(5), status: 'in_progress', count: { done: 1, total: 3 } },
      ] });
      await refresh();
      await page.locator('.task-title').getByText(/這是一個很長/).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    });

    await t.test('unknown totals, interruption, completion retention, and next-turn reset', async () => {
      await report({ turnId: 'browser-turn-1', sequence: 2, status: 'running', tasks: [{ title: '分析未定工作量', status: 'in_progress' }] });
      await refresh();
      await page.locator('#overall').waitFor({ state: 'hidden' });
      assert.equal(await page.locator('.task-meter').count(), 0);
      await report({ turnId: 'browser-turn-1', sequence: 3, status: 'interrupted', patch: true, tasks: [] });
      await refresh();
      await page.locator('#turn-status').getByText('已中斷', { exact: true }).waitFor();
      const stopped = await page.locator('#elapsed').textContent();
      now += 90000;
      await refresh();
      assert.equal(await page.locator('#elapsed').textContent(), stopped);
      await report({ turnId: 'browser-turn-2', sequence: 0, status: 'running', tasks: [{ title: '新一輪任務', status: 'in_progress', count: { done: 1, total: 1 } }] });
      await refresh();
      await page.locator('#percent').getByText('99%', { exact: true }).waitFor();
      assert.equal(await page.getByText('分析未定工作量', { exact: true }).count(), 0);
      await report({ turnId: 'browser-turn-2', sequence: 1, status: 'ended', patch: true, tasks: [{ title: '新一輪任務', status: 'completed', count: { done: 1, total: 1 } }] });
      await refresh();
      await page.locator('#percent').getByText('100%', { exact: true }).waitFor();
      const finished = await page.locator('#elapsed').textContent();
      now += 90000; await refresh();
      assert.equal(await page.locator('#elapsed').textContent(), finished);
    });

    await t.test('disconnect recovery, background pause, foreground refresh, and expired data', async () => {
      await context.setOffline(true);
      await page.locator('#refresh').click();
      await page.locator('#connection-label').getByText('連線中斷 · 保留上次資料', { exact: true }).waitFor();
      assert.equal(await page.locator('#percent').textContent(), '100%');
      await context.setOffline(false);
      await refresh();
      await page.locator('#connection-label').getByText('已連線 · 自動同步', { exact: true }).waitFor();
      // Simulate the standards-based lifecycle event, without pretending to lock a physical iPhone.
      await page.evaluate(() => {
        window.savedHiddenDescriptor = Object.getOwnPropertyDescriptor(document, 'hidden');
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      try {
        const before = reads;
        await page.waitForTimeout(3200);
        assert.equal(reads, before, 'Hidden pages make no progress polling requests');
        await report({ turnId: 'browser-turn-3', sequence: 0, status: 'running', tasks: [{ title: '回到前景後的新進度', status: 'in_progress' }] });
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: false });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.getByText('回到前景後的新進度', { exact: true }).waitFor();
      } finally {
        await page.evaluate(() => {
          // Restore native visibility before navigation; an artificial `false`
          // during unload would start a fetch from a discarded WebKit document.
          if (window.savedHiddenDescriptor) Object.defineProperty(document, 'hidden', window.savedHiddenDescriptor);
          else delete document.hidden;
          delete window.savedHiddenDescriptor;
        });
      }
      now += 24 * 60 * 60 * 1000 + 1;
      await refresh();
      await page.locator('#connection-label').getByText('資料已清空或過期 · 保留上次資料', { exact: true }).waitFor();
      assert.equal(await page.getByText('回到前景後的新進度', { exact: true }).count(), 1);
    });

    await t.test('read-only links, safe text, manual copy, and insecure-context rejection', async () => {
      await report({ turnId: 'browser-turn-4', sequence: 0, status: 'running', tasks: [{ title: '<img src=x onerror="window.injected=true">', status: 'in_progress' }] });
      await page.goto(origin + '/mobile/#view=' + viewToken);
      await page.getByText('<img src=x onerror="window.injected=true">', { exact: true }).waitFor();
      assert.equal(await page.locator('img').count(), 0);
      assert.equal(await page.evaluate(() => window.injected), undefined);
      assert.equal(await page.locator('#pairing').isVisible(), false);
      assert.equal(await page.locator('#instruction').inputValue(), '');
      assert.equal(await page.locator('#copy-link').isVisible(), true);
      await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined }); });
      await page.locator('#copy-link').click();
      await page.locator('#copy-fallback').waitFor({ state: 'visible' });
      const copied = await page.locator('#copy-fallback').inputValue();
      assert.equal(copied, origin + '/mobile#view=' + viewToken);
      assert.equal(copied.includes(channel), false);
      const insecure = await context.newPage();
      let insecureReads = 0;
      await insecure.route('http://mobile.test/**', route => {
        if (new URL(route.request().url()).pathname === '/progress-view') insecureReads++;
        return route.fulfill({ contentType: 'text/html', body: mobileHtml() });
      });
      await insecure.goto('http://mobile.test/mobile#view=' + viewToken);
      await insecure.getByText('請使用 HTTPS 網址，才能在手機讀取進度或建立安全配對。', { exact: true }).waitFor();
      assert.equal(insecureReads, 0);
      await insecure.close();
    });

    await t.test('embedded standard bridge, ping, capability fallback, and same-ID teardown', async () => {
      const hostPage = await context.newPage();
      await hostPage.goto(hostOrigin);
      const opened = await client.callTool({ name: 'open_task_progress', arguments: { channel } });
      await hostPage.exposeFunction('readProgressFromHost', args => client.callTool({ name: 'read_task_progress', arguments: args }));
      await hostPage.evaluate(({ html, result }) => {
        const frame = document.createElement('iframe');
        frame.id = 'app'; frame.width = '390'; frame.height = '900';
        frame.setAttribute('sandbox', 'allow-scripts');
        window.hostCalls = []; window.hostReplies = []; window.holdRead = false;
        window.addEventListener('message', async event => {
          if (event.source !== frame.contentWindow || event.data?.jsonrpc !== '2.0') return;
          const message = event.data;
          const send = value => frame.contentWindow.postMessage({ jsonrpc: '2.0', ...value }, '*');
          if (!message.method) { window.hostReplies.push(message); return; }
          window.hostCalls.push(message);
          if (message.method === 'ui/initialize') send({ id: message.id, result: {
            protocolVersion: '2026-01-26', hostInfo: { name: 'Test host', version: '1' },
            hostCapabilities: { serverTools: {}, openLinks: {} },
            hostContext: { locale: 'zh-TW', availableDisplayModes: ['inline', 'fullscreen'], displayMode: 'inline' },
          } });
          if (message.method === 'ui/notifications/initialized') send({ method: 'ui/notifications/tool-result', params: result });
          if (message.method === 'tools/call' && !window.holdRead) send({ id: message.id, result: await window.readProgressFromHost(message.params.arguments) });
        });
        frame.srcdoc = html; document.body.append(frame);
      }, { html: mobileHtml({ embedded: true }), result: opened });
      const frame = hostPage.frameLocator('#app');
      await frame.getByText('<img src=x onerror="window.injected=true">', { exact: true }).waitFor();
      await hostPage.waitForFunction(() => window.hostCalls.some(call => call.method === 'tools/call'));
      assert.equal(await frame.locator('#setup').isVisible(), false);
      assert.equal(await frame.locator('#fullscreen').isVisible(), true);
      await hostPage.evaluate(() => document.getElementById('app').contentWindow.postMessage({ jsonrpc: '2.0', id: 'ping-probe', method: 'ping' }, '*'));
      await hostPage.waitForFunction(() => window.hostReplies.some(reply => reply.id === 'ping-probe' && reply.result));
      await hostPage.evaluate(() => { window.holdRead = true; });
      const callsBefore = await hostPage.evaluate(() => window.hostCalls.length);
      await frame.locator('#refresh').click();
      await hostPage.waitForFunction(before => window.hostCalls.slice(before).some(call => call.method === 'tools/call'), callsBefore);
      await hostPage.evaluate(() => {
        const id = window.hostCalls.filter(call => call.method === 'tools/call').at(-1).id;
        window.teardownId = id;
        document.getElementById('app').contentWindow.postMessage({ jsonrpc: '2.0', id, method: 'ui/resource-teardown', params: {} }, '*');
      });
      await hostPage.waitForFunction(() => window.hostReplies.some(reply => reply.id === window.teardownId && reply.result));
      const afterClose = await hostPage.evaluate(() => window.hostCalls.filter(call => call.method === 'tools/call').length);
      await hostPage.waitForTimeout(3200);
      assert.equal(await hostPage.evaluate(() => window.hostCalls.filter(call => call.method === 'tools/call').length), afterClose);
      await hostPage.close();

      // A host without tools/call support must keep a labelled snapshot and stop polling.
      const limited = await context.newPage();
      await limited.goto(hostOrigin);
      await limited.evaluate(({ html, result }) => {
        const frame = document.createElement('iframe'); frame.id = 'app'; window.readCalls = 0;
        window.addEventListener('message', event => {
          if (event.source !== frame.contentWindow) return;
          const message = event.data;
          const send = value => frame.contentWindow.postMessage({ jsonrpc: '2.0', ...value }, '*');
          if (message.method === 'ui/initialize') send({ id: message.id, result: {
            protocolVersion: '2026-01-26', hostCapabilities: {}, hostContext: { locale: 'zh-TW' },
          } });
          if (message.method === 'ui/notifications/initialized') send({ method: 'ui/notifications/tool-result', params: result });
          if (message.method === 'tools/call') window.readCalls++;
        });
        frame.srcdoc = html; document.body.append(frame);
      }, { html: mobileHtml({ embedded: true }), result: opened });
      const limitedFrame = limited.frameLocator('#app');
      await limitedFrame.getByText('此宿主僅顯示快照 · 可複製連結查看即時進度', { exact: true }).waitFor();
      assert.equal(await limitedFrame.locator('#refresh').isDisabled(), true);
      assert.equal(await limited.evaluate(() => window.readCalls), 0);
      await limited.close();
    });
    assert.deepEqual(errors, [], 'No page exceptions or blocked inline scripts');
  } finally {
    await browser?.close();
    await client.close();
    await closeServer(server);
    await closeServer(host);
  }
});

import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { observe } from './progress.mjs';
import { isProgressMode, readProgressMode, writeProgressMode } from './progress-mode.mjs';

const threadId = process.argv[2];
const port = Number(process.env.PORT ?? 8788);
if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(threadId ?? '') ||
    process.argv.length !== 3 || !Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('Usage: node composer-preview.mjs <local-thread-id>');
  process.exit(1);
}

const assets = new Map([
  ['/', ['composer-preview.html', 'text/html']],
  ['/composer-progress.mjs', ['composer-progress.mjs', 'text/javascript']],
  ['/composer-preview-client.mjs', ['composer-preview-client.mjs', 'text/javascript']],
  ['/progress-theme.mjs', ['progress-theme.mjs', 'text/javascript']],
  ['/progress-math.mjs', ['progress-math.mjs', 'text/javascript']],
  ['/composer-progress.css', ['composer-progress.css', 'text/css']],
]);
const cache = new Map();
const host = '127.0.0.1';

function sendJson(response, value, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
}

async function handleMode(request, response, origin) {
  if (request.method === 'GET') return sendJson(response, { mode: readProgressMode() });
  if (request.method !== 'POST') return response.writeHead(405, { Allow: 'GET, POST' }).end();
  if (request.headers.origin !== origin || request.headers['x-task-progress-mode'] !== '1') {
    return response.writeHead(403).end();
  }
  if (request.headers['content-type']?.split(';', 1)[0] !== 'application/json') {
    return response.writeHead(415).end();
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 256) {
      request.resume();
      return response.writeHead(413).end();
    }
    chunks.push(chunk);
  }
  let mode;
  try { mode = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.mode; }
  catch { return response.writeHead(400).end(); }
  if (!isProgressMode(mode)) return response.writeHead(400).end();
  writeProgressMode(mode);
  return sendJson(response, { mode });
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  const authority = host + ':' + server.address().port;
  if (request.headers.host !== authority) {
    response.writeHead(403).end();
    return;
  }
  try {
    if (request.url === '/mode') return await handleMode(request, response, 'http://' + authority);
    if (request.method !== 'GET') return response.writeHead(405, { Allow: 'GET' }).end();
    if (request.url === '/progress') {
      const [view] = observe(threadId, cache, { includeUsage: true });
      if (!view) return sendJson(response, null);
      const { turnId, status, failed, elapsed, tasks, completed, percent, hasUnknown, usage } = view;
      return sendJson(response, { turnId, status, failed, elapsed, tasks, completed, percent, hasUnknown, usage });
    }
    const asset = assets.get(request.url);
    if (!asset) {
      response.writeHead(404).end();
      return;
    }
    const [file, type] = asset;
    const content = readFileSync(new URL(file, import.meta.url));
    response.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(content);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end('Could not read the preview.');
  }
});
server.listen(port, host, () => console.log('http://' + host + ':' + server.address().port));

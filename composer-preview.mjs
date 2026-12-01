import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { observe } from './progress.mjs';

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
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  if (request.headers.host !== host + ':' + server.address().port) {
    response.writeHead(403).end();
    return;
  }
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end();
    return;
  }
  try {
    if (request.url === '/progress') {
      const [view] = observe(threadId, cache, { includeUsage: true });
      if (!view) {
        response.writeHead(200, { 'Content-Type': 'application/json' }).end('null');
        return;
      }
      const { turnId, status, failed, elapsed, tasks, completed, percent, hasUnknown, usage } = view;
      const data = { turnId, status, failed, elapsed, tasks, completed, percent, hasUnknown, usage };
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
      return;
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

import { PRODUCT_VERSION } from './product-version.mjs';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { cardHtml, cardInput, cardOutput, cardResource, cardResult, cardTool, demo } from './card-model.mjs';

const template = readFileSync(new URL('./card.html', import.meta.url), 'utf8');
const notice = readFileSync(new URL('./THIRD-PARTY-NOTICES.txt', import.meta.url), 'utf8');
const card = cardHtml(template, notice);
const { name, uri, mimeType } = cardResource;

function createMcpServer() {
  const server = new McpServer({ name: 'codex-task-progress', version: PRODUCT_VERSION });
  server.registerResource(name, uri, { mimeType }, async () => ({
    contents: [{ uri, mimeType, text: card }],
  }));
  server.registerTool(cardTool.name, { ...cardTool, inputSchema: cardInput, outputSchema: cardOutput },
    async parameters => cardResult(parameters));
  return server;
}

if (process.argv.includes('--stdio')) {
  await createMcpServer().connect(new StdioServerTransport());
} else {
  const server = createServer(async (request, response) => {
    const pathname = request.url?.split('?')[0];
    if (pathname === '/demo' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(cardHtml(template, notice, demo));
      return;
    }
    if (pathname !== '/mcp') {
      response.writeHead(404).end();
      return;
    }

    const mcp = createMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    response.on('close', () => { void mcp.close(); });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(request, response);
    } catch (error) {
      console.error(error.message);
      if (!response.headersSent) response.writeHead(500).end('MCP request failed.');
    }
  });
  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST ?? '127.0.0.1';
  server.listen(port, host, () => console.error(`myGPT Task Progress Bar listening on http://${host}:${server.address().port}`));
}

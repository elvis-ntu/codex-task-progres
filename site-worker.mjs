import { PRODUCT_VERSION } from './product-version.mjs';
import { z } from 'zod';
import template from './card.html';
import notice from './THIRD-PARTY-NOTICES.txt';
import { cardHtml, cardInput, cardOutput, cardResource, cardResult, cardTool, demo } from './card-model.mjs';

const capabilities = { tools: {}, resources: {} };
const serverInfo = { name: 'codex-task-progress', version: PRODUCT_VERSION };
const descriptor = {
  ...cardTool,
  inputSchema: z.toJSONSchema(cardInput, { io: 'input' }),
  outputSchema: z.toJSONSchema(cardOutput),
};
const widget = cardHtml(template, notice);
const preview = cardHtml(template, notice, demo);

function dispatch(method, params) {
  switch (method) {
    case 'server/discover':
      return { resultType: 'complete', supportedVersions: ['2026-07-28'], capabilities, serverInfo };
    case 'initialize':
      return { protocolVersion: '2025-11-25', capabilities, serverInfo };
    case 'ping':
      return {};
    case 'tools/list':
      return { tools: [descriptor] };
    case 'resources/list':
      return { resources: [cardResource] };
    case 'resources/templates/list':
      return { resourceTemplates: [] };
    case 'resources/read':
      if (params?.uri !== cardResource.uri) throw new RpcError(-32602, 'Unknown resource URI.');
      return { contents: [{ uri: cardResource.uri, mimeType: cardResource.mimeType, text: widget }] };
    case 'tools/call': {
      if (params?.name !== cardTool.name) throw new RpcError(-32602, 'Unknown tool.');
      const values = cardInput.safeParse(params.arguments);
      if (values.success) return cardResult(values.data);
      const text = values.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('\n');
      return { isError: true, content: [{ type: 'text', text }] };
    }
    default:
      throw new RpcError(-32601, 'Method not found.');
  }
}

class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function failure(id, code, message) {
  return Response.json({ jsonrpc: '2.0', id, error: { code, message } });
}

export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/' && request.method === 'GET') {
      return new Response(preview, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (path !== '/mcp') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
    }
    let message;
    try { message = await request.json(); }
    catch { return failure(null, -32700, 'Parse error.'); }
    if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string') {
      return failure(null, -32600, 'Invalid request.');
    }
    if (!Object.hasOwn(message, 'id')) return new Response(null, { status: 202 });
    try {
      return Response.json({ jsonrpc: '2.0', id: message.id, result: dispatch(message.method, message.params) });
    } catch (error) {
      if (error instanceof RpcError) return failure(message.id, error.code, error.message);
      return failure(message.id, -32603, 'Internal error.');
    }
  },
};

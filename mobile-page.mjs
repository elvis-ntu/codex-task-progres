import { readFileSync } from 'node:fs';

// A self-contained page works both in Safari and in the sandboxed MCP Apps iframe.
// No CDN, cross-origin script, browser extension, or model call is needed to draw it.
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');

export function mobileHtml({ embedded = false } = {}) {
  const script = read('./mobile-client.mjs').replace('/* MOBILE_CONFIG */ null', JSON.stringify({ embedded }));
  return read('./mobile.html')
    .replace('/* MOBILE_CSS */', () => read('./mobile.css'))
    .replace('/* MOBILE_JS */', () => script.replace(/<\/script/gi, '<\\/script'));
}

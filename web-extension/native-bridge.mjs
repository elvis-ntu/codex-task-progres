// The host may place an MCP widget inside an assistant message or mount it
// through a BODY-level first-party portal. The relay-issued short-lived claim
// ticket plus private installation key authorize the binding; DOM structure
// is an additional source check, never authentication by itself.
const sandboxOrigin = /^https:\/\/[a-z0-9-]+\.web-sandbox\.oaiusercontent\.com$/i;

function trustedPortal(element, event, root, doc) {
  // Keep the fallback restricted to the two observed host wrappers. Never
  // accept arbitrary iframes, arbitrary HTTPS origins or a page message.
  if (!doc.body || element.parentElement !== doc.body || element.closest('[data-message-author-role="user"]')) return false;
  let url;
  try { url = new URL(element.src); } catch { return false; }
  if (url.username || url.password) return false;
  const sandbox = element.getAttribute('sandbox');
  const appOrigin = sandboxOrigin.test(event.origin ?? '');
  if (url.origin === 'https://chatgpt.com' && sandbox === null) {
    // A nested sandbox may have an opaque origin. The exact WindowProxy chain
    // and relay ticket must still match; a direct opaque unsandboxed portal is
    // inconsistent with this observed wrapper and is rejected.
    return appOrigin || event.origin === 'https://chatgpt.com' ||
      (event.origin === 'null' && event.source !== root);
  }
  if (url.origin === 'https://cdn.platform.openai.com' && sandbox?.trim() === 'allow-scripts') {
    return event.origin === 'null' || (event.source !== root && appOrigin);
  }
  return false;
}

// Actual host trace: a nested widget in a connector-id sandbox whose outer
// frame is not a BODY portal and has no assistant ancestor. Do not equate
// a shared domain suffix with the sender's identity: the complete origin
// must match the outer frame, with precisely the observed sandbox tokens.
const connectorOrigin = /^https:\/\/connector-id-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.web-sandbox\.oaiusercontent\.com$/;
function connectorFrameStage(element, event, root, doc) {
  let url;
  try { url = new URL(element.src); } catch { return null; }
  if (!connectorOrigin.test(url.origin)) return null;
  if (url.username || url.password || event.origin !== url.origin) return 'connector-origin-mismatch';
  if (event.source === root || !doc.body || element.parentElement === doc.body ||
      element.closest('[data-message-author-role="user"]')) return 'connector-frame-mismatch';
  const flags = (element.getAttribute('sandbox') ?? '').trim().split(/\s+/).sort();
  if (flags.join(' ') !== 'allow-forms allow-same-origin allow-scripts') return 'connector-sandbox-mismatch';
  return 'connector-offer-validated';
}

export function extractNativeClaim(event, win, doc, observe = () => {}) {
  const data=event.data;
  const reject = reason => { observe(reason); return null; };
  if(data?.type!=='ctp-native-claim-v1')return null;
  if(typeof data.ticket!=='string'||!(/^[0-9a-f]{64}$/).test(data.ticket))return reject('invalid-ticket');
  if(!event.source||event.source===win)return reject('invalid-source');
  if(doc.visibilityState!=='visible')return reject('document-hidden');
  try {
    let frame=event.source;
    for(let depth=0;depth<8;depth++) {
      if(frame.parent===win) {
        const element=[...doc.querySelectorAll('iframe')].find(el=>el.contentWindow===frame);
        if(!element)return reject('frame-not-found');
        if(!element.isConnected)return reject('frame-detached');
        const assistant=Boolean(element.closest('[data-message-author-role="assistant"]'));
        const portal=!assistant && trustedPortal(element,event,frame,doc);
        const connector = !assistant && !portal ? connectorFrameStage(element,event,frame,doc) : null;
        if(!assistant&&!portal&&connector!=='connector-offer-validated')return reject(connector??'frame-not-assistant');
        if(element.closest('[hidden], [aria-hidden="true"]'))return reject('frame-hidden');
        observe(connector??(portal?'portal-offer-validated':'offer-validated'));return data.ticket;
      }
      if(!frame.parent||frame.parent===frame)return reject('frame-chain-invalid');
      frame=frame.parent;
    }
    return reject('frame-chain-invalid');
  } catch { return reject('frame-access-error'); }
}

// A SPA can retain a portal after changing conversations. Remember observed
// WindowProxy identities for this document only; a fresh nested widget can
// link the new route, but an old sender cannot silently claim it. No raw ticket
// or DOM contents are stored. This is a conservative navigation guard, not an
// official ChatGPT conversation identity API.
export function createNativeClaimGuard() {
  const owners = new WeakMap();
  function observeRoute(win, route) {
    if (!route) return;
    let remaining = 128;
    function visit(frame, depth) {
      if (!frame || depth>8 || remaining--<=0) return;
      if (frame!==win && !owners.has(frame)) owners.set(frame,route);
      try {
        const length = Math.min(frame.length || 0,remaining);
        for(let i=0;i<length && remaining>0;i++)visit(frame[i],depth+1);
      } catch { /* WindowProxy traversal may be limited by the host. */ }
    }
    visit(win,0);
  }
  function claim(event,win,doc,route,observe=()=>{}) {
    if(!route)return null;
    let stage;
    const ticket=extractNativeClaim(event,win,doc,value=>{stage=value;});
    if(!ticket){if(stage)observe(stage);return null;}
    const previous=owners.get(event.source);
    if(previous&&previous!==route){observe('frame-stale-route');return null;}
    owners.set(event.source,route);observe(stage);return ticket;
  }
  return {observeRoute,claim};
}

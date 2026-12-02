// Only a current assistant tool frame may offer a relay-issued claim capability.
// Never use the active tab, send time or the newest relay report as a guess.
export function extractNativeClaim(event, win, doc) {
  const data=event.data;
  if(data?.type!=='ctp-native-claim-v1'||typeof data.ticket!=='string'||!(/^[0-9a-f]{64}$/).test(data.ticket))return null;
  if(!event.source||event.source===win||doc.visibilityState!=='visible')return null;
  try {
    let frame=event.source;
    // MCP App frames may be wrapped in a sandbox frame by the host.
    for(let depth=0;depth<8;depth++) {
      if(frame.parent===win) {
        const element=[...doc.querySelectorAll('iframe')].find(el=>el.contentWindow===frame);
        if(!element?.isConnected||!element.closest('[data-message-author-role="assistant"]')||element.closest('[hidden], [aria-hidden="true"]'))return null;
        return data.ticket;
      }
      if(!frame.parent||frame.parent===frame)return null;
      frame=frame.parent;
    }
  } catch { /* Unsupported or detached host frame: fail closed. */ }
  return null;
}

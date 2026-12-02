// Only a current assistant tool frame may offer a relay-issued claim capability.
// Never use the active tab, send time or the newest relay report as a guess.
// The observer receives bounded reason codes only, never a claim ticket.
export function extractNativeClaim(event, win, doc, observe = () => {}) {
  const data=event.data;
  const reject = reason => { observe(reason); return null; };
  if(data?.type!=='ctp-native-claim-v1')return null;
  if(typeof data.ticket!=='string'||!(/^[0-9a-f]{64}$/).test(data.ticket))return reject('invalid-ticket');
  if(!event.source||event.source===win)return reject('invalid-source');
  if(doc.visibilityState!=='visible')return reject('document-hidden');
  try {
    let frame=event.source;
    // MCP App frames may be wrapped in a sandbox frame by the host.
    for(let depth=0;depth<8;depth++) {
      if(frame.parent===win) {
        const element=[...doc.querySelectorAll('iframe')].find(el=>el.contentWindow===frame);
        if(!element)return reject('frame-not-found');
        if(!element.isConnected)return reject('frame-detached');
        if(!element.closest('[data-message-author-role="assistant"]'))return reject('frame-not-assistant');
        if(element.closest('[hidden], [aria-hidden="true"]'))return reject('frame-hidden');
        observe('offer-validated');return data.ticket;
      }
      if(!frame.parent||frame.parent===frame)return reject('frame-chain-invalid');
      frame=frame.parent;
    }
    return reject('frame-chain-invalid');
  } catch { return reject('frame-access-error'); }
}

import { createHash, createHmac, randomBytes } from 'node:crypto';

const capability = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const digest = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('hex');
const identityPart = value => typeof value === 'string' && value.length > 0 && value.length <= 512;

// Only use host metadata from an authorized, private MCP transport. Anonymous
// identifiers correlate calls; they are not authentication credentials.
export function createNativeSessionRouter({store, clock=Date.now, ticketTtlMs=15*60*1000,
  sessionTtlMs=24*60*60*1000, maxSessions=128} = {}) {
  if (!store) throw new Error('Progress store required');
  const secret = randomBytes(32), sessions = new Map(), bindings = new Map(), tickets = new Map();
  function sessionKey(meta) {
    const subject=meta?.['openai/subject'], session=meta?.['openai/session'], org=meta?.['openai/organization'];
    if (!identityPart(subject)||!identityPart(session)||(org!==undefined&&!identityPart(org)))
      throw new Error('Required host session metadata unavailable');
    return createHmac('sha256',secret).update(JSON.stringify([org??null,subject,session])).digest('hex');
  }
  function sweep() {
    const now=clock();
    for(const [id,t] of tickets) if(now>=t.expires) tickets.delete(id);
    for(const [key,s] of sessions) if(now-s.touched>=sessionTtlMs) {
      sessions.delete(key);
      if(s.binding) bindings.delete(s.binding);
      if(s.ticket) tickets.delete(s.ticket);
    }
  }
  function report(meta,update) {
    sweep(); const key=sessionKey(meta);let s=sessions.get(key);
    if(!s) {
      if(sessions.size>=maxSessions) throw new Error('Native session capacity reached');
      s={channel:random(),touched:clock(),binding:null,ticket:null};
      // Do not retain an invalid initial report or consume session capacity.
      store.report(s.channel,update);sessions.set(key,s);
    } else store.report(s.channel,update);
    s.touched=clock();return {linked:Boolean(s.binding)};
  }
  function issue(meta) {
    sweep();const key=sessionKey(meta),s=sessions.get(key);
    if(!s) throw new Error('Report progress before linking');
    if(s.binding) return null;
    // Reissue safely; an earlier unclaimed ticket can no longer be used.
    if(s.ticket) tickets.delete(s.ticket);
    const ticket=random(),id=digest(ticket);s.ticket=id;
    tickets.set(id,{key,expires:clock()+ticketTtlMs});return ticket;
  }
  function claim(channel,ticket) {
    sweep();if(!capability(channel)||!capability(ticket))return false;
    const id=digest(ticket),entry=tickets.get(id);if(!entry)return false;
    const s=sessions.get(entry.key),binding=digest(channel);if(!s)return false;
    // Exact retries are safe; no rebinding, including parallel browser tabs.
    if(s.binding)return s.binding===binding;
    if(bindings.has(binding))return false;
    s.binding=binding;bindings.set(binding,entry.key);s.touched=clock();return true;
  }
  function read(channel) {
    sweep();if(!capability(channel))return null;
    const s=sessions.get(bindings.get(digest(channel)));return s?store.read(s.channel):null;
  }
  return {report,issue,claim,read};
}

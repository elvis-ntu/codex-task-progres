import { createHash, createHmac, randomBytes } from 'node:crypto';

const capability = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const digest = value => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('hex');
const validMode = mode => mode === undefined || mode === 'balanced' || mode === 'detailed';
const identityPart = value => typeof value === 'string' && value.length > 0 && value.length <= 512;

// Only use host metadata from an authorized, private MCP transport. Anonymous
// identifiers correlate calls; they are not authentication credentials.
export function createNativeSessionRouter({store, clock=Date.now, ticketTtlMs=15*60*1000,
  sessionTtlMs=24*60*60*1000, maxSessions=128, persistence, linkRetryMs=90000} = {}) {
  if (!store) throw new Error('Progress store required');
  const secret = persistence?.identityKey ?? randomBytes(32), sessions = new Map(), bindings = new Map(), tickets = new Map();
  // Restore only verified reader bindings. Task snapshots and claim tickets are
  // deliberately volatile: a reboot must not display stale running work.
  for (const {key,owner,binding,touched} of persistence?.load() ?? []) {
    if (sessions.size>=maxSessions || touched>clock() || clock()-touched>=sessionTtlMs) continue;
    sessions.set(key,{channel:random(),owner,binding,touched,ticket:null,dormant:true});
    bindings.set(binding,key);
  }
  function persist(replacement, displaced) {
    if (!persistence) return true;
    const rows=[];
    for (const [key,s] of sessions) if (s.binding && key!==replacement?.key && key!==displaced)
      rows.push({key,owner:s.owner,binding:s.binding,touched:s.touched});
    if (replacement) rows.push(replacement);
    return persistence.save(rows);
  }
  function sessionIdentity(meta) {
    const subject=meta?.['openai/subject'], session=meta?.['openai/session'], org=meta?.['openai/organization'];
    if (!identityPart(subject)||!identityPart(session)||(org!==undefined&&!identityPart(org)))
      throw new Error('Required host session metadata unavailable');
    return {key:createHmac('sha256',secret).update(JSON.stringify([org??null,subject,session])).digest('hex'),
      owner:createHmac('sha256',secret).update(JSON.stringify(['owner',org??null,subject])).digest('hex')};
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
    sweep(); const {key,owner}=sessionIdentity(meta);let s=sessions.get(key);
    if(!s) {
      if(sessions.size>=maxSessions) throw new Error('Native session capacity reached');
      s={channel:random(),owner,touched:clock(),binding:null,ticket:null};
      // Do not retain an invalid initial report or consume session capacity.
      store.report(s.channel,update);sessions.set(key,s);
    } else store.report(s.channel,update);
    s.touched=clock();s.dormant=false;
    // Refresh the expiry only on verified reports; failed writes are exposed in health.
    if (s.binding) persist();
    return {linked:Boolean(s.binding), ...(s.binding && s.mode==='detailed'?{mode:'detailed'}:{})};
  }
  function issue(meta) {
    sweep();const {key}=sessionIdentity(meta),s=sessions.get(key);
    if(!s) throw new Error('Report progress before linking');
    if(s.binding) return null;
    // Reissue safely; an earlier unclaimed ticket can no longer be used.
    if(s.ticket) tickets.delete(s.ticket);
    const ticket=random(),id=digest(ticket);s.ticket=id;
    const now=clock();
    tickets.set(id,{key,expires:now+ticketTtlMs,retryAt:now+linkRetryMs});return ticket;
  }
  // A missed first connect call must not leave every later report silently unlinked.
  // Do not ask again while a live ticket is already being offered by the widget.
  function needsLink(meta) {
    sweep();const s=sessions.get(sessionIdentity(meta).key);
    const offer=s?.ticket?tickets.get(s.ticket):null;
    // The widget stops after about 60 seconds (plus host initialization).
    // Permit a fresh offer on a later report rather than suppressing it for the full ticket TTL.
    return Boolean(s&&!s.binding&&(!offer||clock()>=offer.retryAt));
  }
  function claim(channel,ticket,mode) {
    sweep();if(!capability(channel)||!capability(ticket)||!validMode(mode))return false;
    const id=digest(ticket),entry=tickets.get(id);if(!entry)return false;
    const s=sessions.get(entry.key),binding=digest(channel);if(!s)return false;
    // Exact retries are safe; never replace an already linked active session.
    if(s.binding) {
      if(s.binding!==binding)return false;
      if(mode!==undefined)s.mode=mode;
      return true;
    }
    const previous=bindings.get(binding);
    // A host may rotate its session identity after reboot. A fresh valid ticket
    // can replace only a dormant restored binding of the same subject/org,
    // never an active session or a different account.
    // This uses the same authorized cold-start claim, not a timing-based guess.
    if(previous && (!sessions.get(previous)?.dormant || sessions.get(previous).owner!==s.owner))return false;
    const touched=clock();
    if(!persist({key:entry.key,owner:s.owner,binding,touched},previous))return false;
    if(previous) sessions.delete(previous);
    s.binding=binding;bindings.set(binding,entry.key);s.touched=touched;s.dormant=false;s.mode=mode??'balanced';return true;
  }
  function read(channel,mode) {
    sweep();if(!capability(channel)||!validMode(mode))return null;
    const s=sessions.get(bindings.get(digest(channel)));
    if(!s)return null;
    // The preference is ephemeral, re-announced by the authenticated reader
    // after startup. Keep the encrypted binding file format unchanged.
    if(mode!==undefined)s.mode=mode;
    return store.read(s.channel);
  }
  return {report,issue,claim,read,needsLink,recoveryStatus:()=>persistence?.status ?? 'memory-only'};
}

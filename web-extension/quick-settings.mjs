import {globalKey,makeGlobalSettings,makeNativeConnectionSettings} from './pairing.mjs';
import {nativeOrigin,nativeHost,verifyNativeBootstrap} from './native-bootstrap.mjs';
import {channelPattern,serverOrigin} from './thread.mjs';
import {needsRelay} from './mode.mjs';

// Existing active legacy users keep their transport. New/local disabled
// profiles use Native when enabled, avoiding visible prompt modification.
export function preferredTransport(settings) {
  if(settings?.nativeSession===true)return 'native';
  if(settings?.transportPreference==='legacy'||settings?.transportPreference==='native')return settings.transportPreference;
  if(settings?.origin&&settings.origin!==nativeOrigin)return 'legacy';
  return settings?.enabled===true&&needsRelay(settings.mode)?'legacy':'native';
}

const pendingKey='ctp:quick-settings-pending:v1';
const allowedModes=['off','eco','balanced','detailed'];
const allowedTransport=['native','legacy'];
const error=reason=>({ok:false,reason});
// Storage is a JSON object store; property enumeration order is not an
// identity or correctness guarantee. Compare canonical values.
const canonical=value=>JSON.stringify(value??null,(_key,item)=>
  item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const digest=async config=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(canonical(config)))),x=>x.toString(16).padStart(2,'0')).join('');
const same=(a,b)=>canonical(a)===canonical(b);
const errorCodes=new Set(['native-host-not-configured','native-relay-not-enabled','native-relay-auth-failed','native-host-timeout','native-host-unavailable','relay-unreachable','settings-changed','storage-failed','permission-required','invalid-origin','manual-key-permission-required']);
function boundedHost(api) {
  let timeout;
  const response=Promise.resolve().then(()=>api.runtime.sendNativeMessage(nativeHost,{type:'get-native-install-key'}))
    .catch(()=>{throw Error('native-host-unavailable');});
  return Promise.race([response,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('native-host-timeout')),8000);})])
    .finally(()=>clearTimeout(timeout));
}

// The worker owns transactions, so closing the toolbar popup cannot cancel
// an already submitted selection. All ordinary writes are serialized. A
// permission request is performed only by an explicit gesture in the stable
// extension settings page, never automatically by the worker.
export function createQuickSettingsController(api,{request=fetch,clock=Date.now}={}) {
  let queue=Promise.resolve();
  const read=async()=>(await api.storage.local.get([globalKey]))[globalKey];
  const clear=()=>api.storage.session.remove(pendingKey);
  const readPending=async()=>{
    const value=(await api.storage.session.get(pendingKey))[pendingKey];
    if(!value)return null;
    if(clock()-value.at>5*60*1000||value.baseline!==await digest(await read())){
      await clear();return null;
    }
    return value;
  };
  const publicPending=p=>p?{id:p.id,mode:p.action.mode,transport:p.action.transport,permissions:p.permissions}:null;
  async function write(previous,next) {
    // A separate browser context may have changed settings while the local
    // host was verifying. Never overwrite that newer consent.
    if(!same(await read(),previous))return error('settings-changed');
    try{
      await api.storage.local.set({[globalKey]:next});
      if(!same(await read(),next))return error('storage-failed');
    }catch{return error('storage-failed');}
    return {ok:true};
  }
  async function apply(action,previous,resuming=false) {
    if(!allowedModes.includes(action.mode))return error('invalid-mode');
    if(action.transport!==undefined&&!allowedTransport.includes(action.transport))return error('invalid-transport');
    const transport=action.transport??preferredTransport(previous);
    if(action.mode==='off'||action.mode==='eco') {
      // Pausing reporting or selecting the local timer must not rotate a
      // previously authorized seed, revoke a key or change per-chat records.
      const base=previous??makeGlobalSettings(null,{enabled:false,mode:'balanced',origin:nativeOrigin});
      return write(previous,{...base,transportPreference:transport,
        enabled:action.mode!=='off',...(action.mode==='eco'?{mode:'eco'}:{})});
    }
    const origin=transport==='native'?nativeOrigin:serverOrigin(action.origin??previous?.origin??nativeOrigin);
    if(!origin)return error('invalid-origin');
    const manual=typeof action.installKey==='string'&&action.installKey.length>0;
    if(manual&&!channelPattern.test(action.installKey))return error('native-host-not-configured');
    const storedKey=previous?.nativeSession===true&&previous.origin===nativeOrigin&&channelPattern.test(previous.installKey??'')?previous.installKey:null;
    const hostNeeded=transport==='native'&&!manual&&(!storedKey||action.repair===true);
    const permissions={origins:[new URL(origin).protocol+'//'+new URL(origin).hostname+'/*'],
      ...(hostNeeded?{permissions:['nativeMessaging']}:{})};
    let granted=false;
    try{granted=await api.permissions.contains(permissions);}catch{return error('permission-required');}
    if(!granted){
      if(manual)return error('manual-key-permission-required');
      if(resuming)return error('permission-required');
      const pending={id:crypto.randomUUID(),at:clock(),baseline:await digest(previous),permissions,
        action:{mode:action.mode,transport,origin,
          ...(action.repair===true?{repair:true}:{}),
          ...(typeof action.prepareDraft==='boolean'?{prepareDraft:action.prepareDraft}:{}),
          ...(typeof action.attachDraft==='boolean'?{attachDraft:action.attachDraft}:{})}};
      await api.storage.session.set({[pendingKey]:pending});
      return {...error('permission-required'),pending:publicPending(pending)};
    }
    try{
      let next;
      if(transport==='native'){
        let key=storedKey;
        if(hostNeeded||manual){
          const reply=manual?{ok:true,installKey:action.installKey}:await boundedHost(api);
          try{key=await verifyNativeBootstrap(reply,request);}
          catch(e){throw Error(errorCodes.has(e?.message)?e.message:'relay-unreachable');}
        }
        next={...makeNativeConnectionSettings(previous,action.mode,origin,key),transportPreference:'native'};
      }else{
        // Never silently enable prompt attachment when changing from Native.
        const priorLegacy=previous?.nativeSession!==true?previous:null;
        const prepareDraft=action.prepareDraft??priorLegacy?.prepareDraft??false;
        const attachDraft=prepareDraft&&(action.attachDraft??priorLegacy?.attachDraft??false);
        next={...makeGlobalSettings(previous,{enabled:true,mode:action.mode,origin,nativeSession:false,prepareDraft,attachDraft}),transportPreference:'legacy'};
      }
      return await write(previous,next);
    }catch(e){return error(errorCodes.has(e?.message)?e.message:'settings-failed');}
  }
  async function handle(message){
    if(message.type==='global-pending')return {ok:true,pending:publicPending(await readPending())};
    if(message.type==='global-cancel'||message.type==='global-resume'){
      const pending=await readPending();
      if(!pending||message.id!==pending.id)return error('settings-changed');
      if(message.type==='global-cancel'){await clear();return {ok:true};}
      const previous=await read();
      if(pending.baseline!==await digest(previous)){await clear();return error('settings-changed');}
      const result=await apply(pending.action,previous,true);
      if(result.reason!=='permission-required')await clear();
      return result;
    }
    if(message.type==='global-select'){
      await clear();
      return apply(message,await read());
    }
    return error('invalid-request');
  }
  return message=>{
    const job=queue.then(()=>handle(message)).catch(()=>error('storage-failed'));
    queue=job.then(()=>undefined,()=>undefined);
    return job;
  };
}

// Open our own trusted extension page through the browser's tab API. This
// needs no broad tabs permission and never navigates to a page-supplied URL.
export async function openQuickSettingsTab(api) {
  const tab=await api.tabs.create({url:api.runtime.getURL('popup.html'),active:true});
  if(!Number.isInteger(tab?.id))throw Error('settings-tab-unavailable');
  return tab.id;
}

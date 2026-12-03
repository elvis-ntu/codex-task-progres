// Native setup and authorized recovery run in trusted extension contexts, never in the chat page.
export const nativeOrigin = 'http://127.0.0.1:8789';
export const nativeHost = 'com.taskprogress.live';
const keyPattern = /^[0-9a-f]{64}$/;

// Verify the actual local relay and the installation key before persisting any
// settings. Do not send a credential to an arbitrary user-supplied origin.
export async function verifyNativeBootstrap(reply, request = fetch) {
  if (reply?.ok !== true || typeof reply.installKey !== 'string' || !keyPattern.test(reply.installKey))
    throw new Error('native-host-not-configured');
  const options = { credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(2500) };
  const health = await request(nativeOrigin + '/health', options);
  if (!health.ok || (await health.json())?.nativeSession !== true)
    throw new Error('native-relay-not-enabled');
  const probe = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
  const response = await request(nativeOrigin + '/native-progress-state', {
    ...options, headers:{Authorization:'Bearer ' + probe,'X-Task-Progress-Install-Key':reply.installKey},
  });
  if (!response.ok || await response.json() !== null) throw new Error('native-relay-auth-failed');
  return reply.installKey;
}


// Bounded per-worker cache. Use only the previously granted nativeMessaging
// and loopback permissions. Never prompt, rotate a seed, persist a replacement
// configuration, or attempt to recover an explicit per-thread override.
export function createNativeCredentialRecovery(api, {clock=Date.now, request=fetch}={}) {
  let cached=null, flight=null;
  const permissions={permissions:['nativeMessaging'],origins:['http://127.0.0.1/*']};
  return async function recover(config,saved) {
    if(saved||config?.enabled!==true||config.nativeSession!==true||
       !['balanced','detailed'].includes(config.mode)||config.origin!==nativeOrigin||
       !keyPattern.test(config.seed??''))return {reason:'native-credential-unavailable'};
    const identity=JSON.stringify([config.seed,config.origin,config.installKey??null]);
    try {
      if(!await api.permissions.contains(permissions))return {reason:'native-credential-permission'};
    } catch {return {reason:'native-credential-permission'};}
    if(cached?.identity===identity&&clock()<cached.until)return cached.result;
    if(flight?.identity===identity)return flight.promise;
    const attempt=(async()=>{
      let result;
      try {
        const reply=await api.runtime.sendNativeMessage(nativeHost,{type:'get-native-install-key'});
        const installKey=await verifyNativeBootstrap(reply,request);
        result={installKey};
      } catch {result={reason:'native-credential-unavailable'};}
      cached={identity,result,until:clock()+(result.installKey?60000:15000)};
      return result;
    })();
    flight={identity,promise:attempt};
    try{return await attempt;}finally{if(flight?.promise===attempt)flight=null;}
  };
}
